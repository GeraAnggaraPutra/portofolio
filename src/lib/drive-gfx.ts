import * as THREE from "three";

/** Graphics presets for /drive, and the screen-space and lighting pieces they switch on. */
export type GfxKey = "auto" | "hemat" | "sedang" | "tinggi" | "ultra";
export const GFX_KEYS: readonly GfxKey[] = ["auto", "hemat", "sedang", "tinggi", "ultra"];
export type Tier = { dpr: number; shadow: number; box: number; cast: boolean; post: boolean; ao: boolean; shafts: boolean; refl: number; samples: number };

/** Sharpness comes first on phones: their screens pack 2-3 device pixels per CSS pixel, so 1x looks smeared. */
export const tiersFor = (touch: boolean): Tier[] => touch ? [
  { dpr: 1.2, shadow: 512, box: 26, cast: false, post: false, ao: false, shafts: false, refl: 0, samples: 0 },
  { dpr: 1.7, shadow: 1024, box: 36, cast: true, post: false, ao: false, shafts: false, refl: 0, samples: 0 },
  { dpr: 2, shadow: 2048, box: 45, cast: true, post: true, ao: false, shafts: true, refl: 256, samples: 2 },
  { dpr: 2.5, shadow: 2048, box: 60, cast: true, post: true, ao: true, shafts: true, refl: 512, samples: 4 },
] : [
  { dpr: 1, shadow: 1024, box: 36, cast: true, post: false, ao: false, shafts: false, refl: 0, samples: 0 },
  { dpr: 1.25, shadow: 1024, box: 40, cast: true, post: false, ao: false, shafts: false, refl: 0, samples: 0 },
  { dpr: 1.5, shadow: 2048, box: 60, cast: true, post: true, ao: false, shafts: true, refl: 256, samples: 2 },
  { dpr: 2, shadow: 4096, box: 75, cast: true, post: true, ao: true, shafts: true, refl: 512, samples: 4 },
];
/** Lighter city (fewer trees, people and cars, smaller textures) or the full one. Fixed while a city is loaded. */
export const isLite = (key: GfxKey, touch: boolean) => (touch ? key !== "ultra" : key === "hemat");

/** Tier to start at, and the range the frame-time governor may move in. A chosen preset stays put. */
export function tierRange(key: GfxKey, touch: boolean, memory: number | undefined, cores: number): { start: number; min: number; max: number } {
  const fixed = ["hemat", "sedang", "tinggi", "ultra"].indexOf(key);
  if (fixed >= 0) return { start: fixed, min: fixed, max: fixed };
  if (!touch) return { start: 2, min: 0, max: 3 };
  return { start: (memory ?? 8) <= 4 || cores <= 4 ? 0 : 1, min: 0, max: 2 };
}

/** ACES with a film-like grade: cooler shadows, warmer highlights, a little more contrast and colour. */
export function setGradeChunk() {
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/, `vec3 CustomToneMapping( vec3 color ) {
    vec3 c = ACESFilmicToneMapping( color );
    float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
    c = mix( vec3( l ), c, 1.14 );
    c *= mix( vec3( 0.95, 1.0, 1.07 ), vec3( 1.035, 1.0, 0.955 ), smoothstep( 0.05, 0.7, l ) );
    c = clamp( c, 0.0, 1.0 );
    return mix( c, c * c * ( 3.0 - 2.0 * c ), 0.2 );
  }`);
}

/** Volumetric light: brightness around the sun is smeared away from it, so buildings and trees cut shafts into it. */
export const SHAFTS = {
  name: "LightShafts",
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2() }, uAmt: { value: 0 }, uTint: { value: new THREE.Color() }, uAspect: { value: 1 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uAmt; uniform vec3 uTint; uniform float uAspect; varying vec2 vUv;
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 stepUv = (uSun - vUv) / 18.0;
      float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sum = 0.0, w = 1.0;
      vec2 p = vUv + stepUv * noise;
      for (int i = 0; i < 18; i++) {
        vec2 off = (p - uSun) * vec2(uAspect, 1.0);
        float lum = dot(min(texture2D(tDiffuse, clamp(p, 0.001, 0.999)).rgb, vec3(3.0)), vec3(0.333));
        sum += smoothstep(0.75, 1.5, lum) * smoothstep(0.55, 0.0, length(off)) * w;
        w *= 0.95; p += stepUv;
      }
      gl_FragColor = vec4(base.rgb + uTint * sum * uAmt / 18.0, base.a);
    }`,
};

/** A soft glowing cone of lit air under a lamp or in front of a headlight; apex at the origin, opening towards -y. */
export function lightCone(radius: number, length: number) {
  const geometry = new THREE.CylinderGeometry(radius * 0.06, radius, length, 14, 1, true).translate(0, -length / 2, 0);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uAmt: { value: 0 }, uTint: { value: new THREE.Color("#ffcf8a") } },
    vertexShader: `varying float vFade; varying vec3 vN; varying vec3 vV;
      void main(){
        vec4 p = vec4(position, 1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vec4 mv = modelViewMatrix * p; vN = normalMatrix * n; vV = -mv.xyz; vFade = uv.y; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uAmt; uniform vec3 uTint; varying float vFade; varying vec3 vN; varying vec3 vV;
      void main(){
        float edge = abs(dot(normalize(vN), normalize(vV)));
        float near = smoothstep(1.0, 5.0, length(vV));
        gl_FragColor = vec4(uTint * uAmt * edge * edge * vFade * vFade * near, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return { geometry, material };
}

type SkyColors = { top: THREE.Color; horizon: THREE.Color; sun: THREE.Color; sunI: number; lamps: number };
/** What paint and glass reflect: the current sky, its sun, a skyline and the dark street. Re-baked only when the light changes. */
export function createSkyReflection(pmrem: THREE.PMREMGenerator) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) }, lamps: { value: 0 } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sun; uniform vec3 dir; uniform float lamps; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float a = atan(d.z, d.x);
        vec3 c = mix(horizon * 1.25, top, pow(max(d.y, 0.0), 0.5));
        c += sun * pow(max(dot(d, dir), 0.0), 60.0) * 5.0;
        float roof = 0.1 + 0.07 * sin(a * 7.0) + 0.05 * sin(a * 17.0 + 1.3);
        vec3 wall = horizon * 0.22 + vec3(1.0, 0.72, 0.4) * lamps * 0.12 * step(0.6, fract(a * 9.0)) * step(0.4, fract(d.y * 22.0));
        c = mix(wall, c, smoothstep(roof - 0.01, roof + 0.02, d.y));
        c = mix(vec3(0.035, 0.036, 0.04) + horizon * 0.05, c, smoothstep(-0.04, 0.02, d.y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), mat), scene = new THREE.Scene(); scene.add(ball);
  let made: THREE.WebGLRenderTarget | null = null, last = [9, 9, 9, 9];
  const users = new Set<THREE.MeshStandardMaterial>();
  return {
    use(m: THREE.MeshStandardMaterial, strength = 1) { m.envMapIntensity = strength; users.add(m); },
    update(e: SkyColors, sunDir: THREE.Vector3) {
      const now = [e.top.r + e.top.b, e.horizon.r + e.horizon.g, e.sunI * 0.3, e.lamps * 0.3];
      if (made && now.every((v, i) => Math.abs(v - last[i]) < 0.07)) return;
      last = now; const u = mat.uniforms;
      u.top.value.copy(e.top); u.horizon.value.copy(e.horizon); u.sun.value.copy(e.sun).multiplyScalar(Math.min(e.sunI, 3)); u.dir.value.copy(sunDir); u.lamps.value = e.lamps;
      const next = pmrem.fromScene(scene, 0.01, 0.1, 50);
      users.forEach(m => { const fresh = !m.envMap; m.envMap = next.texture; if (fresh) m.needsUpdate = true; });
      made?.dispose(); made = next;
    },
    dispose() { made?.dispose(); mat.dispose(); ball.geometry.dispose(); },
  };
}
