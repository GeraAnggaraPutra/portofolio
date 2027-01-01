import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { noiseMaps, setFogChunks } from "../three-kit";

/**
 * The shared stage behind the arcade worlds: renderer, quality tiers, sky, light, fog, water and input.
 * A world is a factory that fills the scene and returns `update` and `hud`; everything else lives here.
 */
export type Hud = {
  goal: string; stats: [string, string][]; prompt?: string; alt?: string; aim?: boolean;
  bar?: { label: string; value: number; from?: number; to?: number };
  pointer?: { angle: number; label: string }; toast?: { id: number; text: string }; done?: { title: string; text: string; won: boolean };
};
export type Controls = { x: number; y: number; act: boolean; alt: boolean; actHit: boolean; altHit: boolean };
export type Game = { update(dt: number, c: Controls): void; hud(): Hud; restart(): void };
export type Look = {
  top: string; horizon: string; sun: string; sunI: number; el: number; az: number; fog: string; fogNear: number; fogFar: number;
  skyLight: string; groundLight: string; hemi: number; exposure: number; bloom: number; clouds: number; stars?: boolean; space?: boolean; env?: number;
};
export type Stage = ReturnType<typeof makeStage>;
export type WorldApi = {
  start(): void; setPaused(p: boolean): void; restart(): void; setSound(on: boolean): void; stick(x: number, y: number): void; press(key: "act" | "alt", down: boolean): void; dispose(): void;
};
type Opts = { host: HTMLElement; onHud(h: Hud): void; onProgress(p: number): void };

const CAUSTIC = `float caus(vec2 p, float t) { float s = 0.0; for (int i = 0; i < 3; i++) { float f = float(i); p += vec2(sin(p.y * 1.3 + t * (0.8 + f * 0.2)), cos(p.x * 1.1 - t * (0.7 + f * 0.25))) * 0.9; s += 1.0 / max(0.12, length(vec2(sin(p.x), cos(p.y))) * 3.2); } return pow(clamp(s * 0.34, 0.0, 1.5), 2.6); }`;

function makeStage(host: HTMLElement, look: Look) {
  const mobile = matchMedia("(hover: none), (max-width: 760px)").matches, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  setFogChunks(mobile);
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = look.exposure; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none"; host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, look.space ? 0.6 : 0.1, look.space ? 9000 : 2200);
  if (!look.space) scene.fog = new THREE.Fog(look.fog, look.fogNear, look.fogFar);

  // ---------- light and sky ----------
  const sunDir = new THREE.Vector3(Math.cos(look.el) * Math.sin(look.az), Math.sin(look.el), Math.cos(look.el) * Math.cos(look.az));
  const sun = new THREE.DirectionalLight(look.sun, look.sunI); sun.castShadow = true; sun.shadow.radius = 3; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.camera.near = 1; sun.shadow.camera.far = 400;
  const hemi = new THREE.HemisphereLight(look.skyLight, look.groundLight, look.hemi); scene.add(sun, sun.target, hemi);
  const time = { value: 0 }, top = new THREE.Color(look.top), horizon = new THREE.Color(look.horizon), sunCol = new THREE.Color(look.sun);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTop: { value: top }, uHor: { value: horizon }, uSun: { value: sunCol }, uDir: { value: sunDir }, uT: time, uC: { value: look.clouds } },
    vertexShader: "varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: `varying vec3 vD; uniform vec3 uTop, uHor, uSun, uDir; uniform float uT, uC;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fb(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < ${mobile ? 3 : 5}; i++) { s += n2(p) * a; p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      void main() { vec3 d = normalize(vD); float y = max(d.y, 0.0), s = max(dot(d, uDir), 0.0);
        ${look.space ? `// Deep space: dust lanes of two nebulae over a dense star field.
        vec2 q = d.xz * 2.1 + d.y * vec2(2.3, -1.9); float neb = fb(q + fb(q * 1.7) * 1.3), lane = smoothstep(0.42, 0.9, neb) * smoothstep(1.0, 0.1, abs(d.y + 0.2 * sin(q.x)));
        vec3 col = mix(uHor, uTop, 0.5 + 0.5 * d.y) + mix(vec3(0.16, 0.05, 0.26), vec3(0.03, 0.2, 0.3), n2(q * 0.8)) * lane * 0.75;
        for (int i = 0; i < 3; i++) { vec3 g = d * (90.0 + float(i) * 75.0), c = floor(g); float r = fract(sin(dot(c, vec3(12.9, 78.2, 37.7))) * 43758.5); if (r > 0.984) { float l = length(fract(g) - 0.5); col += mix(vec3(1.0, 0.82, 0.66), vec3(0.7, 0.85, 1.0), fract(r * 91.0)) * smoothstep(0.34, 0.0, l) * (0.35 + 1.4 * fract(r * 57.0)); } }
        col += uSun * (pow(s, 2600.0) * 16.0 + pow(s, 160.0) * 0.5 + pow(s, 14.0) * 0.09);` : `vec3 col = mix(uHor, uTop, pow(y, 0.52));
        float cl = smoothstep(1.0 - uC, 1.28 - uC * 0.55, fb(d.xz / (d.y + 0.16) * 1.15 + uT * 0.008)) * smoothstep(0.015, 0.2, d.y);
        float lit = fb(d.xz / (d.y + 0.16) * 1.15 + uT * 0.008 + uDir.xz * 0.16); vec3 cloud = mix(uHor * 1.08 + uSun * 0.24, mix(uTop, uHor, 0.55) * 0.74, smoothstep(0.35, 0.85, lit));
        col = mix(col, cloud, cl * 0.88); col += uSun * (pow(s, 1100.0) * 7.0 * (1.0 - cl * 0.8) + pow(s, 28.0) * 0.33 + pow(s, 5.0) * 0.1); ${look.stars ? "vec3 g = d * 150.0; float r = h2(floor(g.xz + g.y * 7.0)); if (r > 0.992) col += vec3(0.9) * smoothstep(0.4, 0.0, length(fract(g.xz + g.y * 7.0) - 0.5)) * smoothstep(0.08, 0.5, d.y) * (1.0 - cl);" : ""}`}
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(look.space ? 6000 : 1500, 40, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  // Image-based light comes from the sky itself, so metal and water pick up the right colours.
  const pmrem = new THREE.PMREMGenerator(renderer), bare = new THREE.Scene(); bare.add(new THREE.Mesh(sky.geometry, skyMat));
  const envTarget = pmrem.fromScene(bare, 0.02, 0.1, look.space ? 7000 : 2000); scene.environment = envTarget.texture; scene.environmentIntensity = look.env ?? 0.55;

  // ---------- custom lighting terms ----------
  const fx = { uSunV: { value: new THREE.Vector3() }, uSss: { value: sunCol.clone().multiplyScalar(look.sunI * 0.32) }, uRim: { value: horizon.clone().lerp(sunCol, 0.4).multiplyScalar(0.28) }, uT: time, uSunC: { value: sunCol.clone().multiplyScalar(look.sunI) } };
  const addLight = <M extends THREE.Material>(m: M, key: string, code: string, vertex = "") => {
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, fx); sh.fragmentShader = "uniform vec3 uSunV, uSss, uRim;\n" + sh.fragmentShader.replace("#include <opaque_fragment>", code + "\n#include <opaque_fragment>");
      if (vertex) sh.vertexShader = "uniform float uT;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + vertex);
      if (key.startsWith("leaf")) sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_maps>", "normal = normalize(vNormal);");
    };
    return m;
  };
  /** Foliage: light bleeds through thin leaves (subsurface scattering), and a breeze moves them. */
  const leafy = <M extends THREE.Material>(m: M, sway = 0.05) => addLight(m, "leaf" + sway, "{ vec3 vd = normalize(-vViewPosition); float back = pow(max(dot(vd, uSunV), 0.0), 3.0) + max(dot(-normal, uSunV), 0.0) * 0.4; outgoingLight += diffuseColor.rgb * uSss * back; }",
    `{ float ph = 0.0;\n#ifdef USE_INSTANCING\nph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.27;\n#endif\nfloat hgt = max(position.y, 0.0); transformed.x += sin(uT * 1.1 + ph + position.z * 0.5) * hgt * ${sway.toFixed(3)} * 0.3; transformed.z += cos(uT * 0.9 + ph * 1.3 + position.x * 0.5) * hgt * ${sway.toFixed(3)} * 0.22; transformed.y += sin(uT * 2.3 + position.x * 3.0 + ph) * ${(sway * 0.5).toFixed(3)}; }`);
  /** Skin, paint, feathers: a thin Fresnel rim that separates them from the background. */
  const rimmed = <M extends THREE.Material>(m: M, k = 1) => addLight(m, "rim" + k, `{ float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.5); outgoingLight += uRim * fr * ${k.toFixed(2)}; }`);

  /** Ground with procedural grain. Below `level` it gets wet, tinted by depth, and lit by moving caustics. */
  function groundMaterial(level: number, water: string, strength = 1, seed = 5) {
    const maps = noiseMaps(mobile ? 128 : 256, 14, 0.9, 0.2, seed, 5); for (const t of [maps.normal, maps.rough]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, normalMap: maps.normal, roughnessMap: maps.rough }); m.normalScale.set(0.55, 0.55);
    const u = { uLevel: { value: level }, uTint: { value: new THREE.Color(water) } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, fx, u); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGw;").replace("#include <project_vertex>", "#include <project_vertex>\nvGw = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vGw; uniform float uLevel, uT; uniform vec3 uTint, uSunC;\n${CAUSTIC}\nfloat gh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }\nfloat gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }`)
        .replace("#include <map_fragment>", "#include <map_fragment>\nfloat patchy = gn(vGw.xz * 0.35) * 0.5 + gn(vGw.xz * 1.9) * 0.3 + gn(vGw.xz * 7.0) * 0.2; diffuseColor.rgb *= 0.74 + patchy * 0.52;\nfloat deep = max(uLevel - vGw.y, 0.0), damp = smoothstep(0.35, 0.0, vGw.y - uLevel); diffuseColor.rgb *= 1.0 - damp * 0.3;")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.42, damp * 0.7);")
        .replace("#include <opaque_fragment>", `if (deep > 0.0) { outgoingLight += diffuseColor.rgb * uSunC * caus(vGw.xz * 1.15, uT) * ${(0.42 * strength).toFixed(2)} * exp(-deep * 0.42) * smoothstep(0.0, 0.2, deep); outgoingLight = mix(outgoingLight, uTint, 1.0 - exp(-deep * 0.34)); }\n#include <opaque_fragment>`);
    };
    return m;
  }

  // ---------- water ----------
  type WaterOpts = { x0: number; z0: number; size: number; level: number; shallow: string; deep: string; clarity: number; chop: number; height(x: number, z: number): number; maxDepth: number; foam?: number; /** Open sea: how far the surface runs past the sampled square. */ reach?: number };
  type Water = { group: THREE.Group; plain: THREE.Mesh; refl: Reflector | null; uniforms: Record<string, THREE.IUniform>; ring(x: number, z: number, power?: number): void; opts: WaterOpts };
  const near: { mesh: THREE.InstancedMesh; max: number }[] = [], waters: Water[] = [], hideInMirror: THREE.Object3D[] = [];
  const WATER_V = "uniform mat4 textureMatrix; varying vec4 vUvP; varying vec3 vW; void main() { vUvP = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  const WATER_F = `uniform vec3 color; uniform sampler2D tDiffuse, uDepth; uniform vec4 uBox; uniform float uT, uMax, uClear, uChop, uFoam; uniform vec3 uTop, uHor, uShallow, uDeepC, uSunC, uDir, uFog; uniform vec2 uFogR; uniform vec4 uRing[6]; varying vec4 vUvP; varying vec3 vW;
    float wh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
    // Octaves are turned and warped against each other, so the noise lattice never shows as a grid.
    float waves(vec2 p) { p += vec2(sin(p.y * 0.31 + uT * 0.3), cos(p.x * 0.27 - uT * 0.25)) * 0.9; vec2 a = mat2(0.8, 0.6, -0.6, 0.8) * p, b = mat2(0.35, 0.94, -0.94, 0.35) * p; return wn(a * vec2(0.42, 0.85) + uT * vec2(0.35, 0.22)) * 0.5 + wn(b * vec2(1.0, 1.9) - uT * vec2(0.5, -0.38)) * 0.28 + (0.5 + 0.5 * sin(dot(p, vec2(1.1, 0.7)) + wn(a * 0.9) * 5.0 + uT * 1.3)) * 0.14 + wn(a.yx * 3.7 + uT * vec2(-0.7, 0.9)) * 0.08; }
    void main() {
      float dist = length(cameraPosition - vW), fine = exp(-dist * 0.02); vec2 p = vW.xz; float e = 0.09 + dist * 0.004, h = waves(p);
      vec2 g = vec2(waves(p + vec2(e, 0.0)) - h, waves(p + vec2(0.0, e)) - h) / e * uChop * (0.35 + 0.65 * fine);
      for (int i = 0; i < 6; i++) { vec2 d = p - uRing[i].xy; float r = length(d), a = uRing[i].z; if (a < 4.0) g += d / (r + 0.01) * sin((r - a * 1.7) * 9.0) * exp(-abs(r - a * 1.7) * 2.6) * (1.0 - a / 4.0) * uRing[i].w * 0.5; }
      vec3 N = normalize(vec3(-g.x, 1.0, -g.y)), V = normalize(cameraPosition - vW);
      float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0); vec3 R = reflect(-V, N);
      #ifdef USE_REFL
        vec4 q = vUvP; q.xy += N.xz * 0.055 * q.w; vec3 refl = texture2DProj(tDiffuse, q).rgb * color;
      #else
        vec3 refl = mix(uHor, uTop, pow(max(R.y, 0.0), 0.52));
      #endif
      float dep = texture2D(uDepth, (p - uBox.xy) / uBox.zw).r * uMax, murk = 1.0 - exp(-dep * uClear);
      vec3 body = mix(uShallow, uDeepC, murk) * (0.55 + 0.45 * max(uDir.y, 0.15)); body += uShallow * uSunC * 0.05 * smoothstep(0.45, 0.95, h); // light scattered inside the crests
      float foam = uFoam * smoothstep(0.34, 0.0, dep + wn(p * 1.7 + uT * 0.4) * 0.22 - 0.08 * sin(uT * 1.2 + p.x * 0.4)) * smoothstep(0.3, 0.75, wn(p * 6.0 - uT * 0.3));
      float spec = pow(max(dot(N, normalize(V + uDir)), 0.0), 240.0);
      vec3 col = mix(body, refl, clamp(fres, 0.0, 1.0)) + uSunC * spec * 0.7; col = mix(col, vec3(0.92) * (0.4 + 0.6 * uDir.y), foam);
      float fog = smoothstep(uFogR.x, uFogR.y, dist); gl_FragColor = vec4(mix(col, uFog, fog), clamp(mix(0.12 + 0.82 * murk, 1.0, max(fres, foam)) + spec, 0.0, 1.0));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  function water(o: WaterOpts): Water {
    const n = mobile ? 128 : 256, data = new Uint8Array(n * n * 4);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = o.level - o.height(o.x0 + (i + 0.5) / n * o.size, o.z0 + (j + 0.5) / n * o.size), v = Math.max(0, Math.min(255, d / o.maxDepth * 255)), k = (j * n + i) * 4; data[k] = v; data[k + 3] = 255; }
    const depth = new THREE.DataTexture(data, n, n); depth.minFilter = depth.magFilter = THREE.LinearFilter; depth.needsUpdate = true;
    const uniforms: Record<string, THREE.IUniform> = {
      color: { value: new THREE.Color(0xf4f4f4) }, tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() }, uDepth: { value: depth }, uBox: { value: new THREE.Vector4(o.x0, o.z0, o.size, o.size) }, uT: time, uMax: { value: o.maxDepth }, uClear: { value: o.clarity }, uChop: { value: o.chop }, uFoam: { value: o.foam ?? 0.6 },
      uTop: { value: top }, uHor: { value: horizon }, uShallow: { value: new THREE.Color(o.shallow) }, uDeepC: { value: new THREE.Color(o.deep) }, uSunC: fx.uSunC, uDir: { value: sunDir }, uFog: { value: scene.fog?.color ?? new THREE.Color(look.fog) }, uFogR: { value: new THREE.Vector2(look.fogNear, look.fogFar) }, uRing: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 9, 0)) },
    };
    const group = new THREE.Group(); group.position.set(o.x0 + o.size / 2, o.level, o.z0 + o.size / 2); scene.add(group);
    const plain = new THREE.Mesh(new THREE.PlaneGeometry(o.size * (o.reach ?? 1), o.size * (o.reach ?? 1)), new THREE.ShaderMaterial({ uniforms, vertexShader: WATER_V, fragmentShader: WATER_F, transparent: true, depthWrite: false })); plain.rotation.x = -Math.PI / 2; plain.renderOrder = 2; group.add(plain);
    let k = 0; const w: Water = { group, plain, refl: null, uniforms, opts: o, ring: (x, z, power = 1) => { (uniforms.uRing.value as THREE.Vector4[])[k++ % 6].set(x, z, 0, power); } };
    waters.push(w); return w;
  }
  function mirrors(size: number) {
    for (const w of waters) {
      if (w.refl && w.refl.getRenderTarget().width !== size) { w.group.remove(w.refl); w.refl.dispose(); w.refl = null; }
      if (size && !w.refl) {
        const r = new Reflector(w.plain.geometry, { textureWidth: size, textureHeight: size, clipBias: 0.002, shader: { name: "WorldWater", uniforms: w.uniforms, vertexShader: WATER_V, fragmentShader: "#define USE_REFL\n" + WATER_F } });
        // Reflector clones its uniforms; point the shared ones back at the live objects.
        const m = r.material as THREE.ShaderMaterial; for (const key of Object.keys(w.uniforms)) if (!["tDiffuse", "textureMatrix", "color"].includes(key)) m.uniforms[key] = w.uniforms[key];
        m.transparent = true; m.depthWrite = false; r.rotation.x = -Math.PI / 2; r.renderOrder = 2;
        const draw = r.onBeforeRender; r.onBeforeRender = (...a: Parameters<typeof draw>) => { const seen = hideInMirror.map(h => h.visible); hideInMirror.forEach(h => (h.visible = false)); draw.apply(r, a); hideInMirror.forEach((h, i) => (h.visible = seen[i])); };
        w.group.add(r); w.refl = r;
      }
      w.plain.visible = !w.refl;
    }
  }

  // ---------- quality ----------
  const TIERS = [{ dpr: 1, shadow: 512, box: 22, post: false, ao: false, mirror: 0 }, { dpr: 1.3, shadow: 1024, box: 34, post: false, ao: false, mirror: 0 }, { dpr: 1.5, shadow: 2048, box: 48, post: true, ao: false, mirror: 512 }, { dpr: 2, shadow: 2048, box: 48, post: true, ao: true, mirror: 1024 }];
  let tier = mobile ? 0 : 2, scale = 1, composer: EffectComposer | null = null, gtao: GTAOPass | null = null, bloom: UnrealBloomPass | null = null;
  const focus = new THREE.Vector3();
  const resize = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1, dpr = Math.max(Math.min(devicePixelRatio, TIERS[tier].dpr) * scale, Math.min(devicePixelRatio, 560 / h));
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(dpr); composer.setSize(w, h); }
  };
  function setTier(t: number) {
    tier = Math.max(0, Math.min(mobile ? 1 : 3, t)); const T = TIERS[tier];
    if (T.post && !composer) {
      composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), look.bloom, 0.5, 0.82); composer.addPass(bloom); composer.addPass(new OutputPass());
    }
    if (T.ao && composer && !gtao) { gtao = new GTAOPass(scene, camera, 512, 512); gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 2, thickness: 0.7, scale: 1, samples: 12 }); gtao.blendIntensity = 0.8; composer.insertPass(gtao, 1); }
    if (gtao) gtao.enabled = T.ao;
    if (sun.shadow.mapSize.x !== T.shadow) { sun.shadow.mapSize.set(T.shadow, T.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    Object.assign(sun.shadow.camera, { left: -T.box, right: T.box, top: T.box, bottom: -T.box }); sun.shadow.camera.updateProjectionMatrix();
    mirrors(T.mirror); resize(); settle = 1.2;
  }
  const win: number[] = []; let settle = 2, cool = 0, streak = 0, hold = 0;
  /** Watches real frame times and trades resolution, then whole tiers, for smoothness. */
  function adapt(dt: number) {
    hold -= dt; if (settle > 0) { settle -= dt; win.length = 0; return; }
    win.push(dt * 1000); if (win.length < 50) return;
    const q = [...win].sort((a, b) => a - b), med = q[25], p90 = q[45]; win.length = 0; if (cool-- > 0) return;
    if (med > (mobile ? 36 : 22)) { streak = 0; cool = 2; if (scale > 0.72) { scale -= 0.1; resize(); settle = 0.5; } else if (tier > 0) { hold = 25; scale = 0.9; setTier(tier - 1); } }
    else if (med < (mobile ? 20 : 17.6) && p90 < (mobile ? 26 : 21) && hold <= 0) { if (++streak < 3) return; streak = 0; cool = 3; if (scale < 1) { scale = Math.min(1, scale + 0.1); resize(); } else if (tier < (mobile ? 1 : 3)) setTier(tier + 1); } else streak = 0;
  }
  const right = new THREE.Vector3(), upL = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  function frame() {
    // Shadow camera follows the focus in whole texels, so shadow edges stay still while you move.
    const t = TIERS[tier].box * 2 / TIERS[tier].shadow; right.crossVectors(Y, sunDir).normalize(); upL.crossVectors(sunDir, right);
    const a = focus.dot(right), b = focus.dot(upL); sun.target.position.copy(focus).addScaledVector(right, Math.round(a / t) * t - a).addScaledVector(upL, Math.round(b / t) * t - b); sun.position.copy(sun.target.position).addScaledVector(sunDir, 180);
    for (const n of near) { const b = n.mesh.boundingSphere!; n.mesh.visible = b.center.distanceTo(focus) - b.radius < n.max; }
    sky.position.copy(camera.position); camera.updateMatrixWorld(); fx.uSunV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
    if (TIERS[tier].post && composer) composer.render(); else renderer.render(scene, camera);
  }
  return {
    top, horizon, sunCol, mobile, calm, renderer, scene, camera, sun, hemi, sunDir, time, focus, fx, sky, leafy, rimmed, addLight, groundMaterial, water, hideInMirror, near, setTier, adapt, frame, resize,
    get tier() { return tier; }, settle(s: number) { settle = Math.max(settle, s); },
    tick(dt: number) { time.value += dt; for (const w of waters) for (const r of w.uniforms.uRing.value as THREE.Vector4[]) r.z += dt; },
    dispose() {
      scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) { Object.values(x).forEach(v => { if (v instanceof THREE.Texture) v.dispose(); }); x.dispose(); } });
      for (const w of waters) { w.refl?.dispose(); (w.uniforms.uDepth.value as THREE.Texture).dispose(); }
      envTarget.dispose(); pmrem.dispose(); composer?.passes.forEach(p => p.dispose()); composer?.dispose(); sun.shadow.map?.dispose(); renderer.dispose(); renderer.domElement.remove();
    },
  };
}

/** Synthesised ambience and cues; nothing is allocated until the player starts. */
export function createCues(bed: "air" | "wind" | "space") {
  const ctx = new AudioContext(), out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = bed === "space" ? b * 4 : b * 3 + (Math.random() * 2 - 1) * 0.12; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = bed === "air" ? 900 : bed === "wind" ? 480 : 190; const g = ctx.createGain(); g.gain.value = 0.5; src.connect(f).connect(g).connect(out); src.start();
  const tone = (freq: number, dur: number, vol: number, type: OscillatorType = "sine", at = 0, to = freq) => { const t = ctx.currentTime + at, o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(v).connect(out); o.start(t); o.stop(t + dur + 0.05); };
  const hiss = (dur: number, vol: number, freq: number) => { const t = ctx.currentTime, s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = buf; q.type = "bandpass"; q.frequency.value = freq; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(q).connect(v).connect(out); s.start(t, Math.random()); s.stop(t + dur); };
  return {
    on(v: boolean) { void ctx.resume(); out.gain.setTargetAtTime(v ? 0.5 : 0, ctx.currentTime, 0.1); }, tone, hiss,
    good() { [523, 659, 784].forEach((x, i) => tone(x, 0.4, 0.14, "sine", i * 0.09)); }, splash() { hiss(0.5, 0.9, 900); }, click() { tone(880, 0.07, 0.08); }, bad() { tone(180, 0.35, 0.16, "triangle", 0, 90); },
    laser() { tone(920, 0.13, 0.06, "sawtooth", 0, 210); }, boom() { hiss(0.9, 1.6, 180); tone(90, 0.5, 0.3, "sine", 0, 34); }, dispose() { void ctx.close(); },
  };
}
export type Cues = ReturnType<typeof createCues>;

/** Build a world, run its loop and wire input. `build` may pause to let the progress bar move. */
export async function runWorld(o: Opts, look: Look, bed: Parameters<typeof createCues>[0], build: (s: Stage, sound: () => Cues | null, step: (p: number) => Promise<void>) => Promise<Game>): Promise<WorldApi> {
  const s = makeStage(o.host, look); let cues: Cues | null = null, soundOn = true;
  const wait = async (p: number) => { o.onProgress(p); await new Promise(r => setTimeout(r, 12)); };
  let game: Game;
  try { await wait(0.1); game = await build(s, () => (soundOn ? cues : null), wait); } catch (e) { s.dispose(); throw e; }
  const keys = new Set<string>(), held = { act: false, alt: false }, hits = { act: false, alt: false }, stick = { x: 0, y: 0 };
  const ACT = new Set([" ", "e", "enter"]), ALT = new Set(["f", "q", "shift"]);
  const down = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); if (!started || paused) return; if (e.target instanceof HTMLButtonElement && (k === " " || k === "enter")) (e.target as HTMLButtonElement).blur(); if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault(); if (!keys.has(k)) { if (ACT.has(k)) hits.act = true; if (ALT.has(k)) hits.alt = true; } keys.add(k); };
  const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase()), clear = () => { keys.clear(); held.act = held.alt = false; stick.x = stick.y = 0; };
  addEventListener("keydown", down); addEventListener("keyup", up); addEventListener("blur", clear);
  const ro = new ResizeObserver(() => s.resize()); ro.observe(o.host);
  let started = false, paused = false, raf = 0, last = performance.now(), hudT = 0;
  const any = (...k: string[]) => k.some(x => keys.has(x));
  const controls = (): Controls => {
    const x = Math.max(-1, Math.min(1, stick.x + (any("d", "arrowright") ? 1 : 0) - (any("a", "arrowleft") ? 1 : 0))), y = Math.max(-1, Math.min(1, stick.y + (any("w", "arrowup") ? 1 : 0) - (any("s", "arrowdown") ? 1 : 0)));
    const c = { x, y, act: held.act || [...ACT].some(k => keys.has(k)), alt: held.alt || [...ALT].some(k => keys.has(k)), actHit: hits.act, altHit: hits.alt }; hits.act = hits.alt = false; return c;
  };
  const idle: Controls = { x: 0, y: 0, act: false, alt: false, actHit: false, altHit: false };
  const step = (dt: number) => { s.tick(s.calm ? dt * 0.3 : dt); game.update(dt, started ? controls() : idle); hudT -= dt; if (hudT <= 0) { hudT = 0.09; o.onHud(game.hud()); } };
  await wait(0.9); s.setTier(s.tier); step(0.016); s.renderer.compile(s.scene, s.camera); s.frame();
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop); const real = (now - last) / 1000;
    if (document.hidden || paused) { last = now; return; }
    if (s.mobile && real < 0.0305) return; // an even 30 fps beats an uneven 45 on phones
    last = now; const dt = Math.min(real, 0.1); step(dt); s.frame(); s.adapt(real);
  };
  raf = requestAnimationFrame(loop); o.onProgress(1);
  const api: WorldApi = {
    start() { started = true; clear(); cues = createCues(bed); cues.on(soundOn); },
    setPaused(p) { paused = p; clear(); cues?.on(soundOn && !p); s.settle(1); }, restart() { clear(); game.restart(); o.onHud(game.hud()); },
    setSound(v) { soundOn = v; cues?.on(v && !paused); }, stick(x, y) { stick.x = x; stick.y = y; },
    press(k, v) { if (v && !held[k]) hits[k] = true; held[k] = v; },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("blur", clear); cues?.dispose(); s.dispose(); },
  };
  return api;
}
