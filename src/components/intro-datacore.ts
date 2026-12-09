import * as THREE from "three";

/**
 * "Data Core": a ~7s cinematic opener rendered live. Dark server corridor wakes up,
 * the camera speed-ramps through it with data streaks, settles in a core chamber,
 * and the core dissolves into the GAP monogram. Procedural only: no downloads.
 */
export async function createDataCore(canvas: HTMLCanvasElement, overlay: HTMLElement, complete: () => void) {
  const device = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  const constrained = !!device.connection?.saveData || (device.deviceMemory !== undefined && device.deviceMemory <= 4);
  const compact = innerWidth < 700 || matchMedia("(pointer: coarse)").matches || constrained;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !compact, powerPreference: compact ? "low-power" : "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1 : 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#06080a");
  scene.fog = new THREE.FogExp2("#06080a", compact ? .05 : .042);
  const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, .05, 140);

  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const canvasTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d")!);
    const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const glowTexture = canvasTexture(64, 64, g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,240,210,1)"); r.addColorStop(.25, "rgba(255,205,140,.45)"); r.addColorStop(1, "rgba(255,190,110,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
  const solid = (color: string, metal = .6, rough = .45) => keep(compact
    ? new THREE.MeshLambertMaterial({ color })
    : new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough }));

  // ── Light ────────────────────────────────────────────────────────────────
  scene.add(new THREE.AmbientLight("#2a333b", 1.8));
  scene.add(new THREE.HemisphereLight("#8fa3b5", "#1a120b", .5));
  const follow = new THREE.PointLight("#ffcf94", 55, 18, 1.8); scene.add(follow);
  const coreLight = new THREE.PointLight("#ffc27a", 0, 34, 1.6); scene.add(coreLight);

  // ── Corridor ─────────────────────────────────────────────────────────────
  const CORE = new THREE.Vector3(0, 1.5, -74);
  const RACK_STEP = 1.2, RACK_FIRST = 4, RACKS = 50;
  const vents = canvasTexture(64, 128, g => {
    g.fillStyle = "#3a434b"; g.fillRect(0, 0, 64, 128);
    g.fillStyle = "#0d1013"; for (let y = 6; y < 122; y += 7) g.fillRect(6, y, 52, 3);
    g.fillStyle = "#6c7680"; g.fillRect(0, 0, 3, 128); g.fillRect(61, 0, 3, 128);
    g.fillStyle = "#c9a46a"; g.fillRect(8, 118, 10, 3);
  });
  const rackMat = solid("#ffffff", .7, .42);
  (rackMat as THREE.MeshLambertMaterial).map = vents;
  const rackGeo = keep(new THREE.BoxGeometry(1.2, 4, 1.1));
  const racks = keep(new THREE.InstancedMesh(rackGeo, rackMat, RACKS * 2));
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < RACKS; i++) for (const side of [-1, 1]) {
    m4.makeTranslation(side * 2.9, 1.9, RACK_FIRST - i * RACK_STEP);
    racks.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m4);
  }
  scene.add(racks);

  // Status LEDs on the corridor-facing side: they wake in a wave ahead of the camera.
  const LED_PER = compact ? 4 : 8;
  const ledCount = RACKS * 2 * LED_PER;
  const leds = keep(new THREE.InstancedMesh(keep(new THREE.BoxGeometry(.012, .035, .12)), keep(new THREE.MeshBasicMaterial({ color: "#ffffff" })), ledCount));
  const ledZ = new Float32Array(ledCount), ledHue = new Uint8Array(ledCount), ledSeed = new Float32Array(ledCount);
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0, n = 0; i < RACKS; i++) for (const side of [-1, 1]) for (let k = 0; k < LED_PER; k++, n++) {
    const z = RACK_FIRST - i * RACK_STEP + (rand() - .5) * .8;
    m4.makeTranslation(side * 2.29, .4 + k * (3.2 / LED_PER) + rand() * .2, z);
    leds.setMatrixAt(n, m4);
    ledZ[n] = z; ledHue[n] = rand() < .14 ? 1 : 0; ledSeed[n] = rand() * 50;
    leds.setColorAt(n, new THREE.Color(0, 0, 0));
  }
  scene.add(leds);

  const grid = canvasTexture(128, 128, g => {
    g.fillStyle = "#000"; g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#e2b980"; g.fillRect(0, 0, 128, 2); g.fillRect(0, 0, 2, 128);
  });
  grid.wrapS = grid.wrapT = THREE.RepeatWrapping; grid.repeat.set(26, 120);
  const floorMat = compact
    ? keep(new THREE.MeshLambertMaterial({ color: "#0d1013", emissive: "#e2b980", emissiveMap: grid, emissiveIntensity: .22 }))
    : keep(new THREE.MeshStandardMaterial({ color: "#0b0e10", metalness: .8, roughness: .32, emissive: "#e2b980", emissiveMap: grid, emissiveIntensity: .22 }));
  const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(40, 120)), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -.1, -45); scene.add(floor);
  const ceiling = new THREE.Mesh(keep(new THREE.PlaneGeometry(40, 120)), solid("#0b0d10", .3, .8));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, 5, -45); scene.add(ceiling);
  const stripMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color("#f3e1c0").multiplyScalar(1.6) }));
  const strips = keep(new THREE.InstancedMesh(keep(new THREE.BoxGeometry(.06, .03, 1.6)), stripMat, 48));
  for (let i = 0; i < 24; i++) for (const side of [-1, 1]) {
    m4.makeTranslation(side * 1.1, 4.95, RACK_FIRST - i * 2.4); strips.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m4);
  }
  scene.add(strips);

  // Data packets: thin light streaks that overtake the camera during the ramp.
  const STREAKS = compact ? 22 : 46;
  const streakMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffcf8a").multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  const streaks = keep(new THREE.InstancedMesh(keep(new THREE.BoxGeometry(.018, .018, 1)), streakMat, STREAKS));
  const lane = Array.from({ length: STREAKS }, () => ({
    x: (rand() < .5 ? -1 : 1) * (1.2 + rand() * .9), y: rand() < .5 ? .05 + rand() * .4 : 3.6 + rand() * 1.2,
    len: 1.4 + rand() * 3, phase: rand() * 60, speed: 26 + rand() * 22,
  }));
  scene.add(streaks);

  // ── Core chamber ─────────────────────────────────────────────────────────
  const core = new THREE.Group(); core.position.copy(CORE); scene.add(core);
  const heart = new THREE.Mesh(keep(new THREE.SphereGeometry(.75, 32, 24)), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd49a").multiplyScalar(1.8) })));
  core.add(heart);
  const shell = new THREE.LineSegments(keep(new THREE.EdgesGeometry(keep(new THREE.IcosahedronGeometry(1.45, 1)))),
    keep(new THREE.LineBasicMaterial({ color: new THREE.Color("#e2b980").multiplyScalar(1.5), transparent: true, opacity: .8 })));
  core.add(shell);
  const ringMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color("#e2b980").multiplyScalar(1.3), transparent: true, opacity: .85 }));
  const rings = [2.2, 2.75, 3.3].map((r, i) => {
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(r, .022, 6, compact ? 64 : 120)), ringMat);
    ring.rotation.set(i * .9 + .4, i * .6, 0); core.add(ring); return ring;
  });
  const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glowTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })));
  halo.scale.setScalar(10); core.add(halo);

  const shaftTex = canvasTexture(16, 128, g => {
    const l = g.createLinearGradient(0, 0, 0, 128);
    l.addColorStop(0, "rgba(255,214,160,.55)"); l.addColorStop(1, "rgba(255,214,160,0)");
    g.fillStyle = l; g.fillRect(0, 0, 16, 128);
    const s = g.createLinearGradient(0, 0, 16, 0);
    s.addColorStop(0, "rgba(0,0,0,1)"); s.addColorStop(.5, "rgba(0,0,0,0)"); s.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out"; g.fillStyle = s; g.fillRect(0, 0, 16, 128);
  });
  const shaftMat = keep(new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide }));
  const shaftGeo = keep(new THREE.PlaneGeometry(1.6, 9));
  for (let i = 0; i < 5; i++) {
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.set(-4 + i * 2, 5.2, CORE.z - 1.5 + (i % 2) * 2); shaft.rotation.z = (i - 2) * .12;
    scene.add(shaft);
  }
  const DUST = compact ? 120 : 320;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) { dustPos[i * 3] = (rand() - .5) * 16; dustPos[i * 3 + 1] = rand() * 5; dustPos[i * 3 + 2] = CORE.z + 10 - rand() * 18; }
  const dustGeo = keep(new THREE.BufferGeometry()); dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, keep(new THREE.PointsMaterial({ map: glowTexture, size: .07, color: "#f5dcb0", transparent: true, opacity: .6, depthWrite: false, blending: THREE.AdditiveBlending })));
  scene.add(dust);

  // ── GAP monogram: sampled from text, particles fly from the core surface ──
  const textCanvas = document.createElement("canvas"); textCanvas.width = 600; textCanvas.height = 220;
  const tg = textCanvas.getContext("2d", { willReadFrequently: true })!;
  tg.fillStyle = "#fff"; tg.font = "700 200px system-ui, -apple-system, 'Segoe UI', sans-serif";
  tg.textAlign = "center"; tg.textBaseline = "middle"; tg.fillText("GAP", 300, 115);
  const pixels = tg.getImageData(0, 0, 600, 220).data;
  const filled: number[] = [];
  for (let y = 0; y < 220; y += 2) for (let x = 0; x < 600; x += 2) if (pixels[(y * 600 + x) * 4 + 3] > 128) filled.push(x, y);
  const P = compact ? 2200 : 4800;
  const start = new Float32Array(P * 3), target = new Float32Array(P * 3), delay = new Float32Array(P);
  const pPos = new Float32Array(P * 3), pCol = new Float32Array(P * 3);
  const textWidth = Math.min(7.2, 5.2 * camera.aspect + 1.2);
  for (let i = 0; i < P; i++) {
    const k = (Math.floor(rand() * filled.length / 2)) * 2;
    target[i * 3] = CORE.x + (filled[k] / 600 - .5) * textWidth;
    target[i * 3 + 1] = CORE.y + (.5 - filled[k + 1] / 220) * textWidth * (220 / 600);
    target[i * 3 + 2] = CORE.z + 2 + (rand() - .5) * .15;
    const u = rand() * Math.PI * 2, v = Math.acos(2 * rand() - 1), r = .7 + rand() * .8;
    start[i * 3] = CORE.x + r * Math.sin(v) * Math.cos(u);
    start[i * 3 + 1] = CORE.y + r * Math.sin(v) * Math.sin(u);
    start[i * 3 + 2] = CORE.z + r * Math.cos(v);
    delay[i] = rand() * .45;
    const warm = rand() < .82;
    pCol[i * 3] = warm ? 1 : .95; pCol[i * 3 + 1] = warm ? .78 : .92; pCol[i * 3 + 2] = warm ? .48 : .85;
  }
  pPos.set(start);
  const pGeo = keep(new THREE.BufferGeometry());
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
  const pMat = keep(new THREE.PointsMaterial({ map: glowTexture, size: compact ? .075 : .055, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  const monogram = new THREE.Points(pGeo, pMat); monogram.frustumCulled = false; scene.add(monogram);

  // ── Post: half-res bloom on capable devices only ─────────────────────────
  let composer: { render(): void; setSize(w: number, h: number): void; dispose(): void } | undefined;
  if (!compact) {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
      import("three/addons/postprocessing/EffectComposer.js"),
      import("three/addons/postprocessing/RenderPass.js"),
      import("three/addons/postprocessing/UnrealBloomPass.js"),
      import("three/addons/postprocessing/OutputPass.js"),
    ]);
    const c = new EffectComposer(renderer);
    c.addPass(new RenderPass(scene, camera));
    c.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .85, .55, .82));
    c.addPass(new OutputPass());
    composer = c;
  }

  // ── Timeline ─────────────────────────────────────────────────────────────
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const smooth = (a: number, b: number, v: number) => { const s = clamp01((v - a) / (b - a)); return s * s * (3 - 2 * s); };
  const keys = [[0, 7], [1.3, 3.2], [2.5, -20], [3.5, -50], [4.5, -60.5], [7, -62.6]];
  const slopes = keys.map((p, i) => {
    if (i === 0 || i === keys.length - 1) return 0;
    const a = (p[1] - keys[i - 1][1]) / (p[0] - keys[i - 1][0]), b = (keys[i + 1][1] - p[1]) / (keys[i + 1][0] - p[0]);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  });
  const travel = (t: number) => {
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
      const [a, z0] = keys[i - 1], [b, z1] = keys[i], h = b - a, u = (t - a) / h, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * z0 + (u3 - 2 * u2 + u) * h * slopes[i - 1] + (-2 * u3 + 3 * u2) * z1 + (u3 - u2) * h * slopes[i];
    }
    return keys[keys.length - 1][1];
  };
  const END = 7;
  const look = new THREE.Vector3(), corridorLook = new THREE.Vector3(), tmpColor = new THREE.Color();
  const ledGold = new THREE.Color("#ffc679"), ledTeal = new THREE.Color("#7fd3c4");

  let frame = 0, stopped = false, started = 0, lastFrame = 0;
  const resize = () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); composer?.setSize(innerWidth, innerHeight);
  };
  const lost = (e: Event) => { e.preventDefault(); complete(); };
  canvas.addEventListener("webglcontextlost", lost);
  window.addEventListener("resize", resize);
  renderer.compile(scene, camera);

  const render = (now: number) => {
    if (stopped) return;
    frame = requestAnimationFrame(render);
    if (compact && now - lastFrame < 1000 / 30) return;
    lastFrame = now;
    const t = started ? (now - started) / 1000 : 0;
    const z = travel(t);

    // Camera: gentle handheld drift, speed-ramp FOV breathing, then settle on the core.
    const arrive = smooth(3.4, 4.8, t);
    camera.position.set(Math.sin(t * .7) * .22 + arrive * Math.sin((t - 3.4) * .45) * 1.1, 1.35 + Math.sin(t * 1.1) * .05 + arrive * .15, z);
    corridorLook.set(0, 1.55, z - 10);
    look.copy(corridorLook).lerp(CORE, arrive);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * .8) * .015 - smooth(1.6, 2.6, t) * (1 - smooth(3, 3.8, t)) * .035);
    camera.fov = 52 + 11 * smooth(1.4, 2.8, t) * (1 - smooth(3.2, 4.4, t)) - 6 * smooth(4.4, 6.6, t);
    camera.updateProjectionMatrix();
    follow.position.set(.4, 2.6, z - 2.5);

    // LEDs wake in a wave that races ahead of the camera.
    const front = 6 - t * 46;
    for (let i = 0; i < ledCount; i++) {
      const lit = smooth(front, front + 2.5, ledZ[i]);
      const blink = .55 + .45 * Math.sin(t * (3 + ledSeed[i] % 5) + ledSeed[i]);
      const b = lit * (ledHue[i] ? 1.3 : 1.5) * (.55 + .45 * blink);
      tmpColor.copy(ledHue[i] ? ledTeal : ledGold).multiplyScalar(b);
      leds.setColorAt(i, tmpColor);
    }
    leds.instanceColor!.needsUpdate = true;

    // Data streaks only during the ramp.
    const streakAmt = smooth(1.2, 1.8, t) * (1 - smooth(3.6, 4.3, t));
    streaks.visible = streakAmt > 0.01;
    if (streaks.visible) {
      for (let i = 0; i < STREAKS; i++) {
        const s = lane[i], rel = 4 - ((s.phase + t * s.speed) % 46);
        m4.makeScale(1, 1, s.len * streakAmt).setPosition(s.x, s.y, z + rel);
        streaks.setMatrixAt(i, m4);
      }
      streaks.instanceMatrix.needsUpdate = true;
    }

    // Core: dormant pulse, flares on arrival, then dissolves into the monogram.
    const dissolve = smooth(4.7, 5.4, t);
    const pulse = 1 + Math.sin(t * 5) * .04;
    heart.scale.setScalar(pulse * (1 + arrive * .25) * (1 - dissolve));
    shell.scale.setScalar(1 + dissolve * .8); (shell.material as THREE.LineBasicMaterial).opacity = .8 * (1 - dissolve); shell.visible = dissolve < .99;
    shell.rotation.y = t * .5; shell.rotation.x = t * .22;
    rings.forEach((ring, i) => { ring.rotation.z += .012 * (i + 1); ring.rotation.x += .004 * (i - 1); ring.scale.setScalar(1 + dissolve * (1.4 + i * .4)); });
    ringMat.opacity = .85 * (1 - dissolve); rings.forEach(ring => { ring.visible = dissolve < .99; });
    halo.material.opacity = arrive * (1 - dissolve * .6);
    coreLight.intensity = 140 * arrive * (1 - dissolve * .5);
    shaftMat.opacity = .5 * arrive;
    for (let i = 0; i < DUST; i++) dustPos[i * 3 + 1] = (dustPos[i * 3 + 1] + .003) % 5;
    dustGeo.attributes.position.needsUpdate = true;

    const form = t - 4.75;
    pMat.opacity = smooth(4.6, 5, t);
    if (form > -.2) {
      for (let i = 0; i < P; i++) {
        const u = smooth(0, 1.15, form - delay[i]), e = 1 - Math.pow(1 - u, 3);
        const swirl = Math.sin(u * Math.PI) * .45;
        const j = i * 3;
        pPos[j] = start[j] + (target[j] - start[j]) * e + Math.cos(i + t * 2) * swirl;
        pPos[j + 1] = start[j + 1] + (target[j + 1] - start[j + 1]) * e + Math.sin(i * 1.7 + t * 2) * swirl;
        pPos[j + 2] = start[j + 2] + (target[j + 2] - start[j + 2]) * e;
        if (u >= 1) pPos[j + 1] += Math.sin(t * 2 + i) * .006;
      }
      pGeo.attributes.position.needsUpdate = true;
    }

    overlay.style.setProperty("--flight-progress", String(clamp01(t / END)));
    if (t > 4.95 && !overlay.dataset.title) overlay.dataset.title = "true";
    if (t > 6.25 && !overlay.dataset.ending) overlay.dataset.ending = "true";
    if (composer) composer.render(); else renderer.render(scene, camera);
    if (!started) started = performance.now();
    if (!overlay.dataset.ready) overlay.dataset.ready = "true";
    if (t >= END) { cancelAnimationFrame(frame); complete(); }
  };
  frame = requestAnimationFrame(render);

  return () => {
    stopped = true; cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize); canvas.removeEventListener("webglcontextlost", lost);
    composer?.dispose();
    disposables.forEach(d => d.dispose());
    renderer.dispose(); renderer.forceContextLoss();
  };
}
