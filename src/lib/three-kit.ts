import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Small procedural building blocks shared by every 3D world on the site. */

export function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function colored(g: THREE.BufferGeometry, c: string | THREE.Color) {
  const col = typeof c === "string" ? new THREE.Color(c) : c;
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}

export function merge(parts: THREE.BufferGeometry[]) {
  // Keep only attributes every part has, so mixed sources (ribbons, boxes, extrusions) merge.
  const common = Object.keys(parts[0].attributes).filter(k => parts.every(p => k in p.attributes));
  for (const p of parts) for (const k of Object.keys(p.attributes)) if (!common.includes(k)) p.deleteAttribute(k);
  if (parts.some(p => !p.index)) parts = parts.map(p => { if (!p.index) return p; const n = p.toNonIndexed(); p.dispose(); return n; });
  const g = mergeGeometries(parts, false);
  if (!g) throw new Error("merge failed");
  parts.forEach(p => p.dispose());
  return g;
}

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export const blobTex = () => canvasTex(128, 128, g => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,214,150,1)"); gr.addColorStop(0.5, "rgba(255,190,110,.35)"); gr.addColorStop(1, "rgba(255,180,100,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
}, false);

/** Volumetric-style height fog: a low mist layer, thicker near the ground and broken up by procedural noise. */
export function setFogChunks(cheap: boolean) {
  THREE.ShaderChunk.fog_pars_vertex = "#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogWorld;\n#endif";
  THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
    vFogDepth = - mvPosition.z;
    vec4 fogWp = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      fogWp = instanceMatrix * fogWp;
    #endif
    vFogWorld = (modelMatrix * fogWp).xyz;
  #endif`;
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogWorld;
  #ifdef FOG_EXP2
  uniform float fogDensity;
  #else
  uniform float fogNear; uniform float fogFar;
  #endif
  float fogHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float fogNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fogHash(i), fogHash(i + vec2(1, 0)), f.x), mix(fogHash(i + vec2(0, 1)), fogHash(i + vec2(1, 1)), f.x), f.y); }
  #endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
  float fogFactor = 1.0 - exp(- fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  float fogN = ${cheap ? "fogNoise(vFogWorld.xz * 0.02)" : "fogNoise(vFogWorld.xz * 0.015) * 0.6 + fogNoise(vFogWorld.xz * 0.06) * 0.4"};
  float mist = exp(- max(vFogWorld.y, 0.0) * 0.09) * smoothstep(12.0, 110.0, vFogDepth) * (0.4 + 0.6 * fogN);
  fogFactor = clamp(fogFactor + (1.0 - fogFactor) * mist * 0.28, 0.0, 1.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
  #endif`;
}

/** Tileable fractal value noise (procedural), baked into a normal map and a roughness map. */
export function noiseMaps(size = 256, cells = 16, base = 0.85, spread = 0.25, seed = 1, bump = 6, stones = 0) {
  const rnd = mulberry32(seed);
  const lat = (c: number) => { const v = new Float32Array(c * c); for (let i = 0; i < v.length; i++) v[i] = rnd(); return v; };
  const octaves = [cells, cells * 2, cells * 4, cells * 8].map(c => ({ c, v: lat(c) }));
  const sm = (t: number) => t * t * (3 - 2 * t);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let sum = 0, amp = 1, norm = 0;
    for (const { c, v } of octaves) {
      const fx = (x / size) * c, fy = (y / size) * c, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0);
      const at = (i: number, j: number) => v[((j % c) * c) + (i % c)];
      const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx, b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
      sum += (a + (b - a) * ty) * amp; norm += amp; amp *= 0.5;
    }
    h[y * size + x] = sum / norm;
    if (stones) {
      // Running-bond paving: stones are raised, the joints between them sink.
      const sy = (y / size) * stones, row = Math.floor(sy), sx = (x / size) * stones + (row % 2) * 0.5;
      const ex = Math.min(sx - Math.floor(sx), 1 - (sx - Math.floor(sx))), ey = Math.min(sy - row, 1 - (sy - row));
      h[y * size + x] = h[y * size + x] * 0.35 + Math.min(1, Math.min(ex, ey) * 9) * 0.65;
    }
  }
  const make = (fill: (i: number, x: number, y: number, d: Uint8ClampedArray) => void) => canvasTex(size, size, g => {
    const img = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) fill(y * size + x, x, y, img.data);
    g.putImageData(img, 0, 0);
  });
  const H = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  const normal = make((i, x, y, d) => {
    const dx = (H(x + 1, y) - H(x - 1, y)) * bump, dy = (H(x, y + 1) - H(x, y - 1)) * bump, l = Math.hypot(dx, dy, 1);
    d[i * 4] = (-dx / l * 0.5 + 0.5) * 255; d[i * 4 + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; d[i * 4 + 3] = 255;
  });
  normal.colorSpace = THREE.NoColorSpace;
  const rough = make((i, _x, _y, d) => { const r = (base + (h[i] - 0.5) * spread * 2) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = r; d[i * 4 + 3] = 255; });
  rough.colorSpace = THREE.NoColorSpace;
  return { normal, rough };
}

/**
 * Volumetric fire in a unit box: march from entry to exit through rising turbulent noise. Temperature sets the
 * colour (white-hot core, orange, red tips), density both emits and absorbs, and cool gas turns to smoke.
 * Drive it with `uT` (seconds) and `uLife` (0 to 1).
 */
export function volumetricFire(cheap: boolean) {
  return new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.BackSide,
    blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor,
    uniforms:{uT:{value:0},uLife:{value:1}},
    vertexShader:`varying vec3 local; varying vec3 eye;
      void main(){local=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 local; varying vec3 eye; uniform float uT; uniform float uLife;
      float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){
        vec3 rd=normalize(local-eye), inv=1./rd, a=(-.5-eye)*inv, b=(.5-eye)*inv, lo=min(a,b), hi=max(a,b);
        float t0=max(max(lo.x,lo.y),max(lo.z,0.)), t1=min(hi.x,min(hi.y,hi.z));
        if(t1<=t0) discard;
        float st=(t1-t0)/${cheap ? "9." : "22."}, t=t0+st*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
        vec3 glow=vec3(0.); float seen=1.;
        for(int i=0;i<${cheap ? 9 : 22};i++){
          vec3 p=eye+rd*t; float y=p.y+.5;
          vec3 f=vec3(p.x*4.2,y*3.1-uT*2.6,p.z*4.2);
          float n=n3(f)${cheap ? "" : "*.65+n3(f*2.3+vec3(0.,-uT*1.7,4.))*.35"};
          p.xz+=(n-.5)*y*.42;
          float body=1.-length(p.xz)/mix(.46,.13,y), d=clamp(body*1.35+(n-.62)*2.2-y*.6,0.,1.)*smoothstep(0.,.07,y)*uLife;
          float heat=clamp(d*1.35-y*.3,0.,1.);
          vec3 c=mix(vec3(.55,.035,.004),vec3(1.,.3,.03),smoothstep(.06,.42,heat)); c=mix(c,vec3(1.,.83,.42),smoothstep(.42,.95,heat));
          float smoke=clamp(body*.5+n-.72,0.,1.)*smoothstep(.45,.95,y)*(1.-smoothstep(.93,1.,y))*.5*uLife;
          glow+=seen*(c*d*(.25+heat)*6.5+vec3(.05)*smoke)*st; seen*=exp(-(d*5.+smoke*6.)*st);
          t+=st; if(seen<.03)break;
        }
        gl_FragColor=vec4(glow,1.-seen);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
