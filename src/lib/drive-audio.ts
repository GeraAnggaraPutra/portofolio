import { voiceFiles } from "./drive-voices";
/** Synthesised sound for /drive: engine, city rumble, crowd murmur, rain, horns, crash, chime,
 *  and locally stored Sundanese dialogue. */
export type DriveAudio = ReturnType<typeof createAudio>;

export function createAudio() {
  const ctx = new AudioContext();
  const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  let on = true;

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0, b = 0; i < nd.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = b * 3.5 + (Math.random() * 2 - 1) * 0.15; }
  const loop = (filter: BiquadFilterType, freq: number, q = 1) => {
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = filter; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(master); src.start();
    return g;
  };
  const rumble = loop("lowpass", 320), crowd = loop("bandpass", 1100, 1.8), rain = loop("highpass", 1800);

  // Two-stroke-ish scooter engine.
  const eng = ctx.createGain(); eng.gain.value = 0;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
  const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
  o1.type = "sawtooth"; o2.type = "square"; o2.detune.value = 12;
  const o2g = ctx.createGain(); o2g.gain.value = 0.35;
  o1.connect(lp); o2.connect(o2g).connect(lp); lp.connect(eng).connect(master);
  o1.start(); o2.start();

  const blip = (freq: number, dur: number, vol: number, type: OscillatorType = "square", at = 0) => {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  };

  let murmur = 0;
  let speaking: AudioBufferSourceNode | null = null;
  let request = 0;
  const clips = new Map<string, AudioBuffer>();
  const stopSpeech = () => {
    request++;
    speaking?.stop();
    speaking = null;
  };
  async function playVoice(file: string) {
    stopSpeech();
    const token = request;
    let buffer = clips.get(file);
    if (!buffer) {
      const res = await fetch("/drive/voice/" + file + ".mp3");
      if (!res.ok || token !== request) return;
      buffer = await ctx.decodeAudioData(await res.arrayBuffer());
      if (token !== request) return;
      if (clips.size >= 5) clips.clear();
      clips.set(file,buffer);
    }
    speaking = ctx.createBufferSource();
    speaking.buffer = buffer;
    // A touch of street: slightly off-centre, so nobody sounds like an announcer.
    const pan = ctx.createStereoPanner(); pan.pan.value = (Math.random() - 0.5) * 0.7; speaking.connect(pan).connect(master);
    speaking.start();
  }
  return {
    resume() { if (ctx.state !== "running") void ctx.resume(); },
    setOn(v: boolean) {
      on = v;
      master.gain.setTargetAtTime(v ? 0.9 : 0, ctx.currentTime, 0.1);
      if (!v) stopSpeech();
    },
    update(dt: number, s: { speed: number; throttle: number; crowd: number; traffic: number; rain: number; paused: boolean }) {
      const t = ctx.currentTime, k = s.paused ? 0 : 1;
      const rpm = 38 + Math.min(s.speed, 30) * 4.2 + s.throttle * 14;
      o1.frequency.setTargetAtTime(rpm, t, 0.05); o2.frequency.setTargetAtTime(rpm * 0.5, t, 0.05);
      lp.frequency.setTargetAtTime(500 + s.throttle * 900 + s.speed * 25, t, 0.08);
      eng.gain.setTargetAtTime(k * (0.05 + s.throttle * 0.07 + Math.min(s.speed, 30) * 0.002), t, 0.08);
      rumble.gain.setTargetAtTime(k * (0.25 + s.traffic * 0.5), t, 0.3);
      murmur += dt * (0.6 + Math.random());
      crowd.gain.setTargetAtTime(k * s.crowd * (0.08 + Math.abs(Math.sin(murmur)) * 0.08), t, 0.15);
      rain.gain.setTargetAtTime(k * s.rain * 0.25, t, 0.5);
    },
    horn(vol: number) { if (on) { blip(415, 0.35, vol * 0.12); blip(520, 0.35, vol * 0.1); } },
    /** Tyres over a kerb, or a shoulder against a fairing. */
    thud() { if (on) { blip(95, 0.16, 0.35, "sine"); blip(62, 0.22, 0.3, "sine", 0.05); } },
    crash() {
      if (!on) return;
      const t = ctx.currentTime, src = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      src.buffer = noise; f.type = "lowpass"; f.frequency.value = 2400;
      g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      src.connect(f).connect(g).connect(master); src.start(t, Math.random()); src.stop(t + 0.7);
      blip(70, 0.35, 0.6, "sine"); blip(1800, 0.12, 0.08, "triangle", 0.03); blip(2500, 0.1, 0.06, "triangle", 0.08);
    },
    bell(vol: number) { if (on) { blip(1480, 0.42, vol * 0.1, "triangle"); blip(2210, 0.3, vol * 0.05, "sine"); } },
    chime() { if (on) [660, 880, 1320].forEach((f, i) => blip(f, 0.45, 0.12, "sine", i * 0.11)); },
    click() { if (on) blip(1200, 0.06, 0.05, "sine"); },
    speak(text: string) {
      const file = voiceFiles.get(text);
      // Subtitles remain available if the local audio cannot load.
      if (on && file) void playVoice(file).catch(() => {});
    },
    dispose() { on=false; stopSpeech(); clips.clear(); void ctx.close(); },
  };
}
