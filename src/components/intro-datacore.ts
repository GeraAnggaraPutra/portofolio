import * as THREE from "three";

/**
 * "Data Core": a ~7s cinematic opener rendered live. Dark server corridor wakes up,
 * the camera speed-ramps through it with data streaks, settles in a core chamber,
 * and the core bursts into a spinning data galaxy. Procedural only: no downloads.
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
  rackMat.map = vents;
  if (compact) {
    rackMat.emissiveMap = vents;
    rackMat.emissive.set("#98b6cc");
    rackMat.emissiveIntensity = .65;
  }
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

  // Two bundles of fibre optics thread the aisle and wind into the reactor.
  // Bake their paths once. A travelling pulse is driven by a single uniform.
  const fibres = compact ? 8 : 14;
  const steps = compact ? 112 : 192;
  const paths = new THREE.BufferGeometry();
  const vertices: number[] = [], coords: number[] = [], faces: number[] = [];
  for (let i = 0; i < fibres; i++) {
    const side = i % 2 ? 1 : -1;
    const strand = Math.floor(i / 2);
    const width = strand === 0 ? .023 : .008;
    for (let j = 0; j <= steps; j++) {
      const d = j / steps;
      const twist = d * 13 + strand * .085 + Math.sin(d * 9) * .65;
      const radius = (1.42 + strand * .055) * (1 - Math.pow(d, 12));
      const x = side * radius * Math.cos(twist);
      const y = 1.95 + side * radius * .87 * Math.sin(twist) - .45 * d;
      const k = vertices.length / 3;
      for (const edge of [-1, 1]) {
        vertices.push(x + edge * width * Math.cos(twist), y + edge * width * Math.sin(twist), 4 - d * 78);
        coords.push(d, side * (1 + strand));
      }
      if (j) faces.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  paths.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  paths.setAttribute("uv", new THREE.Float32BufferAttribute(coords, 2));
  paths.setIndex(faces);
  const fibreMat = keep(new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, strength: { value: 0 } },
    vertexShader: `
      varying vec2 path;
      void main(){
        path = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 path;
      uniform float time, strength;
      void main(){
        float wave = fract(path.x * 3.5 - time * 1.7 + abs(path.y) * .031);
        float pulse = pow(wave, 8.) * (1. - smoothstep(.96, 1., wave));
        vec3 color = path.y > 0. ? vec3(.19,.65,.8) : vec3(1.,.51,.13);
        gl_FragColor = vec4(color * (1. + 4. * pulse), strength * (.34 + pulse));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  fibreMat.forceSinglePass = true;
  const stream = new THREE.Mesh(keep(paths), fibreMat);
  scene.add(stream);

  // Blast doors frame the cold open; a hot seam glows before they part.
  const doorMat = solid("#2a3036", .8, .35);
  const doorGeo = keep(new THREE.BoxGeometry(2.45, 5.2, .25));
  const trimMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color("#e2b980").multiplyScalar(1.2) }));
  const trimGeo = keep(new THREE.BoxGeometry(.04, 5.2, .27));
  const ribGeo = keep(new THREE.BoxGeometry(2.1, .05, .28));
  const doors = [-1, 1].map(side => {
    const door = new THREE.Mesh(doorGeo, doorMat); door.position.set(side * 1.225, 2.5, 5.4); scene.add(door);
    const trim = new THREE.Mesh(trimGeo, trimMat); trim.position.x = -side * 1.2; door.add(trim);
    for (let k = 0; k < 4; k++) { const rib = new THREE.Mesh(ribGeo, doorMat); rib.position.y = -1.8 + k * 1.2; door.add(rib); }
    return door;
  });
  const seamMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd9a0").multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  const seam = new THREE.Mesh(keep(new THREE.PlaneGeometry(.05, 5.2)), seamMat);
  seam.position.set(0, 2.5, 5.56); scene.add(seam);

  // Holographic telemetry panels drift above the racks.
  const holoTex = canvasTexture(256, 144, g => {
    g.strokeStyle = "rgba(255,220,170,.9)"; g.lineWidth = 2; g.strokeRect(3, 3, 250, 138);
    g.fillStyle = "rgba(255,220,170,.55)";
    for (let i = 0; i < 14; i++) { const h = 10 + rand() * 60; g.fillRect(14 + i * 9, 128 - h, 5, h); }
    g.beginPath(); g.moveTo(150, 110);
    for (let x = 150; x < 246; x += 6) g.lineTo(x, 60 + Math.sin(x * .13) * 22 + rand() * 12);
    g.stroke();
    g.fillStyle = "rgba(255,220,170,.7)";
    for (let i = 0; i < 5; i++) g.fillRect(150, 14 + i * 8, 30 + rand() * 60, 3);
    g.fillRect(14, 14, 60, 6); g.fillRect(14, 26, 34, 3);
  });
  const HOLOS = compact ? 12 : 26;
  const holos = keep(new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(1.5, .85)),
    keep(new THREE.MeshBasicMaterial({ map: holoTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), HOLOS));
  const holoZ = new Float32Array(HOLOS), holoTeal = new Uint8Array(HOLOS), holoSeed = new Float32Array(HOLOS);
  const holoObj = new THREE.Object3D();
  for (let i = 0; i < HOLOS; i++) {
    const side = i % 2 ? 1 : -1, z = 1 - Math.floor(i / 2) * (54 / (HOLOS / 2)) - rand();
    holoObj.position.set(side * (1.75 + rand() * .2), 2.7 + rand() * .9, z);
    holoObj.rotation.set(0, -side * (.55 + rand() * .2), 0); holoObj.updateMatrix();
    holos.setMatrixAt(i, holoObj.matrix); holos.setColorAt(i, new THREE.Color(0, 0, 0));
    holoZ[i] = z; holoTeal[i] = rand() < .3 ? 1 : 0; holoSeed[i] = rand() * 20;
  }
  scene.add(holos);
  const holoGold = new THREE.Color("#ffcf8f"), holoCyan = new THREE.Color("#8fe0d2");

  // Overhead cable trays add density without extra lights.
  const trays = keep(new THREE.InstancedMesh(keep(new THREE.BoxGeometry(.5, .12, 2.3)), solid("#15191d", .6, .5), 48));
  for (let i = 0; i < 24; i++) for (const side of [-1, 1]) {
    m4.makeTranslation(side * 1.85, 4.55, RACK_FIRST - .6 - i * 2.4); trays.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m4);
  }
  scene.add(trays);

  // Chamfered steel arches and inset running lights share two draw calls.
  const spans = 12;
  const block = keep(new THREE.BoxGeometry());
  const arches = keep(new THREE.InstancedMesh(block, solid("#45505b", .52, .32), spans * 6));
  const inlays = keep(new THREE.InstancedMesh(block, keep(new THREE.MeshBasicMaterial({
    color: "#ffffff", toneMapped: false,
  })), spans * 8));
  const beam = new THREE.Object3D();
  let steel = 0, light = 0;
  const amber = new THREE.Color("#ffca83"), ice = new THREE.Color("#86c7cc");
  for (let i = 0; i < spans; i++) {
    const z = 2 - i * 4.8;
    for (const side of [-1, 1]) {
      const rib = (x: number, y: number, length: number, angle: number) => {
        beam.position.set(side * x, y, z);
        beam.rotation.z = side * angle;
        beam.scale.set(.16, length, .24);
        beam.updateMatrix();
        arches.setMatrixAt(steel++, beam.matrix);
        beam.position.z += .125;
        beam.scale.set(.028, length * .91, .012);
        beam.updateMatrix();
        inlays.setMatrixAt(light, beam.matrix);
        inlays.setColorAt(light++, i % 3 === 1 ? ice : amber);
      };
      rib(2.16, 1.63, 3.46, 0);
      rib(1.66, 3.86, 1.43, Math.PI / 4);
      rib(.58, 4.36, 1.17, Math.PI / 2);
      m4.makeScale(.032, .01, 4.64).setPosition(side * 1.46, -.085, z - 2.4);
      inlays.setMatrixAt(light, m4);
      inlays.setColorAt(light++, amber);
    }
  }
  scene.add(arches, inlays);

  // Low ground fog: two large additive sheets with a scrolling soft texture.
  const fogTex = canvasTexture(128, 128, g => {
    for (let i = 0; i < 26; i++) {
      const x = rand() * 128, y = rand() * 128, r = 14 + rand() * 30;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(190,200,210,.22)"); gr.addColorStop(1, "rgba(190,200,210,0)");
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }
  });
  fogTex.wrapS = fogTex.wrapT = THREE.RepeatWrapping; fogTex.repeat.set(2, 6);
  const fogMat = keep(new THREE.MeshBasicMaterial({ map: fogTex, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
  const fogGeo = keep(new THREE.PlaneGeometry(12, 95));
  for (const y of [.15, .45]) {
    const sheet = new THREE.Mesh(fogGeo, fogMat);
    sheet.rotation.x = -Math.PI / 2; sheet.position.set(0, y, -40); scene.add(sheet);
  }

  // ── Core chamber ─────────────────────────────────────────────────────────
  const core = new THREE.Group(); core.position.copy(CORE); scene.add(core);
  coreLight.position.copy(CORE);
  const plasma = keep(new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, charge: { value: 0 } },
    vertexShader: `
      varying vec3 p;
      varying vec3 n;
      void main() {
        p = normal;
        n = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 p, n;
      uniform float time, charge;
      void main(){
        vec3 q = p * 3.;
        for(int i = 0; i < 3; i++) {
          q += .54 * sin(q.yzx * 1.64 + time) + .3 * cos(q.zxy * 2.3 - time);
        }
        float field = abs(sin(3. * q.x + q.y) + sin(q.z * 4.2));
        float veins = exp(-field * 4.);
        float rim = pow(1. - clamp(normalize(n).z, 0., 1.), 2.);
        vec3 tint = mix(vec3(.16,.028,.006), vec3(1.7,.48,.045), veins);
        tint += vec3(2.,1.25,.54) * (rim + charge * charge);
        gl_FragColor = vec4(tint, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  const heart = new THREE.Mesh(keep(new THREE.SphereGeometry(.92, 40, 28)), plasma);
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

  // Echo the engraved dial on the opening doors with a suspended brass iris.
  const teeth = compact ? 72 : 144;
  const brass = keep(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  const iris = keep(new THREE.InstancedMesh(block, brass, teeth));
  const bronze = new THREE.Color("#a16c36"), ivory = new THREE.Color("#ffe2aa");
  for (let i = 0; i < teeth; i++) {
    const a = i * Math.PI * 2 / teeth;
    const major = i % (teeth / 12) === 0;
    beam.position.set(1.86 * Math.cos(a), 1.86 * Math.sin(a), 0);
    beam.rotation.set(0, 0, a);
    beam.scale.set(major ? .29 : .1, major ? .052 : .023, .08);
    beam.updateMatrix();
    iris.setMatrixAt(i, beam.matrix);
    iris.setColorAt(i, major ? ivory : bronze);
  }
  core.add(iris);

  const shaftTex = canvasTexture(16, 128, g => {
    const l = g.createLinearGradient(0, 0, 0, 128);
    l.addColorStop(0, "rgba(255,214,160,0)");
    l.addColorStop(.42, "rgba(255,214,160,.45)");
    l.addColorStop(1, "rgba(255,214,160,0)");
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
  const DUST = compact ? 200 : 600;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) { dustPos[i * 3] = (rand() - .5) * 16; dustPos[i * 3 + 1] = rand() * 5; dustPos[i * 3 + 2] = i % 3 ? CORE.z + 10 - rand() * 18 : 4 - rand() * 60; }
  const dustGeo = keep(new THREE.BufferGeometry()); dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, keep(new THREE.PointsMaterial({ map: glowTexture, size: .07, color: "#f5dcb0", transparent: true, opacity: .6, depthWrite: false, blending: THREE.AdditiveBlending })));
  scene.add(dust);

  // A data network surrounds the core: nodes, links and packets travelling along them.
  const NODES = compact ? 22 : 40;
  const nodePos: THREE.Vector3[] = [];
  for (let i = 0; i < NODES; i++) {
    const u = rand() * Math.PI * 2, y = (rand() - .35) * 1.4, r = 5 + rand() * 3.5;
    nodePos.push(new THREE.Vector3(CORE.x + Math.cos(u) * r, CORE.y + y * 2.2, CORE.z - Math.abs(Math.sin(u)) * r * .9 + 1));
  }
  const edges: [number, number][] = [];
  nodePos.forEach((a, i) => {
    nodePos.map((b, j) => [j, a.distanceTo(b)] as const).filter(([j]) => j !== i).sort((x, y) => x[1] - y[1]).slice(0, 2)
      .forEach(([j]) => { if (!edges.some(([p, q]) => p === j && q === i)) edges.push([i, j]); });
  });
  const linkPos = new Float32Array(edges.length * 6);
  edges.forEach(([a, b], k) => { nodePos[a].toArray(linkPos, k * 6); nodePos[b].toArray(linkPos, k * 6 + 3); });
  const linkGeo = keep(new THREE.BufferGeometry()); linkGeo.setAttribute("position", new THREE.BufferAttribute(linkPos, 3));
  const linkMat = keep(new THREE.LineBasicMaterial({ color: "#c9a26b", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(new THREE.LineSegments(linkGeo, linkMat));
  const nodeArr = new Float32Array(NODES * 3); nodePos.forEach((v, i) => v.toArray(nodeArr, i * 3));
  const nodeGeo = keep(new THREE.BufferGeometry()); nodeGeo.setAttribute("position", new THREE.BufferAttribute(nodeArr, 3));
  const nodeMat = keep(new THREE.PointsMaterial({ map: glowTexture, size: .5, color: new THREE.Color("#ffd8a0").multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(new THREE.Points(nodeGeo, nodeMat));
  const packetArr = new Float32Array(edges.length * 3), packetPhase = edges.map(() => rand()), packetSpeed = edges.map(() => .5 + rand() * .9);
  const packetGeo = keep(new THREE.BufferGeometry()); packetGeo.setAttribute("position", new THREE.BufferAttribute(packetArr, 3));
  const packetMat = keep(new THREE.PointsMaterial({ map: glowTexture, size: .35, color: new THREE.Color("#fff0d0").multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  const packets = new THREE.Points(packetGeo, packetMat); packets.frustumCulled = false; scene.add(packets);

  // Anamorphic streak + shockwave sell the moment the core breaks.
  const streakTex = canvasTexture(256, 32, g => {
    const gr = g.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, "rgba(255,200,130,0)"); gr.addColorStop(.5, "rgba(255,236,200,1)"); gr.addColorStop(1, "rgba(255,200,130,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 32);
    const v = g.createLinearGradient(0, 0, 0, 32);
    v.addColorStop(0, "rgba(0,0,0,1)"); v.addColorStop(.5, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out"; g.fillStyle = v; g.fillRect(0, 0, 256, 32);
  });
  const flare = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: streakTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })));
  flare.position.copy(CORE).add(new THREE.Vector3(0, 0, 1.5)); flare.scale.set(24, .7, 1); scene.add(flare);
  const shockMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd6a0").multiplyScalar(2), transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  const shock = new THREE.Mesh(keep(new THREE.RingGeometry(.92, 1, 96)), shockMat);
  shock.position.copy(CORE); scene.add(shock);

  // ── Data galaxy: the core bursts into a spinning spiral disk of particles ──
  // Each star keeps its radius, angle and height on the GPU. The spiral
  // unwinds from the heart without streaming thousands of positions per frame.
  const count = compact ? 3200 : 7800;
  const stars = new Float32Array(count * 3), seeds = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const d = Math.pow(rand(), .8);
    const scatter = rand() + rand() + rand() - 1.5;
    const diffuse = i % 5 === 0;
    stars[i * 3] = d;
    stars[i * 3 + 1] = i % 3 * Math.PI * 2 / 3 + d * 5.6 + scatter * (diffuse ? 3 : .48);
    stars[i * 3 + 2] = (rand() - .5) * (.1 + (1 - d) * .55) * (diffuse ? 3 : 1);
    seeds[i * 2] = rand();
    seeds[i * 2 + 1] = rand();
  }
  const starGeo = keep(new THREE.BufferGeometry());
  starGeo.setAttribute("position", new THREE.BufferAttribute(stars, 3));
  starGeo.setAttribute("seeds", new THREE.BufferAttribute(seeds, 2));
  const starMat = keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { age: { value: 0 }, scale: { value: 1 }, pixel: { value: 1 } },
    vertexShader: `
      attribute vec2 seeds;
      uniform float age, scale, pixel;
      varying vec3 tint;
      void main() {
        float d = position.x;
        float u = smoothstep(0., 1.24, age - seeds.x * .26);
        float spread = 1. - pow(1. - u, 3.);
        float a = position.y + (1. - spread) * (seeds.y * 6.28 + 2.)
                  + age * (.36 + .48 * (1. - d));
        float r = mix(.18 + seeds.y * .7, .06 + d * scale, spread);
        float y = mix((seeds.x - .5) * 1.65, position.z, spread);
        vec3 p = vec3(cos(a) * r, y, sin(a) * r);
        vec4 view = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(pixel * (1.85 + 5. * pow(seeds.y, 8.)) / -view.z, 1.2, 10.);
        #ifdef STARDUST
          gl_PointSize = clamp(pixel * (14. + 24. * seeds.y) / -view.z, 4., 52.);
        #endif
        tint = mix(vec3(1.,.54,.17), vec3(.32,.76,1.), smoothstep(.42,.96,d + seeds.x * .16));
        tint = mix(tint,vec3(1.,.91,.69),1. - smoothstep(.02,.37,d));
        tint *= smoothstep(0.,.35,age) * (.48 + .52 * seeds.y);
        #ifdef STARDUST
          tint *= smoothstep(.62,1.2,age);
        #endif
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      void main() {
        vec2 p = gl_PointCoord - .5;
        float glow = max(0., 1. - dot(p,p) * 4.);
        gl_FragColor = vec4(tint, glow * glow * .76);
        #ifdef STARDUST
          gl_FragColor = vec4(tint, glow * glow * glow * .052);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  const galaxy = new THREE.Points(starGeo, starMat);
  galaxy.frustumCulled = false;
  galaxy.position.copy(CORE);
  scene.add(galaxy);

  // Soft dust follows the very same spiral, using a subset of the star buffer.
  const hazeGeo = keep(new THREE.BufferGeometry());
  hazeGeo.setAttribute("position", starGeo.attributes.position);
  hazeGeo.setAttribute("seeds", starGeo.attributes.seeds);
  hazeGeo.setDrawRange(0, compact ? 550 : 1550);
  const hazeMat = keep(new THREE.ShaderMaterial({
    defines: { STARDUST: 1 }, uniforms: starMat.uniforms,
    vertexShader: starMat.vertexShader, fragmentShader: starMat.fragmentShader,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  const haze = new THREE.Points(hazeGeo, hazeMat);
  haze.frustumCulled = false;
  galaxy.add(haze);

  // A distant star field is revealed as the chamber lights fall away.
  const skyGeo = keep(new THREE.BufferGeometry());
  const skyPoints = new Float32Array((compact ? 480 : 1400) * 3);
  for (let i = 0; i < skyPoints.length; i += 3) {
    skyPoints[i] = (rand() - .5) * 58;
    skyPoints[i + 1] = (rand() - .5) * 32;
    skyPoints[i + 2] = -6 - rand() * 20;
  }
  skyGeo.setAttribute("position", new THREE.BufferAttribute(skyPoints, 3));
  const sky = new THREE.Points(skyGeo, keep(new THREE.PointsMaterial({
    color: "#adc9e5", transparent: true, opacity: 0, fog: false, depthWrite: false,
    size: .085, blending: THREE.AdditiveBlending,
  })));
  sky.position.copy(CORE);
  scene.add(sky);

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
    c.addPass(keep(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .65, .5, .88)));
    c.addPass(keep(new OutputPass()));
    composer = c;
  }

  // ── Timeline ─────────────────────────────────────────────────────────────
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const smooth = (a: number, b: number, v: number) => { const s = clamp01((v - a) / (b - a)); return s * s * (3 - 2 * s); };
  const keys = [[0, 8.2], [1.3, 4.6], [2.5, -20], [3.5, -50], [4.5, -60.5], [7, -62.6]];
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
  const shakeOffset = new THREE.Vector3(), look = new THREE.Vector3(), corridorLook = new THREE.Vector3(), tmpColor = new THREE.Color();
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
    if (compact && now - lastFrame < 1000 / 30 - 1) return;
    const delta = Math.min(.08, (now - lastFrame) / 1000);
    lastFrame = now;
    const t = started ? Math.max(0, (now - started) / 1000) : 0;
    const approach = smooth(3.48, 4.64, t);
    const release = smooth(4.68, 5.78, t);
    const closeUp = approach * (1 - release);
    const z = travel(t) - closeUp * (camera.aspect < .85 ? 5.1 : 6.9);
    const inside = z > -57;
    racks.visible = arches.visible = inlays.visible = trays.visible = strips.visible = inside;
    holos.visible = leds.visible = inside;

    // Camera: gentle handheld drift, speed-ramp FOV breathing, then settle on the core.
    const arrive = smooth(3.4, 4.8, t);
    const bank = smooth(1.1, 2.4, t) * (1 - smooth(2.4, 3.9, t));
    camera.position.set(Math.sin(t * .7) * .22 + arrive * Math.sin((t - 3.4) * .45) * 1.1 - bank * .54 + closeUp * 1.45,
      1.35 + Math.sin(t * 1.1) * .05 + arrive * .15 + bank * .52 - closeUp * .75, z);
    corridorLook.set(0, 1.55, z - 10);
    look.copy(corridorLook).lerp(CORE, arrive);
    // Impact shake when the core breaks (deterministic, decays fast).
    const kick = smooth(4.68, 4.72, t) * (1 - smooth(4.72, 5.2, t));
    if (kick > 0) camera.position.add(shakeOffset.set(Math.sin(t * 91) * .06, Math.cos(t * 77) * .05, 0).multiplyScalar(kick));
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * .8) * .015 - bank * .078 + closeUp * .085);
    camera.fov = 52 + 11 * smooth(1.4, 2.8, t) * (1 - smooth(3.2, 4.4, t)) - 6 * smooth(4.4, 6.6, t);
    camera.updateProjectionMatrix();
    follow.position.set(.4, 2.6, z - 2.5);

    // Cold open: seam heats up, doors part.
    const open = smooth(.35, 1.35, t);
    doors[0].position.x = -1.225 - open * 2.6; doors[1].position.x = 1.225 + open * 2.6;
    seamMat.opacity = smooth(0, .35, t) * (1 - smooth(.45, .9, t));

    // LEDs and holograms wake in a wave that races ahead of the camera.
    const front = 6 - Math.max(0, t - .6) * 50;
    for (let i = 0; inside && i < HOLOS; i++) {
      const on = smooth(front, front + 3, holoZ[i]);
      const flick = on < 1 ? (Math.sin(t * 60 + holoSeed[i]) > 0 ? 1 : .3) : .8 + .2 * Math.sin(t * 4 + holoSeed[i]);
      tmpColor.copy(holoTeal[i] ? holoCyan : holoGold).multiplyScalar(on * flick * .9);
      holos.setColorAt(i, tmpColor);
    }
    holos.instanceColor!.needsUpdate = true;
    // The corridor opens into a much taller chamber, clearing the outer rings.
    const chamber = smooth(3.34, 4.26, t);
    floor.position.y = -.1 - chamber * 5;
    ceiling.position.y = 5 + chamber * 6;
    fogMat.opacity = .13 * (1 - chamber);
    fogTex.offset.set(t * .02, t * .05);
    for (let i = 0; inside && i < ledCount; i++) {
      const lit = smooth(front, front + 2.5, ledZ[i]);
      const blink = .55 + .45 * Math.sin(t * (3 + ledSeed[i] % 5) + ledSeed[i]);
      const b = lit * (ledHue[i] ? 1.3 : 1.5) * (.55 + .45 * blink);
      tmpColor.copy(ledHue[i] ? ledTeal : ledGold).multiplyScalar(b);
      leds.setColorAt(i, tmpColor);
    }
    leds.instanceColor!.needsUpdate = true;

    // Data streaks only during the ramp.
    const streakAmt = smooth(1.2, 1.8, t) * (1 - smooth(3.6, 4.3, t));
    stream.visible = t > .72 && t < 4.65;
    fibreMat.uniforms.time.value = t;
    fibreMat.uniforms.strength.value = smooth(.72, 1.65, t) * (1 - smooth(3.74, 4.65, t));
    streaks.visible = streakAmt > 0.01;
    if (streaks.visible) {
      for (let i = 0; i < STREAKS; i++) {
        const s = lane[i], rel = 4 - ((s.phase + t * s.speed) % 46);
        m4.makeScale(1, 1, s.len * streakAmt).setPosition(s.x, s.y, z + rel);
        streaks.setMatrixAt(i, m4);
      }
      streaks.instanceMatrix.needsUpdate = true;
    }

    // Core: dormant pulse, flares on arrival, then bursts into the galaxy.
    const dissolve = smooth(4.7, 5.4, t);
    const charge = smooth(4.26, 4.7, t);
    plasma.uniforms.time.value = t * 1.25 + charge * .65;
    plasma.uniforms.charge.value = charge;
    iris.rotation.set(.15 * Math.sin(t), -.38 * closeUp, t * .34 + charge * .63);
    iris.scale.setScalar(1 - charge * .24 + dissolve * 2);
    brass.opacity = .94 * (1 - dissolve);
    iris.visible = dissolve < .99;
    const pulse = (1 + Math.sin(t * 5) * .04) * (1 - charge * .42);
    heart.scale.setScalar(pulse * (1 + arrive * .25) * (1 - dissolve));
    shell.scale.setScalar(1 + dissolve * .8); (shell.material as THREE.LineBasicMaterial).opacity = .8 * (1 - dissolve); shell.visible = dissolve < .99;
    shell.rotation.y = t * .5; shell.rotation.x = t * .22;
    rings.forEach((ring, i) => {
      ring.rotation.x = .4 + i * .9 + t * .32 * (i - 1);
      ring.rotation.y = i * .6 + t * (.3 + i * .16) + arrive * 1.1;
      ring.scale.setScalar(1 + dissolve * (1.4 + i * .4));
    });
    ringMat.opacity = .85 * (1 - dissolve); rings.forEach(ring => { ring.visible = dissolve < .99; });
    halo.material.opacity = arrive * (.52 + charge * .46);
    coreLight.intensity = 35 * arrive * (1 - dissolve);
    shaftMat.opacity = .42 * arrive * (1 - dissolve * .8);
    for (let i = 0; i < DUST; i++) dustPos[i * 3 + 1] = (dustPos[i * 3 + 1] + .18 * delta) % 5;
    dustGeo.attributes.position.needsUpdate = true;

    // Network wakes on arrival; packets flow along links.
    const net = arrive * (1 - smooth(5.6, 6.6, t) * .5);
    linkMat.opacity = .35 * net; nodeMat.opacity = net; packetMat.opacity = net;
    if (net > 0) {
      for (let k = 0; k < edges.length; k++) {
        const u = (packetPhase[k] + t * packetSpeed[k]) % 1, A = nodePos[edges[k][0]], B = nodePos[edges[k][1]];
        packetArr[k * 3] = A.x + (B.x - A.x) * u; packetArr[k * 3 + 1] = A.y + (B.y - A.y) * u; packetArr[k * 3 + 2] = A.z + (B.z - A.z) * u;
      }
      packetGeo.attributes.position.needsUpdate = true;
    }
    const burst = smooth(4.62, 4.74, t) * (1 - smooth(4.74, 5.5, t));
    flare.material.opacity = arrive * .16 * (1 - dissolve * .4) + burst * .58;
    flare.scale.set(24 + burst * 18, .42 + burst * .27, 1);
    const wave = smooth(4.7, 5.6, t);
    shock.visible = wave > 0 && wave < 1;
    shock.scale.setScalar(1 + wave * 15); shock.lookAt(camera.position);
    shockMat.opacity = (1 - wave) * .9;

    sky.visible = t > 4.4;
    sky.material.opacity = smooth(4.4, 5.65, t) * .44;
    galaxy.visible = t > 4.56;
    haze.visible = t > 5.18;
    if (galaxy.visible) {
      galaxy.rotation.set(.28 + smooth(4.7, 6.8, t) * .47, 0, -.26 + dissolve * .1);
      starMat.uniforms.age.value = t - 4.56;
      // Leave the lower letterbox clear for the name as the disk tilts.
      starMat.uniforms.scale.value = Math.min(4.25, camera.aspect * 4.3);
      const rise = smooth(5.04, 5.9, t) * .66;
      galaxy.position.y = CORE.y + rise;
      halo.position.y = rise;
      flare.position.y = CORE.y + rise;
      starMat.uniforms.pixel.value = Math.min(21, canvas.height / (compact ? 63 : 48));
      halo.scale.setScalar(10 - dissolve * 5);
      halo.material.opacity = .4 + .52 * dissolve;
    }

    overlay.style.setProperty("--flight-progress", String(clamp01(t / END)));
    if (t > 4.95 && !overlay.dataset.title) overlay.dataset.title = "true";
    if (t > 6.25 && !overlay.dataset.ending) overlay.dataset.ending = "true";
    if (composer) composer.render(); else renderer.render(scene, camera);
    if (!started) { started = performance.now(); score(); }
    if (!overlay.dataset.ready) overlay.dataset.ready = "true";
    if (t >= END) { cancelAnimationFrame(frame); complete(); }
  };

  // ── Score: synthesized live with Web Audio, cued to the film timeline ────
  // Browsers block sound until a gesture, so it joins at the first click/tap/key.
  let audio: AudioContext | undefined;
  try { audio = new AudioContext(); } catch { audio = undefined; }
  let master: GainNode | undefined, scored = false;
  const filmTime = () => started ? (performance.now() - started) / 1000 : 0;
  const score = () => {
    if (!audio || scored || stopped || audio.state !== "running") return;
    scored = true;
    const ac = audio, from = filmTime(), base = ac.currentTime - from;
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    master = ac.createGain(); master.gain.setValueAtTime(0, ac.currentTime);
    master.gain.linearRampToValueAtTime(.55, ac.currentTime + .4); master.connect(comp);
    const out = master;
    const noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    const env = (g: GainNode, at: number, dur: number, peak: number, attack = .05) => {
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + attack);
      g.gain.exponentialRampToValueAtTime(.0001, at + dur);
    };
    const when = (cue: number) => cue >= from - .02 ? base + Math.max(cue, from) : -1;
    const tone = (cue: number, dur: number, type: OscillatorType, f0: number, f1: number, peak: number, attack?: number, cutoff = 20000) => {
      const at = when(cue); if (at < 0) return;
      const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
      o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur);
      lp.frequency.value = cutoff; env(g, at, dur, peak, attack);
      o.connect(lp).connect(g).connect(out); o.start(at); o.stop(at + dur + .05);
    };
    const noise = (cue: number, dur: number, kind: BiquadFilterType, f0: number, f1: number, peak: number, attack?: number) => {
      const at = when(cue); if (at < 0) return;
      const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      n.buffer = noiseBuf; n.loop = true; f.type = kind; f.Q.value = 1.2;
      f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + dur);
      env(g, at, dur, peak, attack);
      n.connect(f).connect(g).connect(out); n.start(at); n.stop(at + dur + .05);
    };
    // Bed: detuned low drone for the whole film.
    const bedAt = base + from, bedEnd = base + END + .6;
    for (const f of [55, 55.6, 82.4]) {
      const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
      o.type = "sawtooth"; o.frequency.value = f; lp.frequency.value = 260;
      g.gain.setValueAtTime(0, bedAt); g.gain.linearRampToValueAtTime(.08, bedAt + .8); g.gain.linearRampToValueAtTime(0, bedEnd);
      o.connect(lp).connect(g).connect(out); o.start(bedAt); o.stop(bedEnd + .05);
    }
    tone(0, .9, "sine", 110, 220, .12, .4);                         // seam heats
    tone(.35, .9, "sine", 70, 32, .5, .01);                         // door unlock thud
    noise(.35, 1.1, "bandpass", 300, 1400, .22, .2);                // doors slide
    for (let i = 0; i < 9; i++) tone(.7 + i * .11, .08, "sine", 1400 + (i % 3) * 420, 1400 + (i % 3) * 420, .05, .005); // racks wake
    noise(1.2, 2.4, "lowpass", 250, 5000, .32, 1.2);                // speed-ramp whoosh
    tone(1.4, 2, "sawtooth", 60, 140, .06, 1, 900);                 // engine swell
    tone(3.1, 1.6, "sawtooth", 90, 520, .09, 1.4, 1800);            // riser into the core
    noise(3.3, 1.4, "highpass", 2000, 9000, .06, 1.3);              // riser air
    tone(4.68, 1.8, "sine", 80, 28, .9, .01);                       // impact
    noise(4.68, 1.4, "lowpass", 3000, 150, .45, .01);               // shock debris
    [440, 554.4, 659.3, 880].forEach((f, i) => tone(4.85 + i * .06, 2.4, "triangle", f, f, .045, .5)); // galaxy shimmer
  };
  const unlock = () => { audio?.resume().then(score, () => undefined); };
  const gestures = ["pointerdown", "keydown", "touchstart"] as const;
  gestures.forEach(ev => window.addEventListener(ev, unlock, { capture: true }));
  audio?.resume().then(() => undefined, () => undefined);
  frame = requestAnimationFrame(render);

  return () => {
    stopped = true; cancelAnimationFrame(frame);
    gestures.forEach(ev => window.removeEventListener(ev, unlock, { capture: true }));
    if (audio) {
      const ac = audio;
      master?.gain.cancelScheduledValues(ac.currentTime);
      master?.gain.setTargetAtTime(0, ac.currentTime, .15);
      window.setTimeout(() => { ac.close().catch(() => undefined); }, 700);
    }
    window.removeEventListener("resize", resize); canvas.removeEventListener("webglcontextlost", lost);
    composer?.dispose();
    disposables.forEach(d => d.dispose());
    renderer.dispose(); renderer.forceContextLoss();
  };
}
