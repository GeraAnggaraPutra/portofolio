import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/** A short, deterministic film. One renderer, no downloaded models or textures. */
export function createIntroFlight(canvas: HTMLCanvasElement, overlay: HTMLElement, complete: () => void) {
  const device = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  const constrained = !!device.connection?.saveData || (device.deviceMemory !== undefined && device.deviceMemory <= 4);
  const compact = innerWidth < 700 || matchMedia("(pointer: coarse)").matches || constrained;
  let pixelRatio = Math.min(devicePixelRatio, compact ? 1 : 1.6);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !compact, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  const scene = new THREE.Scene();
  // Mobile uses a tiny softbox cubemap directly, avoiding the multi-pass PMREM
  // capture/blur and PBR shader startup. Metal highlights remain part of the scene.
  let environment: THREE.WebGLRenderTarget | undefined;
  let softbox: THREE.CubeTexture | undefined;
  if (compact) {
    const faces = Array.from({ length: 6 }, (_, i) => {
      const face = document.createElement("canvas"); face.width = face.height = 64;
      const ctx = face.getContext("2d")!;
      const gradient = ctx.createLinearGradient(0, 0, 64, 64);
      gradient.addColorStop(0, i === 2 ? "#e4d6b6" : "#a3bdc4");
      gradient.addColorStop(.35, "#60737a"); gradient.addColorStop(1, "#1c252b");
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = i % 2 ? "#c8dce0" : "#e7c99c"; ctx.fillRect(14, 8, 7, 40);
      return face;
    });
    softbox = new THREE.CubeTexture(faces);
    softbox.colorSpace = THREE.SRGBColorSpace; softbox.needsUpdate = true;
  } else {
    const studio = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(renderer);
    environment = pmrem.fromScene(studio, .06);
    scene.environment = environment.texture;
    studio.dispose(); pmrem.dispose();
  }
  scene.environmentIntensity = .65;
  scene.background = new THREE.Color("#101c23");
  scene.fog = new THREE.FogExp2("#17262c", .023);
  const camera = new THREE.PerspectiveCamera(compact ? 61 : 49, innerWidth / innerHeight, .08, 120);
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const geometry = <T extends THREE.BufferGeometry>(g: T) => { geometries.add(g); return g; };
  const material = (color: string, metalness = 0, roughness = .5) => {
    const m = compact
      ? new THREE.MeshPhongMaterial({ color, shininess: (1 - roughness) * 75,
        specular: metalness > .3 ? "#c1b69e" : "#444444",
        envMap: metalness > .3 ? softbox : null, reflectivity: metalness * .45,
        combine: THREE.MixOperation })
      : new THREE.MeshStandardMaterial({ color, metalness, roughness });
    materials.add(m); return m;
  };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = scene) => {
    const object = new THREE.Mesh(g, m); parent.add(object); return object;
  };
  const batches = new Map<string, { parent: THREE.Object3D; meshes: THREE.Mesh[] }>();
  const instances: THREE.InstancedMesh[] = [];
  const repeated = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = scene) => {
    const object = mesh(g, m, parent);
    const id = parent.uuid + g.uuid + m.uuid;
    const batch = batches.get(id) ?? { parent, meshes: [] };
    batch.meshes.push(object); batches.set(id, batch);
    return object;
  };
  const brass = material("#bba476", .75, .27);
  const graphite = material("#252d31", .65, .3);
  const stone = material("#35454a", .15, .78);
  const red = material("#995247", .15, .4);
  scene.add(new THREE.HemisphereLight("#b1d7e5", "#302115", 2.3));
  const key = new THREE.DirectionalLight("#ffe0a4", 4.8); key.position.set(-4, 8, 3); scene.add(key);
  const rim = new THREE.DirectionalLight("#81c6df", 2.5); rim.position.set(5, 4, -12); scene.add(rim);
  const followingLight = new THREE.PointLight("#ffca83", 22, 16, 2); scene.add(followingLight);

  // Long gallery: repeating portals, floor seams, and warm recessed light.
  const floor = mesh(geometry(new THREE.PlaneGeometry(36, 120)), stone);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -2.1, -35);
  // Fine mineral texture breaks up otherwise perfectly flat CG surfaces.
  const grainCanvas = document.createElement("canvas"); grainCanvas.width = grainCanvas.height = 128;
  const grainContext = grainCanvas.getContext("2d")!;
  const grainData = grainContext.createImageData(128, 128);
  for (let i = 0; i < grainData.data.length; i += 4) {
    const value = 100 + ((i * 17 + (i % 37) * 29) % 70);
    grainData.data[i] = grainData.data[i + 1] = grainData.data[i + 2] = value;
    grainData.data[i + 3] = 255;
  }
  grainContext.putImageData(grainData, 0, 0);
  const grain = new THREE.CanvasTexture(grainCanvas); textures.add(grain);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(20, 40);
  stone.bumpMap = grain; stone.bumpScale = .035;
  if (stone instanceof THREE.MeshStandardMaterial) stone.roughnessMap = grain;
  renderer.shadowMap.enabled = !compact; renderer.shadowMap.type = THREE.PCFShadowMap;
  key.castShadow = !compact; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -10; key.shadow.camera.right = 10;
  key.shadow.camera.top = 10; key.shadow.camera.bottom = -10;
  key.shadow.camera.far = 100; key.shadow.bias = -.0008;
  scene.add(key.target); floor.receiveShadow = true;
  const glow = new THREE.MeshBasicMaterial({ color: "#e7c899" }); materials.add(glow);
  const bar = geometry(new THREE.BoxGeometry(.045, .025, 100));
  for (const x of [-3.6, 3.6]) { const strip = repeated(bar, glow); strip.position.set(x, -2.08, -35); }
  const pillarG = geometry(new THREE.BoxGeometry(.42, 8, .5));
  const lintelG = geometry(new THREE.BoxGeometry(11, .42, .5));
  const seamG = geometry(new THREE.BoxGeometry(14, .008, .025));
  for (let i = 0; i < 13; i++) {
    const z = 5 - i * 6;
    for (const x of [-5.3, 5.3]) { const p = repeated(pillarG, stone); p.position.set(x, 1.9, z); }
    const l = repeated(lintelG, stone); l.position.set(0, 5.7, z);
    const seam = repeated(seamG, graphite); seam.position.set(0, -2.09, z);
  }
  const dustG = geometry(new THREE.BufferGeometry());
  const dustPositions = new Float32Array((compact ? 100 : 240) * 3);
  let seed = 31;
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < dustPositions.length; i += 3) {
    dustPositions[i] = (random() - .5) * 16; dustPositions[i + 1] = random() * 8 - 2; dustPositions[i + 2] = -random() * 65;
  }
  dustG.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustM = new THREE.PointsMaterial({ color: "#f3d5a1", size: .025, transparent: true, opacity: .65, depthWrite: false });
  materials.add(dustM);
  const dust = new THREE.Points(dustG, dustM); scene.add(dust);

  // Layered architecture fills the edges while preserving the flight corridor.
  const wallG = geometry(new THREE.BoxGeometry(.16, 6.6, 4.5));
  const panelM = material("#172c32", .4, .5);
  const ribG = geometry(new THREE.BoxGeometry(.12, 5.6, .12));
  const pedestalG = geometry(new THREE.CylinderGeometry(.65, .8, .5, 16));
  const sculptureG = geometry(new THREE.TorusKnotGeometry(.42, .075, compact ? 40 : 64, 6));
  const sculptures: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const depth = 1 - i * 6;
    for (const side of [-1, 1]) {
      const wall = repeated(wallG, panelM); wall.position.set(side * 5.55, 1.2, depth - 2.5);
      const rib = repeated(ribG, brass); rib.position.set(side * 5.38, .8, depth - 2.5);
      const base = repeated(pedestalG, graphite); base.position.set(side * 4, -1.85, depth - 2);
      const sculpture = mesh(sculptureG, brass); sculpture.position.set(side * 4, -.9, depth - 2);
      sculptures.push(sculpture);
    }
  }
  // Soft light pools use one shared texture, avoiding expensive post-processing.
  const lightCanvas = document.createElement("canvas"); lightCanvas.width = lightCanvas.height = 64;
  const lightContext = lightCanvas.getContext("2d")!;
  const gradient = lightContext.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,211,142,.45)"); gradient.addColorStop(.3, "rgba(255,187,100,.16)"); gradient.addColorStop(1, "rgba(255,187,100,0)");
  lightContext.fillStyle = gradient; lightContext.fillRect(0, 0, 64, 64);
  const lightTexture = new THREE.CanvasTexture(lightCanvas); textures.add(lightTexture);
  const poolM = new THREE.MeshBasicMaterial({ map: lightTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  materials.add(poolM);
  const poolG = geometry(new THREE.PlaneGeometry(5, 7));
  for (let i = 0; i < 10; i++) {
    const pool = repeated(poolG, poolM); pool.rotation.x = -Math.PI / 2; pool.position.set(i % 2 ? 3 : -3, -2.075, -i * 6);
  }
  // Mechanical apertures: rotating trim and blades stay outside the safe center.
  const gates: THREE.Group[] = [];
  const ringG = geometry(new THREE.TorusGeometry(2.35, .065, 8, 64));
  const bladeG = geometry(new THREE.BoxGeometry(.45, .9, .12));
  for (const depth of [-22, -39]) {
    const gate = new THREE.Group(); gate.position.set(0, .35, depth); scene.add(gate);
    mesh(ringG, brass, gate);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const blade = repeated(bladeG, graphite, gate);
      blade.position.set(Math.cos(angle) * 2.12, Math.sin(angle) * 2.12, 0); blade.rotation.z = angle - Math.PI / 2;
    }
    gates.push(gate);
  }
  // A subtle wake and short impact sparks make speed and collisions readable.
  const wakeG = geometry(new THREE.BufferGeometry());
  const wakePositions = new Float32Array(24 * 3);
  wakeG.setAttribute("position", new THREE.BufferAttribute(wakePositions, 3));
  const wakeM = new THREE.LineBasicMaterial({ color: "#f5cd8c", transparent: true, opacity: .38, blending: THREE.AdditiveBlending, depthWrite: false });
  materials.add(wakeM); const wake = new THREE.Line(wakeG, wakeM); scene.add(wake);
  const sparkG = geometry(new THREE.BufferGeometry());
  const sparkPositions = new Float32Array((compact ? 28 : 56) * 3);
  sparkG.setAttribute("position", new THREE.BufferAttribute(sparkPositions, 3));
  const sparkM = new THREE.PointsMaterial({ color: "#ffe4ac", size: .065, map: lightTexture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  materials.add(sparkM); const sparks = new THREE.Points(sparkG, sparkM); scene.add(sparks);

  // Arrow points down -Z: machined head, carbon shaft, brass collars and three vanes.
  const arrow = new THREE.Group(); scene.add(arrow);
  const shaft = mesh(geometry(new THREE.CylinderGeometry(.033, .033, 2.7, 12)), graphite, arrow);
  shaft.rotation.x = Math.PI / 2;
  const head = mesh(geometry(new THREE.ConeGeometry(.115, .42, 4)), brass, arrow);
  head.rotation.x = -Math.PI / 2; head.position.z = -1.55;
  const collarG = geometry(new THREE.CylinderGeometry(.044, .044, .045, 12));
  for (const z of [-1.31, .85, 1.25]) { const c = mesh(collarG, brass, arrow); c.rotation.x = Math.PI / 2; c.position.z = z; }
  const vaneShape = new THREE.Shape();
  vaneShape.moveTo(0, 0); vaneShape.lineTo(.3, .16); vaneShape.quadraticCurveTo(.42, .25, .62, .03); vaneShape.lineTo(.65, 0); vaneShape.closePath();
  const vaneG = geometry(new THREE.ShapeGeometry(vaneShape));
  const vaneM = material("#e6c58b", .2, .45); vaneM.side = THREE.DoubleSide;
  for (let i = 0; i < 3; i++) {
    const pivot = new THREE.Group(); pivot.rotation.z = i * Math.PI * 2 / 3; arrow.add(pivot);
    const vane = mesh(vaneG, vaneM, pivot); vane.rotation.y = -Math.PI / 2; vane.position.z = .7;
  }
  // Sculptural bow at the opening, with a drawn string that recoils on release.
  const bow = new THREE.Group(); bow.position.z = .75; scene.add(bow);
  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.8, -.25), new THREE.Vector3(.1, -1, -.65), new THREE.Vector3(0, 0, -.3),
    new THREE.Vector3(.1, 1, -.65), new THREE.Vector3(0, 1.8, -.25),
  ]);
  mesh(geometry(new THREE.TubeGeometry(bowCurve, 40, .055, 8, false)), brass, bow);
  const stringG = geometry(new THREE.BufferGeometry());
  stringG.setAttribute("position", new THREE.Float32BufferAttribute([0, -1.8, -.25, 0, 0, .6, 0, 1.8, -.25], 3));
  const stringM = new THREE.LineBasicMaterial({ color: "#e6d7bb" }); materials.add(stringM); bow.add(new THREE.Line(stringG, stringM));

  // Balloon and its cord. The arrow intersects its center at z=-15.
  const balloon = mesh(geometry(new THREE.SphereGeometry(.68, 24, 20)), red);
  balloon.castShadow = true;
  balloon.scale.y = 1.18; balloon.position.set(0, 0, -15);
  const cordG = geometry(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -.8, -15), new THREE.Vector3(.05, -2.1, -15)]));
  const cord = new THREE.Line(cordG, stringM); scene.add(cord);

  const glassM = material("#b9e3e7", .65, .12);
  glassM.transparent = true; glassM.opacity = .22; glassM.side = THREE.DoubleSide; glassM.depthWrite = false;
  const glass = mesh(geometry(new THREE.PlaneGeometry(3.6, 3.5)), glassM); glass.position.set(0, .1, -30);
  const edges = new THREE.LineSegments(geometry(new THREE.EdgesGeometry(glass.geometry)), stringM);
  edges.position.copy(glass.position); scene.add(edges);
  const frameG = geometry(new THREE.BoxGeometry(.06, 3.6, .08));
  for (const x of [-1.85, 1.85]) { const f = mesh(frameG, brass); f.position.set(x, .1, -30); }
  type Fragment = { object: THREE.Mesh; origin: THREE.Vector3; velocity: THREE.Vector3; spin: THREE.Vector3; event: number };
  const fragments: Fragment[] = [];
  for (let i = 0; i < (compact ? 40 : 70); i++) {
    const isGlass = i % 2 === 0;
    const shape = new THREE.Shape();
    const s = isGlass ? .12 + random() * .32 : .06 + random() * .1;
    shape.moveTo(-s, -s / 2); shape.lineTo(s, 0); shape.lineTo(0, s); shape.closePath();
    const shard = mesh(geometry(new THREE.ShapeGeometry(shape)), isGlass ? glassM : red);
    const a = random() * Math.PI * 2;
    const origin = new THREE.Vector3(Math.cos(a) * (isGlass ? random() * 1.4 : .3), Math.sin(a) * (isGlass ? random() * 1.4 : .3), isGlass ? -30 : -15);
    shard.visible = false;
    fragments.push({ object: shard, origin, velocity: new THREE.Vector3(Math.cos(a) * (1 + random() * 2), Math.sin(a) * 2 + 1, -1 - random() * 4), spin: new THREE.Vector3(random() * 5, random() * 6, random() * 4), event: isGlass ? 4.4 : 3.05 });
  }
  // A physical target with procedural canvas grain, not a downloaded image.
  const targetCanvas = document.createElement("canvas"); targetCanvas.width = targetCanvas.height = 512;
  const ctx = targetCanvas.getContext("2d")!;
  const ringColors = ["#342e27", "#e5d9ba", "#2d3d46", "#b57850", "#e2b76c"];
  for (let i = 0; i < 5; i++) { ctx.fillStyle = ringColors[i]; ctx.beginPath(); ctx.arc(256, 256, 255 - i * 46, 0, Math.PI * 2); ctx.fill(); }
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = random() > .5 ? "#ffffff12" : "#00000025";
    ctx.fillRect(random() * 512, random() * 512, 1, 2 + random() * 7);
  }
  const targetTexture = new THREE.CanvasTexture(targetCanvas); targetTexture.colorSpace = THREE.SRGBColorSpace; textures.add(targetTexture);
  const targetM = material("#ffffff", 0, .9); targetM.map = targetTexture;
  const target = mesh(geometry(new THREE.CylinderGeometry(1.9, 1.9, .3, 64)), graphite);
  target.castShadow = true;
  target.rotation.x = Math.PI / 2; target.position.set(0, 0, -48.1);
  const face = mesh(geometry(new THREE.CircleGeometry(1.88, 64)), targetM); face.position.z = -47.93;
  const rimG = geometry(new THREE.TorusGeometry(1.92, .035, 8, 64));
  const targetRim = mesh(rimG, brass); targetRim.position.z = -47.93;
  const stand = mesh(geometry(new THREE.BoxGeometry(.14, 2, .18)), brass); stand.position.set(0, -1.7, -48.2);
  const halo = mesh(geometry(new THREE.TorusGeometry(2.25, .018, 8, 80)), glow); halo.position.z = -48.4;

  // Retain every architectural object, but submit each repeated set in one call.
  for (const { parent, meshes } of batches.values()) {
    const batch = new THREE.InstancedMesh(meshes[0].geometry, meshes[0].material, meshes.length);
    meshes.forEach((object, i) => { object.updateMatrix(); batch.setMatrixAt(i, object.matrix); parent.remove(object); });
    batch.computeBoundingSphere(); parent.add(batch); instances.push(batch);
  }
  batches.clear();

  // Flight is deliberately retimed around each impact, instead of teleporting.
  const keys = [[0, 0], [1.4, 0], [2.8, -12.2], [3.05, -13.45], [3.4, -15.8], [4.15, -27], [4.4, -28.45], [4.9, -32], [6.25, -46.4]];
  const slopes = keys.map((point, i) => {
    if (i === 0 || i === keys.length - 1) return 0;
    const before = (point[1] - keys[i - 1][1]) / (point[0] - keys[i - 1][0]);
    const after = (keys[i + 1][1] - point[1]) / (keys[i + 1][0] - point[0]);
    return before * after <= 0 ? 0 : 2 * before * after / (before + after);
  });
  const travel = (t: number) => {
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const [a, z] = keys[i - 1], [b, next] = keys[i];
        const u = (t - a) / (b - a), u2 = u * u, u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * z + (u3 - 2 * u2 + u) * (b - a) * slopes[i - 1]
          + (-2 * u3 + 3 * u2) * next + (u3 - u2) * (b - a) * slopes[i];
      }
    }
    return -46.4;
  };
  const smooth = (v: number) => { const p = THREE.MathUtils.clamp(v, 0, 1); return p * p * (3 - 2 * p); };
  const cameraPosition = new THREE.Vector3(), look = new THREE.Vector3();
  const finalCamera = new THREE.Vector3(compact ? .5 : 2.8, .8, compact ? -39.4 : -41);
  const finalLook = new THREE.Vector3(0, 0, -48);
  let measuredFrames = 0, measuredTime = 0, lastPresented = 0;
  let frame = 0, stopped = false, started = 0, lastFrame = 0;
  const resize = () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); };
  const lost = (e: Event) => { e.preventDefault(); complete(); };
  canvas.addEventListener("webglcontextlost", lost);
  window.addEventListener("resize", resize);
  const render = (now: number) => {
    if (stopped) return;
    frame = requestAnimationFrame(render);
    const delta = now - lastFrame;
    if (compact && delta < 1000 / 30) return;
    lastFrame = compact ? now - delta % (1000 / 30) : now;
    // Shader compilation must not consume the first seconds of the film.
    const t = started ? (now - started) / 1000 : 0;
    // Downshift only after sustained slow frames; never pump resolution up/down.
    if (compact && lastPresented && t > .7 && t < 6.5) {
      measuredTime += now - lastPresented; measuredFrames++;
      if (measuredFrames >= 20) {
        if (measuredTime / measuredFrames > 40 && pixelRatio > .8) {
          pixelRatio = Math.max(.8, pixelRatio - .1); renderer.setPixelRatio(pixelRatio);
        }
        measuredFrames = 0; measuredTime = 0;
      }
    }
    lastPresented = now;
    const z = travel(t);
    dust.position.y = Math.sin(t * .25) * .15;
    sculptures.forEach((object, i) => { object.rotation.y = t * .16 + i; object.rotation.x = .3; });
    gates.forEach((gate, i) => { gate.rotation.z = t * (i ? -.24 : .2); });
    wake.visible = t > 1.5 && t < 6.25;
    for (let i = 0; i < 24; i++) {
      wakePositions[i * 3] = Math.sin(t * 9 - i * .15) * .018 * i / 24;
      wakePositions[i * 3 + 1] = Math.cos(t * 8 - i * .2) * .015;
      wakePositions[i * 3 + 2] = z + 1.4 + i * .13;
    }
    wakeG.attributes.position.needsUpdate = true;
    const impact = t >= 6.25 ? 6.25 : t >= 4.4 ? 4.4 : 3.05;
    const age = t - impact;
    sparks.visible = age >= 0 && age < .65;
    if (sparks.visible) {
      const impactZ = impact === 6.25 ? -47.9 : impact === 4.4 ? -30 : -15;
      for (let i = 0; i < sparkPositions.length / 3; i++) {
        const angle = i * 2.39996, speed = 1.5 + i % 5;
        sparkPositions[i * 3] = Math.cos(angle) * age * speed;
        sparkPositions[i * 3 + 1] = Math.sin(angle) * age * speed - age * age;
        sparkPositions[i * 3 + 2] = impactZ + age * (i % 3);
      }
      sparkM.opacity = 1 - age / .65; sparkG.attributes.position.needsUpdate = true;
    }
    arrow.position.z = z;
    arrow.rotation.z = t > 1.4 && t < 6.25 ? (t - 1.4) * .7 : 0;
    arrow.rotation.x = t > 6.25 ? Math.sin((t - 6.25) * 55) * .018 * Math.exp(-(t - 6.25) * 5) : 0;
    const release = smooth((t - 1.35) / .3);
    const positions = stringG.attributes.position as THREE.BufferAttribute;
    positions.setZ(1, .6 - release * .85); positions.needsUpdate = true;
    balloon.visible = t < 3.05; cord.visible = t < 3.05;
    glass.visible = t < 4.4; edges.visible = t < 4.4;
    for (const f of fragments) {
      const age = t - f.event; f.object.visible = age >= 0 && age < 2.7;
      if (!f.object.visible) continue;
      f.object.position.copy(f.origin).addScaledVector(f.velocity, age);
      f.object.position.y -= 1.8 * age * age;
      f.object.rotation.set(f.spin.x * age, f.spin.y * age, f.spin.z * age);
    }
    const chase = smooth((t - 1.1) / 1.2);
    cameraPosition.set(THREE.MathUtils.lerp(compact ? 3.6 : 4.8, compact ? 1.25 : 2.2, chase), THREE.MathUtils.lerp(1.15, .8, chase), z + THREE.MathUtils.lerp(3.6, compact ? 6 : 4.8, chase));
    look.set(0, 0, z - 1);
    if (t > 6.25) {
      const settle = smooth((t - 6.25) / 1.2);
      cameraPosition.lerp(finalCamera, settle);
      look.lerp(finalLook, settle);
    }
    camera.position.copy(cameraPosition); camera.lookAt(look);
    followingLight.position.set(-1.5, 2, z + 1);
    key.position.set(-4, 8, z + 3); key.target.position.set(0, -1, z - 4);
    overlay.style.setProperty("--flight-progress", String(Math.min(t / 8, 1)));
    if (t > 1.4 && !overlay.dataset.flight) overlay.dataset.flight = "true";
    if (t > 7.4 && !overlay.dataset.ending) overlay.dataset.ending = "true";
    renderer.render(scene, camera);
    if (!started) started = performance.now();
    if (!overlay.dataset.ready) overlay.dataset.ready = "true";
    if (t >= 8) { cancelAnimationFrame(frame); complete(); }
  };
  frame = requestAnimationFrame(render);
  return () => {
    stopped = true; cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize); canvas.removeEventListener("webglcontextlost", lost);
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose());
    instances.forEach(batch => batch.dispose());
    environment?.dispose(); softbox?.dispose(); renderer.dispose(); renderer.forceContextLoss();
  };
}
