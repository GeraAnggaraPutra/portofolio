import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Bandung's street fleet for /drive, modelled on photographs: Trans Metro Bandung buses, the Bandros tour
 * trolley, angkot in their route colours, family MPVs and hatchbacks, light trucks and automatic scooters.
 * Each vehicle is a bevelled side silhouette with its livery projected from one painted atlas, so it costs a
 * single draw call. Local frame: +z forward, +y up, +x the kerb side (traffic keeps left).
 */
export type Kind = "hatch" | "mpv" | "angkot" | "truck" | "bike" | "brt" | "bandros";
export const LENGTH: Record<Kind, number> = { bike: 1.9, hatch: 3.8, mpv: 4.4, angkot: 4.0, truck: 5.2, brt: 11.5, bandros: 7.6 };
export const RADIUS: Record<Kind, number> = { bike: 0.7, hatch: 1.6, mpv: 1.7, angkot: 1.6, truck: 2.2, brt: 3.4, bandros: 2.6 };

type P2 = [number, number];
type Pen = {
  g: CanvasRenderingContext2D; glow: boolean;
  /** Fill a polygon / rectangle in metres. */
  poly(c: string, pts: P2[]): void; rect(c: string, x: number, y: number, w: number, h: number): void;
  disc(c: string, x: number, y: number, rx: number, ry?: number): void; line(c: string, w: number, pts: P2[]): void;
  text(s: string, c: string, x: number, y: number, size: number, o?: { align?: CanvasTextAlign; font?: string; max?: number; outline?: string }): void;
};
type Design = {
  width: number; height: number; profile: P2[]; bevel: number; belt: number; taper: number;
  roof: string; wheels: [z: number, r: number][]; rim: string;
  side(p: Pen, kerb: boolean): void; front(p: Pen): void; back(p: Pen): void;
  extras?: [w: number, h: number, d: number, x: number, y: number, z: number, swatch: "dark" | "roof"][];
};

const GLASS = "#131c24", SHEEN = "#3c5363", TYRE = "#151617", LAMP = "#fdf6df", RED = "#d8231c", AMBER = "#f39a1e";
const SANS = "800 1px 'Arial Narrow', Arial, sans-serif", ITALIC = "italic 900 1px Arial, sans-serif";

/** Dark glass with a soft diagonal sky reflection; warm and dim from inside at night. */
function pane(p: Pen, pts: P2[], night = "#3a3019") {
  p.poly(p.glow ? night : GLASS, pts);
  if (p.glow) return;
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0;
  const { g } = p; g.save(); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.clip(); g.globalAlpha = 0.5;
  p.poly(SHEEN, [[x0 + w * 0.15, y0], [x0 + w * 0.4, y0], [x0 + w * 0.62, y1], [x0 + w * 0.37, y1]]); g.restore();
}
const box2 = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const plate = (p: Pen, y: number, s: string) => { p.rect("#f2c218", 0 - 0.24, y - 0.08, 0.48, 0.16); p.text(s, "#151515", 0, y, 0.11); };
const lamps = (p: Pen, c: string, x: number, y: number, rx: number, ry: number) => { for (const s of [-1, 1]) { if (!p.glow) p.disc("#55595c", s * x, y, rx * 1.15, ry * 1.2); p.disc(c, s * x, y, rx, ry); } };

// ---------- Trans Metro Bandung ----------
function bus(): Design {
  return {
    width: 2.5, height: 3.2, bevel: 0.16, belt: 1.5, taper: 0.035, roof: "#2f9fd6", rim: "#b9bec2", wheels: [[3.15, 0.5], [-3.3, 0.5]],
    profile: [[-5.7, 0.38], [5.5, 0.38], [5.74, 0.75], [5.72, 1.3], [5.35, 2.65], [4.95, 3.06], [4.6, 3.16], [-5.3, 3.16], [-5.7, 2.85]],
    extras: [[1.5, 0.22, 2.6, 0, 3.24, -1.4, "roof"], [0.14, 0.62, 0.2, 1.42, 2.3, 5.55, "dark"], [0.14, 0.62, 0.2, -1.42, 2.3, 5.55, "dark"]],
    side(p, kerb) {
      const { g, glow } = p;
      if (glow) p.rect("#000", -6, 0, 12, 3.4);
      else {
        const sky = g.createLinearGradient(0, 3.1, 0, 0.4); sky.addColorStop(0, "#35b0e6"); sky.addColorStop(0.55, "#1c86d6"); sky.addColorStop(1, "#1652b8"); g.fillStyle = sky; g.fillRect(-6, 0, 12, 3.4);
        // Green hills rising to the back, and the orange sun.
        g.fillStyle = "#3f9a35"; g.beginPath(); g.moveTo(-6, 0.3); g.lineTo(1.4, 0.3); g.bezierCurveTo(-0.4, 0.5, -1.2, 1.25, -2.4, 1.2); g.bezierCurveTo(-3.4, 1.15, -4.2, 0.95, -6, 1.5); g.fill();
        g.fillStyle = "#8fce3a"; g.beginPath(); g.moveTo(-6, 0.3); g.lineTo(-0.3, 0.3); g.bezierCurveTo(-2, 0.45, -2.6, 0.85, -3.8, 0.8); g.bezierCurveTo(-4.8, 0.75, -5.2, 0.95, -6, 1.02); g.fill();
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; p.poly("#f28c1a", [[-4.55 + Math.cos(a - 0.16) * 0.3, 1.5 + Math.sin(a - 0.16) * 0.3], [-4.55 + Math.cos(a) * 0.56, 1.5 + Math.sin(a) * 0.56], [-4.55 + Math.cos(a + 0.16) * 0.3, 1.5 + Math.sin(a + 0.16) * 0.3]]); }
        p.disc("#f7a81f", -4.55, 1.5, 0.31); p.disc("#fdd24a", -4.55, 1.5, 0.2);
      }
      // One black window band with slim posts, running into the windscreen.
      if (!glow) p.poly("#0d1216", [[-5.45, 1.6], [4.55, 1.6], [5.45, 1.42], [5.3, 2.62], [4.9, 2.86], [-5.45, 2.86]]);
      for (let z = -5.35; z < 4; z += 1.5) pane(p, box2(z, 1.68, Math.min(z + 1.43, 4.05), 2.78));
      if (!glow) p.poly("#f4f7f8", [[4.02, 0.95], [4.2, 0.95], [3.72, 2.95], [3.5, 2.95]]); // white pillar sweep
      if (kerb) {
        // High-platform doors amidships and the front door.
        for (const [z0, z1, y0] of [[-0.75, 0.75, 0.98], [4.28, 5.18, 0.5]]) {
          if (!glow) p.rect("#0e1317", z0 - 0.05, y0 - 0.05, z1 - z0 + 0.1, 2.84 - y0);
          const m = (z0 + z1) / 2; pane(p, box2(z0, y0, m - 0.03, 2.72)); pane(p, box2(m + 0.03, y0, z1, 2.72));
          if (!glow) { p.line("#c9ced1", 0.03, [[m - 0.09, 1.3], [m - 0.09, 2.1]]); p.line("#c9ced1", 0.03, [[m + 0.09, 1.3], [m + 0.09, 2.1]]); }
        }
      } else pane(p, [[4.3, 1.5], [5.3, 1.46], [5.2, 2.55], [4.9, 2.76], [4.3, 2.76]]);
      if (glow) { p.disc(RED, -5.62, 1.1, 0.05, 0.2); return; }
      const tx = kerb ? 2.0 : 1.5;
      p.text("Trans", "#ffd51f", tx, 1.22, 0.66, { font: ITALIC, outline: "#145a2a" }); p.text("METRO BANDUNG", "#ffffff", tx - 0.03, 0.8, 0.2);
      p.line("#0f3f94", 0.02, [[-5.6, 0.62], [5.6, 0.62]]);
      for (const z of [-5, -2, 1, 2.2, 3.9]) p.line("rgba(10,30,70,.45)", 0.015, [[z, 0.45], [z, 1.55]]);
      for (const z of [-4.6, -1.6, 1.2]) p.rect("rgba(8,24,60,.35)", z - 0.28, 0.66, 0.56, 0.02);
    },
    front(p) {
      if (!p.glow) { p.rect("#1a74cf", -1.4, 0, 2.8, 3.4); p.poly("#1652b8", [[-1.4, 0], [1.4, 0], [1.4, 0.72], [0, 0.6], [-1.4, 0.72]]); p.poly("#0b0f12", [[-1.2, 1.28], [1.2, 1.28], [1.16, 2.95], [-1.16, 2.95]]); }
      else p.rect("#000", -1.4, 0, 2.8, 3.4);
      pane(p, [[-1.1, 1.4], [1.1, 1.4], [1.05, 2.62], [-1.05, 2.62]], "#2a2414");
      p.rect("#050505", -0.85, 2.68, 1.7, 0.24); p.text("CIBIRU - CIBEUREUM", "#ff9d1f", 0, 2.8, 0.17, { max: 1.6 });
      if (!p.glow) { p.line("#0b0f12", 0.03, [[-0.6, 1.36], [0.1, 1.75]]); p.line("#0b0f12", 0.03, [[0.3, 1.36], [0.95, 1.75]]); p.rect("#10151a", -0.62, 0.86, 1.24, 0.13); p.disc("#cfd4d7", 0, 1.1, 0.13, 0.09); p.rect("#0e1317", -0.9, 0.46, 1.8, 0.16); }
      lamps(p, LAMP, 0.9, 0.95, 0.24, 0.13); lamps(p, AMBER, 1.1, 0.72, 0.08, 0.05); if (!p.glow) plate(p, 0.54, "D 7512 AB");
    },
    back(p) {
      if (!p.glow) { p.rect("#1b7fd2", -1.4, 0, 2.8, 3.4); p.poly("#3f9a35", [[-1.4, 0], [1.4, 0], [1.4, 0.9], [0.2, 0.55], [-1.4, 1.0]]); } else p.rect("#000", -1.4, 0, 2.8, 3.4);
      pane(p, box2(-1, 1.95, 1, 2.75)); if (!p.glow) { p.text("Trans", "#ffd51f", 0, 1.6, 0.42, { font: ITALIC, outline: "#145a2a" }); p.text("METRO BANDUNG", "#fff", 0, 1.3, 0.14); for (let i = 0; i < 5; i++) p.rect("#123f80", -0.7, 0.75 + i * 0.08, 1.4, 0.03); plate(p, 0.55, "D 7512 AB"); }
      for (const s of [-1, 1]) { p.rect(RED, s * 1.08 - 0.07, 1.05, 0.14, 0.4); p.rect(AMBER, s * 1.08 - 0.07, 0.88, 0.14, 0.14); }
    },
  };
}

// ---------- Bandros: Bandung Tour on Bus ----------
function bandros(body: string, deep: string): Design {
  const cream = "#f3e7c3";
  return {
    width: 2.2, height: 3.0, bevel: 0.07, belt: 9, taper: 0, roof: "#1b1c1f", rim: body, wheels: [[2.35, 0.42], [-2.3, 0.42]],
    profile: [[-3.72, 0.42], [3.35, 0.42], [3.74, 0.6], [3.74, 1.22], [3.42, 1.3], [3.36, 2.72], [3.5, 2.8], [-3.72, 2.8], [-3.72, 2.5]],
    // The raised clerestory roof that makes it read as an old tram.
    extras: [[1.35, 0.26, 6.3, 0, 2.95, -0.25, "roof"], [1.5, 0.05, 6.6, 0, 3.1, -0.25, "dark"], [0.1, 0.3, 0.16, 1.2, 1.75, 3.45, "dark"], [0.1, 0.3, 0.16, -1.2, 1.75, 3.45, "dark"]],
    side(p, kerb) {
      if (!p.glow) { p.rect(body, -4, 0, 8, 3.2); p.rect(deep, -4, 0.3, 8, 0.28); p.rect("#26282b", -4, 2.72, 8, 0.2); p.line(cream, 0.035, [[-3.7, 1.2], [3.7, 1.2]]); p.line(cream, 0.02, [[-3.7, 0.66], [3.7, 0.66]]); } else p.rect("#000", -4, 0, 8, 3.2);
      // Open windows with arched tops, passengers inside.
      for (let i = 0; i < 6; i++) {
        const z = -3.45 + i * 0.98; if (kerb && i === 5) break;
        p.rect(p.glow ? "#4a3a1c" : "#191512", z, 1.32, 0.86, 0.9); p.disc(p.glow ? "#4a3a1c" : "#191512", z + 0.43, 2.2, 0.43, 0.18);
        if (!p.glow && i % 4 !== 2) { const c = ["#d9534f", "#3d7ab5", "#e9c46a", "#f1f1f1", "#4f9d69"][i % 5]; p.disc("#9a6a48", z + 0.45, 1.86, 0.12, 0.14); p.disc("#17120f", z + 0.45, 1.95, 0.13, 0.09); p.poly(c, [[z + 0.22, 1.32], [z + 0.68, 1.32], [z + 0.6, 1.7], [z + 0.3, 1.7]]); }
        if (!p.glow) p.line(cream, 0.025, [[z, 1.32], [z + 0.86, 1.32]]);
      }
      if (kerb) { p.rect(p.glow ? "#5a4620" : "#14110f", 1.5, 0.55, 0.75, 1.85); if (!p.glow) { p.line(cream, 0.04, [[1.62, 0.9], [1.62, 2.2]]); p.line(cream, 0.04, [[2.13, 0.9], [2.13, 2.2]]); } pane(p, box2(2.45, 1.35, 3.25, 2.28)); } else pane(p, box2(2.45, 1.35, 3.25, 2.28));
      if (!p.glow) { p.rect("#1d3f94", -1.6, 2.44, 3.0, 0.27); p.text("Bandung Tour on Bus", "#fff", -0.1, 2.575, 0.21, { font: "italic 700 1px Georgia, serif" }); p.text("BANDROS", cream, -1.1, 0.93, 0.3, { font: "900 1px Georgia, serif" }); }
    },
    front(p) {
      if (!p.glow) { p.rect(body, -1.3, 0, 2.6, 3.2); p.rect(deep, -1.3, 0.3, 2.6, 0.3); p.rect("#26282b", -1.3, 2.72, 2.6, 0.2); } else p.rect("#000", -1.3, 0, 2.6, 3.2);
      for (const x of [-0.95, -0.3, 0.37]) pane(p, box2(x, 1.38, x + 0.6, 2.26), "#2a2414");
      p.rect(p.glow ? "#14307a" : "#1d3f94", -0.95, 2.36, 1.9, 0.38); p.text("Bandung Tour on Bus", "#ffffff", 0, 2.58, 0.19, { font: "italic 700 1px Georgia, serif", max: 1.75 });
      if (!p.glow) { p.disc(cream, 0, 0.95, 0.27, 0.22); p.disc(deep, 0, 0.95, 0.2, 0.16); p.text("B", cream, 0, 0.95, 0.24, { font: "900 1px Georgia, serif" }); p.rect("#c9ced1", -1.05, 0.46, 2.1, 0.09); }
      for (const s of [-1, 1]) { if (!p.glow) p.disc("#c9ced1", s * 0.72, 0.96, 0.17, 0.17); p.disc(LAMP, s * 0.72, 0.96, 0.13, 0.13); p.disc(AMBER, s * 0.95, 0.74, 0.05, 0.05); }
      if (!p.glow) plate(p, 0.62, "D 7801 BD");
    },
    back(p) {
      if (!p.glow) { p.rect(body, -1.3, 0, 2.6, 3.2); p.rect(deep, -1.3, 0.3, 2.6, 0.3); p.rect("#1d3f94", -0.95, 2.36, 1.9, 0.32); p.text("Bandung Tour on Bus", "#fff", 0, 2.52, 0.18, { font: "italic 700 1px Georgia, serif", max: 1.75 }); plate(p, 0.7, "D 7801 BD"); } else p.rect("#000", -1.3, 0, 2.6, 3.2);
      pane(p, box2(-0.85, 1.4, 0.85, 2.24)); for (const s of [-1, 1]) p.disc(RED, s * 0.92, 0.98, 0.1, 0.1);
    },
  };
}

// ---------- angkot ----------
function angkot(lower: string, upper: string, stripe: string, route: string): Design {
  return {
    width: 1.56, height: 1.95, bevel: 0.08, belt: 1.02, taper: 0.11, roof: upper, rim: "#c2c6c8", wheels: [[1.25, 0.3], [-1.2, 0.3]],
    profile: [[-1.94, 0.34], [1.84, 0.34], [1.98, 0.5], [1.97, 0.82], [1.8, 1.0], [1.12, 1.74], [0.82, 1.88], [-1.7, 1.9], [-1.95, 1.66]],
    extras: [[0.12, 0.16, 0.06, 0.86, 1.16, 1.5, "dark"], [0.12, 0.16, 0.06, -0.86, 1.16, 1.5, "dark"], [1.1, 0.05, 0.1, 0, 1.93, -0.9, "dark"]],
    side(p, kerb) {
      if (!p.glow) { p.rect(upper, -2.1, 0.9, 4.2, 1.1); p.rect(lower, -2.1, 0, 4.2, 0.94); p.rect(stripe, -2.1, 0.88, 4.2, 0.09); p.rect("#17191a", -2.1, 0.3, 4.2, 0.09); } else p.rect("#000", -2.1, 0, 4.2, 2);
      pane(p, [[0.5, 1.06], [1.58, 1.06], [1.06, 1.64], [0.5, 1.7]]);
      pane(p, box2(-1.78, 1.06, -1.12, 1.7)); pane(p, box2(-1.04, 1.06, kerb ? -0.42 : -0.36, 1.7));
      if (kerb) { // the sliding door is always open
        p.rect(p.glow ? "#3a3019" : "#0f0f10", -0.34, 0.46, 0.76, 1.3);
        if (!p.glow) { p.disc("#8d5b3e", 0.05, 1.42, 0.1, 0.12); p.disc("#15110f", 0.05, 1.5, 0.11, 0.07); p.poly("#c8d5dd", [[-0.14, 0.85], [0.24, 0.85], [0.18, 1.3], [-0.08, 1.3]]); p.rect("#6b2f2a", -0.3, 0.74, 0.66, 0.13); }
      } else pane(p, box2(-0.28, 1.06, 0.42, 1.7));
      if (p.glow) return;
      p.line("rgba(0,0,0,.45)", 0.014, [[0.46, 0.42], [0.46, 1.78]]); p.line("rgba(0,0,0,.45)", 0.014, [[1.62, 0.95], [1.5, 0.46]]); p.rect("#17191a", 0.56, 0.84, 0.15, 0.035);
      if (!kerb) { p.text("ANGKUTAN KOTA", "#12212a", -0.75, 0.72, 0.15); p.line("rgba(0,0,0,.4)", 0.012, [[-0.34, 0.42], [-0.34, 1.78]]); } else p.text("D " + route.slice(0, 1) + "9", "#f5f5f5", -1.5, 0.72, 0.16);
    },
    front(p) {
      if (!p.glow) { p.rect(upper, -1, 0.95, 2, 1.1); p.rect(lower, -1, 0, 2, 0.98); p.rect(stripe, -1, 0.9, 2, 0.06); } else p.rect("#000", -1, 0, 2, 2);
      pane(p, [[-0.7, 1.04], [0.7, 1.04], [0.62, 1.7], [-0.62, 1.7]], "#1d1a10");
      if (!p.glow) { p.rect("#f4f4f2", -0.62, 1.55, 1.24, 0.15); p.text(route, "#b3231c", 0, 1.625, 0.12, { max: 1.18 }); p.rect("#15181a", -0.72, 0.68, 1.44, 0.17); p.line("#8b9093", 0.02, [[-0.35, 0.765], [0.35, 0.765]]); p.rect("#26292b", -0.78, 0.36, 1.56, 0.14); plate(p, 0.53, "D 1937 UM"); p.line("#0b0f12", 0.02, [[-0.5, 1.02], [0, 1.25]]); p.line("#0b0f12", 0.02, [[0.1, 1.02], [0.6, 1.25]]); }
      for (const s of [-1, 1]) { p.rect(LAMP, s * 0.55 - 0.13, 0.7, 0.26, 0.13); p.rect(AMBER, s * 0.72 - 0.035, 0.7, 0.07, 0.13); }
    },
    back(p) {
      if (!p.glow) { p.rect(upper, -1, 0.95, 2, 1.1); p.rect(lower, -1, 0, 2, 0.98); p.rect("#26292b", -0.78, 0.36, 1.56, 0.14); plate(p, 0.62, "D 1937 UM"); } else p.rect("#000", -1, 0, 2, 2);
      pane(p, [[-0.6, 1.08], [0.6, 1.08], [0.55, 1.66], [-0.55, 1.66]]); if (!p.glow) p.text(route, "#f4f4f2", 0, 1.18, 0.1, { max: 1.1 });
      for (const s of [-1, 1]) { p.rect(RED, s * 0.66 - 0.06, 0.62, 0.12, 0.26); p.rect(AMBER, s * 0.66 - 0.06, 0.53, 0.12, 0.08); }
    },
  };
}

// ---------- family cars ----------
function carDesign(paint: string, mpv: boolean): Design {
  const L = mpv ? 2.2 : 1.9, H = mpv ? 1.7 : 1.5, w = mpv ? 1.7 : 1.66, hood = mpv ? 1.02 : 0.96, nose = L - 0.02, base = mpv ? 1.12 : 0.92, tip = mpv ? 0.42 : 0.24;
  const shade = "rgba(0,0,0,.5)", tail = mpv ? -L + 0.22 : -L + 0.5;
  const glass: P2[] = [[base - 0.2, hood + 0.05], [tip - 0.02, H - 0.15], [tail + 0.14, H - 0.17], [tail - (mpv ? 0.06 : 0.22), hood + 0.1]];
  return {
    width: w, height: H, bevel: 0.1, belt: hood, taper: 0.17, roof: paint, rim: "#b4b9bc", wheels: [[L - 0.82, 0.32], [-L + 0.78, 0.32]],
    profile: [[-L + 0.06, 0.3], [nose - 0.1, 0.3], [nose, 0.46], [nose - 0.02, 0.72], [nose - 0.22, 0.86], [base, hood], [tip, H - 0.06], [tip - 0.3, H], [tail + 0.15, H - 0.03], [tail - 0.1, hood + 0.18], [-L + 0.02, hood - 0.06], [-L, 0.55]],
    extras: [[0.18, 0.12, 0.1, w / 2 + 0.02, hood + 0.09, base - 0.32, "roof"], [0.18, 0.12, 0.1, -w / 2 - 0.02, hood + 0.09, base - 0.32, "roof"]],
    side(p) {
      if (!p.glow) { p.rect(paint, -3, 0, 6, 2); p.rect("rgba(255,255,255,.13)", -3, hood - 0.16, 6, 0.05); p.rect("rgba(0,0,0,.14)", -3, 0.3, 6, 0.24); p.rect("#1b1d1f", -3, 0.28, 6, 0.1); } else p.rect("#000", -3, 0, 6, 2);
      pane(p, glass, "#15130c"); if (p.glow) return;
      const g0 = glass[3][0], g1 = glass[0][0], mid = (g0 + g1) / 2 + 0.1;
      p.line("#0a0c0e", 0.07, [[mid, hood + 0.04], [mid - 0.05, H - 0.14]]); if (mpv) p.line("#0a0c0e", 0.08, [[g0 + 0.62, hood + 0.06], [g0 + 0.66, H - 0.15]]);
      p.line(shade, 0.012, [[mid, hood], [mid + 0.02, 0.4]]); p.line(shade, 0.012, [[g1 + 0.12, hood], [g1 + 0.02, 0.46]]); p.line(shade, 0.012, [[g0 + 0.5, hood + 0.05], [g0 + 0.72, 0.56]]);
      for (const z of [mid + 0.14, g0 + 0.66]) { p.rect("rgba(0,0,0,.35)", z, hood - 0.12, 0.17, 0.045); p.rect("rgba(255,255,255,.5)", z, hood - 0.1, 0.17, 0.02); }
      p.poly(LAMP, [[nose - 0.02, 0.64], [nose - 0.02, 0.78], [nose - 0.42, 0.84], [nose - 0.3, 0.68]]); p.poly(RED, [[-L, 0.74], [-L + 0.2, 0.78], [-L + 0.16, hood - 0.02], [-L, hood - 0.05]]);
      p.line(shade, 0.01, [[base - 0.02, hood - 0.02], [nose - 0.45, 0.88]]);
    },
    front(p) {
      if (!p.glow) { p.rect(paint, -1.1, 0, 2.2, 2); p.rect("#15181a", -0.5, 0.58, 1, 0.13); p.line("#c9ced1", 0.018, [[-0.48, 0.645], [0.48, 0.645]]); p.poly("#15181a", [[-0.62, 0.34], [0.62, 0.34], [0.5, 0.5], [-0.5, 0.5]]); p.disc("#d5d9db", 0, 0.68, 0.07, 0.05); plate(p, 0.48, "D 1204 ZK"); p.line(shade, 0.01, [[-0.6, 0.86], [0.6, 0.86]]); } else p.rect("#000", -1.1, 0, 2.2, 2);
      pane(p, [[-w / 2 + 0.1, hood + 0.01], [w / 2 - 0.1, hood + 0.01], [w / 2 - 0.2, H - 0.08], [-w / 2 + 0.2, H - 0.08]], "#0e0d09");
      for (const s of [-1, 1]) p.poly(LAMP, [[s * 0.52, 0.62], [s * 0.8, 0.66], [s * 0.82, 0.8], [s * 0.56, 0.72]]); lamps(p, p.glow ? "#665f48" : "#e8e3d0", 0.64, 0.42, 0.06, 0.045);
    },
    back(p) {
      if (!p.glow) { p.rect(paint, -1.1, 0, 2.2, 2); p.rect("#1b1d1f", -0.72, 0.3, 1.44, 0.13); plate(p, 0.72, "D 1204 ZK"); p.line(shade, 0.012, [[-0.66, 0.5], [0.66, 0.5]]); } else p.rect("#000", -1.1, 0, 2.2, 2);
      pane(p, [[-0.66, hood + 0.1], [0.66, hood + 0.1], [0.58, H - 0.13], [-0.58, H - 0.13]], "#15130c");
      for (const s of [-1, 1]) { p.poly(RED, [[s * 0.54, 0.74], [s * 0.82, 0.74], [s * 0.82, hood], [s * 0.6, hood - 0.03]]); p.rect("#f3f3ee", s * 0.68 - 0.06, 0.68, 0.12, 0.05); }
    },
  };
}

// ---------- light truck ----------
function truck(cab: string, bed: string): Design {
  return {
    width: 1.86, height: 2.55, bevel: 0.05, belt: 1.3, taper: 0.03, roof: cab, rim: "#8d9294", wheels: [[1.7, 0.4], [-1.45, 0.4]],
    profile: [[-2.58, 0.52], [2.45, 0.42], [2.58, 0.62], [2.55, 1.1], [2.16, 2.0], [1.98, 2.08], [1.12, 2.08], [1.08, 0.98], [0.94, 0.98], [0.94, 2.5], [-2.58, 2.5]],
    extras: [[0.1, 0.34, 0.14, 1.06, 1.55, 2.3, "dark"], [0.1, 0.34, 0.14, -1.06, 1.55, 2.3, "dark"]],
    side(p) {
      if (p.glow) { p.rect("#000", -3, 0, 6, 3); pane(p, [[1.35, 1.25], [2.28, 1.25], [2.06, 1.88], [1.35, 1.88]], "#15130c"); return; }
      p.rect(cab, 0.95, 0, 2, 2.3); p.rect("#1c1e20", -3, 0.3, 6, 0.6);
      p.rect(bed, -3, 0.9, 3.96, 1.0); for (let z = -2.5; z < 0.95; z += 0.34) p.rect("rgba(0,0,0,.28)", z, 0.92, 0.05, 0.98); p.rect("rgba(255,255,255,.25)", -3, 1.86, 3.96, 0.05);
      p.rect("#3c4a3a", -3, 1.92, 3.96, 0.7); for (let z = -2.4; z < 0.9; z += 0.62) { p.line("rgba(0,0,0,.35)", 0.02, [[z, 1.94], [z + 0.05, 2.5]]); p.line("#c9c2a6", 0.018, [[z + 0.3, 1.94], [z + 0.3, 1.74]]); } // tarpaulin and ropes
      pane(p, [[1.35, 1.25], [2.28, 1.25], [2.06, 1.88], [1.35, 1.88]]); p.line("rgba(0,0,0,.45)", 0.014, [[1.28, 0.6], [1.28, 1.96]]); p.rect("#17191a", 1.38, 1.1, 0.16, 0.04); p.rect("#f3f3ee", 1.2, 0.92, 1.3, 0.035);
    },
    front(p) {
      if (!p.glow) { p.rect(cab, -1.1, 0, 2.2, 2.2); p.rect("#3c4a3a", -1.1, 2.1, 2.2, 0.6); p.rect("#15181a", -0.78, 0.84, 1.56, 0.2); p.rect("#f0f0ec", -0.93, 0.44, 1.86, 0.2); plate(p, 0.54, "D 8823 CV"); } else p.rect("#000", -1.1, 0, 2.2, 3);
      pane(p, [[-0.82, 1.2], [0.82, 1.2], [0.76, 1.92], [-0.76, 1.92]], "#1d1a10"); for (const s of [-1, 1]) { p.rect(LAMP, s * 0.68 - 0.12, 0.74, 0.24, 0.16); p.disc(AMBER, s * 0.86, 0.95, 0.05, 0.05); }
    },
    back(p) {
      if (!p.glow) { p.rect(bed, -1.1, 0, 2.2, 1.95); p.rect("#3c4a3a", -1.1, 1.92, 2.2, 0.8); p.rect("#1c1e20", -1.1, 0.3, 2.2, 0.6); p.rect("rgba(0,0,0,.3)", -0.85, 1.38, 1.7, 0.05); p.text("DOA IBU", "#ffd51f", 0, 1.6, 0.26); plate(p, 0.72, "D 8823 CV"); } else p.rect("#000", -1.1, 0, 2.2, 3);
      for (const s of [-1, 1]) p.rect(RED, s * 0.75 - 0.11, 0.6, 0.22, 0.13);
    },
  };
}

// ---------- building ----------
type Template = { geometry: THREE.BufferGeometry; material: THREE.Material };
/** Atlas, top to bottom: kerb side, far side, then front | back | wheel | swatches. */
function build(d: Design, ppm: number, patch: (m: THREE.Material) => void): Template {
  const zs = d.profile.map(p => p[0]), z0 = Math.min(...zs), z1 = Math.max(...zs), L = z1 - z0, H = d.height + 0.1, W = d.width + 0.1;
  const low = H * 2, cell = Math.min(0.9, H * 0.45), aw = Math.max(L, W * 2 + cell), ah = H * 3, wheelY = low, swatchY = low + cell + 0.05;
  const draw = (glow: boolean) => {
    const P = ppm * (glow ? 0.4 : 1), c = document.createElement("canvas"); c.width = Math.ceil(aw * P); c.height = Math.ceil(ah * P);
    const g = c.getContext("2d")!; g.fillStyle = glow ? "#000" : d.roof; g.fillRect(0, 0, c.width, c.height);
    /** View onto one face: metres in, `sx` mirrors so text always reads correctly. */
    const view = (ox: number, oy: number, w: number, h: number, zero: number, mirror: boolean, fn: (p: Pen) => void) => {
      g.save(); g.beginPath(); g.rect(ox * P, oy * P, w * P, h * P); g.clip();
      const X = (v: number) => (mirror ? ox + zero - v : ox + zero + v) * P, Y = (v: number) => (oy + h - v) * P, s = mirror ? -1 : 1;
      g.setTransform(s * P, 0, 0, -P, (ox + zero) * P, (oy + h) * P); g.lineCap = "round";
      const pen: Pen = {
        g, glow,
        poly: (col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); },
        rect: (col, x, y, ww, hh) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); },
        disc: (col, x, y, rx, ry = rx) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); },
        line: (col, ww, pts) => { g.strokeStyle = col; g.lineWidth = ww; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); },
        text: (str, col, x, y, size, o = {}) => {
          g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.font = (o.font ?? SANS).replace("1px", `${size * P * 1.3}px`); g.textAlign = o.align ?? "center"; g.textBaseline = "middle";
          if (o.outline) { g.strokeStyle = o.outline; g.lineWidth = size * P * 0.16; g.lineJoin = "round"; g.strokeText(str, X(x), Y(y), o.max ? o.max * P : undefined); }
          g.fillStyle = col; g.fillText(str, X(x), Y(y), o.max ? o.max * P : undefined); g.restore();
        },
      };
      fn(pen); g.restore();
    };
    const arches = (p: Pen) => { if (!glow) for (const [z, r] of d.wheels) { p.disc("#08090a", z, r, r * 1.17); } };
    view(0, 0, L, H, z1, true, p => { d.side(p, true); arches(p); });
    view(0, H, L, H, -z0, false, p => { d.side(p, false); arches(p); });
    view(0, low, W, H, W / 2, false, p => d.front(p)); view(W, low, W, H, W / 2, false, p => d.back(p));
    view(W * 2, wheelY, cell, cell, cell / 2, false, p => {
      const r = cell / 2; if (glow) return; p.disc(TYRE, 0, r, r); p.disc("#2a2c2e", 0, r, r * 0.7); p.disc(d.rim, 0, r, r * 0.64); p.disc("#1a1c1e", 0, r, r * 0.52);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, b = 0.2; p.poly(d.rim, [[Math.cos(a - b) * r * 0.2, r + Math.sin(a - b) * r * 0.2], [Math.cos(a - b * 0.8) * r * 0.58, r + Math.sin(a - b * 0.8) * r * 0.58], [Math.cos(a + b * 0.8) * r * 0.58, r + Math.sin(a + b * 0.8) * r * 0.58], [Math.cos(a + b) * r * 0.2, r + Math.sin(a + b) * r * 0.2]]); }
      p.disc("#9ba0a3", 0, r, r * 0.16);
    });
    g.fillStyle = glow ? "#000" : TYRE; g.fillRect(W * 2 * P, swatchY * P, cell * P / 2, cell * P); g.fillStyle = glow ? "#000" : d.roof; g.fillRect((W * 2 + cell / 2) * P, swatchY * P, cell * P, cell * P);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const uvAt = (x: number, y: number): P2 => [x / aw, 1 - y / ah];
  const dark = uvAt(W * 2 + cell * 0.2, swatchY + cell * 0.2), roof = uvAt(W * 2 + cell * 0.75, swatchY + cell * 0.2);
  const flatUv = (g: THREE.BufferGeometry, uv: P2) => { const a = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) a.setXY(i, uv[0], uv[1]); return g; };
  const plain = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; if (n !== g) g.dispose(); return n; };

  const body = plain(new THREE.ExtrudeGeometry(new THREE.Shape(d.profile.map(([z, y]) => new THREE.Vector2(z, y))), { depth: d.width - d.bevel * 2, bevelEnabled: true, bevelSize: d.bevel, bevelOffset: -d.bevel, bevelThickness: d.bevel, bevelSegments: 2, curveSegments: 1 })
    .translate(0, 0, -(d.width - d.bevel * 2) / 2).rotateY(-Math.PI / 2));
  const pos = body.attributes.position, uv = body.attributes.uv as THREE.BufferAttribute;
  // Cabins narrow towards the roof.
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y > d.belt) pos.setX(i, pos.getX(i) * (1 - d.taper * (y - d.belt) / (d.height - d.belt))); }
  body.computeVertexNormals();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1).sub(a); c.fromBufferAttribute(pos, i + 2).sub(a); b.cross(c).normalize();
    for (let j = i; j < i + 3; j++) {
      const x = pos.getX(j), y = Math.max(0.02, Math.min(H - 0.02, pos.getY(j))), z = pos.getZ(j);
      const q = b.x > 0.55 ? uvAt(z1 - z, H - y) : b.x < -0.55 ? uvAt(z - z0, H * 2 - y) : b.z > 0.3 ? uvAt(W / 2 + x, low + H - y) : b.z < -0.3 ? uvAt(W + W / 2 - x, low + H - y) : b.y > 0 ? roof : dark;
      uv.setXY(j, q[0], q[1]);
    }
  }
  const parts: THREE.BufferGeometry[] = [body];
  for (const [w, h, dd, x, y, z, sw] of d.extras ?? []) parts.push(flatUv(plain(new THREE.BoxGeometry(w, h, dd).translate(x, y, z)), sw === "dark" ? dark : roof));
  for (const [z, r] of d.wheels) for (const s of [-1, 1]) {
    const w = plain(new THREE.CylinderGeometry(r, r, 0.22, 16)), wu = w.attributes.uv as THREE.BufferAttribute, wn = w.attributes.normal;
    for (let i = 0; i < wu.count; i++) { const cap = Math.abs(wn.getY(i)) > 0.5, q = cap ? uvAt(W * 2 + wu.getX(i) * cell, wheelY + (1 - wu.getY(i)) * cell) : dark; wu.setXY(i, q[0], q[1]); }
    parts.push(w.rotateZ(-Math.PI / 2).translate(s * (d.width / 2 - 0.085), r, z));
  }
  const geometry = mergeGeometries(parts.map(g => { for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); return g; }))!;
  parts.forEach(g => g.dispose());
  const material = new THREE.MeshStandardMaterial({ map: draw(false), emissiveMap: draw(true), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.36, metalness: 0.18 });
  patch(material);
  return { geometry, material };
}

// ---------- scooters ----------
const tint = (g: THREE.BufferGeometry, c: string) => {
  const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  return g.setAttribute("color", new THREE.BufferAttribute(a, 3));
};
/** A continuous fairing lofted through [z, half-width, bottom, top] stations. */
export function shell(stations: number[][], paint: string) {
  const points: number[] = [], indices: number[] = [];
  for (const [z, w, bottom, top] of stations) {
    const base = points.length / 3;
    for (const [u, v] of [[-.68, 0], [-1, .49], [-.94, .82], [-.65, 1], [.65, 1], [.94, .82], [1, .49], [.68, 0]]) points.push(w * u, bottom + (top - bottom) * v, z);
    if (base) for (let i = 0; i < 8; i++) { const a = base + i, b = base + (i + 1) % 8; indices.push(a - 8, a, b, b, b - 8, a - 8); }
  }
  const last = points.length / 3 - 8;
  for (let i = 1; i < 7; i++) indices.push(0, i, i + 1, last, last + i + 1, last + i);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3)); geo.setIndex(indices); geo.computeVertexNormals();
  return tint(geo, paint);
}
const limb = (r0: number, r1: number, a: number[], b: number[], c: string) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7);
  return tint(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), c);
};
type Look = { paint: string; jacket: string; helmet: string; trousers: string; pillion?: [string, string]; box?: string };
function person(out: THREE.BufferGeometry[], z: number, y: number, jacket: string, helmet: string, trousers: string, hands: number[] | null, feet: number[]) {
  const skin = "#9a6a48";
  out.push(tint(new THREE.CapsuleGeometry(0.17, 0.3, 3, 9).scale(1.12, 1, 0.78).rotateX(0.1).translate(0, y + 0.34, z), jacket), tint(new THREE.SphereGeometry(0.17, 9, 7).scale(1.05, 0.72, 1.05).translate(0, y + 0.02, z), trousers),
    tint(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 7).translate(0, y + 0.66, z + 0.02), skin), tint(new THREE.SphereGeometry(0.155, 12, 9).scale(1, 1.02, 1.1).translate(0, y + 0.82, z + 0.03), helmet),
    tint(new THREE.SphereGeometry(0.158, 10, 6, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.36, Math.PI * 0.28).scale(1, 1.02, 1.13).translate(0, y + 0.82, z + 0.03), "#1a2229"));
  for (const s of [-1, 1]) {
    const knee = [s * 0.15, y + 0.03, z + 0.4], foot = [s * feet[0], feet[1], z + feet[2]];
    out.push(limb(0.085, 0.068, [s * 0.09, y, z], knee, trousers), limb(0.064, 0.048, knee, foot, trousers), tint(new THREE.BoxGeometry(0.085, 0.07, 0.22).translate(foot[0], foot[1] - 0.03, foot[2] + 0.05), "#1b1c1e"));
    const sh = [s * 0.19, y + 0.52, z + 0.02], hand = hands ? [s * hands[0], hands[1], hands[2]] : [s * 0.14, y + 0.3, z + 0.3], el = [s * 0.27, (sh[1] + hand[1]) / 2 - 0.09, (sh[2] + hand[2]) / 2 - 0.04];
    out.push(limb(0.055, 0.048, sh, el, jacket), limb(0.047, 0.04, el, hand, jacket), tint(new THREE.SphereGeometry(0.045, 6, 5).translate(hand[0], hand[1], hand[2]), "#26282b"));
  }
}
function scooter(k: Look): THREE.BufferGeometry {
  const dk = "#17191c", out: THREE.BufferGeometry[] = [];
  out.push(shell([[-.9, .05, .68, .74], [-.72, .15, .6, .82], [-.4, .17, .46, .78], [-.05, .15, .34, .62]], k.paint), shell([[.3, .1, .3, .5], [.42, .2, .34, .98], [.56, .2, .6, 1.02], [.72, .1, .68, .86]], k.paint),
    shell([[-.78, .1, .78, .84], [-.5, .15, .76, .87], [0, .13, .62, .77]], dk), tint(new THREE.BoxGeometry(.3, .07, .5).translate(0, .33, .14), dk), tint(new THREE.BoxGeometry(.24, .16, .44).translate(0, .36, -.5), "#3b3e42"),
    limb(.024, .024, [-.3, 1.07, .4], [.3, 1.07, .4], dk), limb(.03, .03, [0, .3, .68], [0, .72, .52], "#8d9296"), limb(.04, .045, [-.16, .36, -.3], [-.17, .4, -.86], "#5b5f63"),
    tint(new THREE.BoxGeometry(.17, .1, .05).translate(0, .84, .7), "#fff3d6"), tint(new THREE.BoxGeometry(.16, .07, .04).translate(0, .74, -.9), "#e0261c"), tint(new THREE.BoxGeometry(.2, .12, .02).translate(0, .55, -.92), "#f2c218"), shell([[.42, .05, .5, .56], [.68, .07, .58, .63], [.9, .05, .5, .55]], k.paint));
  for (const s of [-1, 1]) out.push(limb(.008, .008, [s * .26, 1.08, .4], [s * .31, 1.24, .38], dk), tint(new THREE.BoxGeometry(.11, .07, .02).translate(s * .32, 1.26, .38), "#7f909c"));
  for (const z of [.68, -.62]) out.push(tint(new THREE.TorusGeometry(.225, .062, 6, 16).rotateY(Math.PI / 2).translate(0, .285, z), TYRE), tint(new THREE.CylinderGeometry(.17, .17, .05, 10).rotateZ(Math.PI / 2).translate(0, .285, z), "#8d9296"));
  person(out, -.22, .86, k.jacket, k.helmet, k.trousers, [.27, 1.06, .36], [.12, .42, .42]);
  if (k.pillion) person(out, -.62, .9, k.pillion[0], k.pillion[1], "#3a4152", null, [.2, .42, .2]);
  else if (k.box) out.push(tint(new THREE.BoxGeometry(.42, .42, .42).translate(0, 1.14, -.82), k.box));
  const parts = out.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!["position", "normal", "color"].includes(a)) n.deleteAttribute(a); return n; });
  const geo = mergeGeometries(parts)!; parts.forEach(g => g.dispose()); out.forEach(g => g.dispose()); return geo;
}

const PAINTS = ["#eef0f0", "#b6bbbf", "#1d1f22", "#5d6469", "#8c1c22", "#eef0f0", "#1f3f6e", "#b6bbbf"];
/** All vehicle templates. Variants share geometry and material between every car that uses them. */
export function createFleet(mobile: boolean, patch: (m: THREE.Material) => void) {
  const px = mobile ? 0.62 : 1, painted: THREE.MeshStandardMaterial[] = [];
  const make = (d: Design, ppm: number) => { const t = build(d, ppm * px, patch); painted.push(t.material as THREE.MeshStandardMaterial); return t; };
  const bikeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 }); patch(bikeMat);
  const looks: Look[] = [
    { paint: "#1c1e22", jacket: "#1f9d45", helmet: "#1f9d45", trousers: "#23262e", pillion: ["#c9473d", "#1f9d45"] }, { paint: "#c9252b", jacket: "#2a2d33", helmet: "#e9e9e6", trousers: "#34415c" },
    { paint: "#e8eaea", jacket: "#1f9d45", helmet: "#1f9d45", trousers: "#2a2d33", box: "#1f9d45" }, { paint: "#2456a6", jacket: "#7a8087", helmet: "#17181b", trousers: "#2b3140", pillion: ["#d8a7b1", "#f0f0ec"] },
    { paint: "#33363b", jacket: "#8c3a2a", helmet: "#2456a6", trousers: "#1f2229" }, { paint: "#d8d3c6", jacket: "#e6e2d8", helmet: "#a3302a", trousers: "#4a4f5a" },
    { paint: "#111316", jacket: "#e98a1d", helmet: "#111316", trousers: "#2a2d33", box: "#e98a1d" }, { paint: "#7d1f2c", jacket: "#30506b", helmet: "#c9a227", trousers: "#20242c" },
  ];
  const fleet: Record<Kind, Template[]> = {
    brt: [make(bus(), 150)],
    bandros: ([["#1f86c9", "#14598c"], ["#c9252b", "#8a161c"], ["#8d6fc4", "#5f4694"], ["#e8c22e", "#b08a12"], ["#2fa79b", "#1c716a"]] as P2s).map(([a, b]) => make(bandros(a, b), 150)),
    angkot: [angkot("#0e7a49", "#f2b21c", "#f5f5f0", "ST. HALL - DAGO"), angkot("#0e7a49", "#eceee9", "#0e7a49", "ABDUL MUIS - DAGO"), angkot("#0f6f45", "#58a9dc", "#f2c21c", "CISITU - TEGALLEGA"), angkot("#14804c", "#14804c", "#ee7b22", "KALAPA - LEDENG"), angkot("#0e7a49", "#b4d46a", "#0e7a49", "CICAHEUM - LEDENG")].map(d => make(d, 190)),
    mpv: PAINTS.slice(0, 6).map(c => make(carDesign(c, true), 170)), hatch: [PAINTS[4], PAINTS[0], PAINTS[6], "#e0a21a", PAINTS[3]].map(c => make(carDesign(c, false), 170)),
    truck: [make(truck("#e2a81c", "#2c6e4f"), 140), make(truck("#e9ebeb", "#2b5fa3"), 140), make(truck("#c23b2b", "#8a5a33"), 140)],
    bike: looks.map(l => ({ geometry: scooter(l), material: bikeMat })),
  };
  return {
    pick: (kind: Kind, r: number) => { const l = fleet[kind], t = l[Math.floor(r * l.length) % l.length]; const m = new THREE.Mesh(t.geometry, t.material); m.castShadow = true; m.receiveShadow = true; return m; },
    /** Lamps and cabin lights, 0 by day. */
    night: (k: number) => painted.forEach(m => { m.emissiveIntensity = k; }),
    templates: fleet,
  };
}
type P2s = [string, string][];

/** A standing person without legs (the engine swings those); `wave` raises one arm in a peace-sign pose. */
export function standing(jacket: string, wave: boolean) {
  const skin = "#9a6a48", out: THREE.BufferGeometry[] = [
    tint(new THREE.CapsuleGeometry(0.18, 0.34, 4, 12).scale(1.15, 1, 0.72).translate(0, 1.16, 0), jacket), tint(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 8).translate(0, 1.5, 0), skin),
    tint(new THREE.SphereGeometry(0.125, 14, 11).scale(0.95, 1.16, 1).translate(0, 1.66, 0.01), skin), tint(new THREE.SphereGeometry(0.135, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.98, 1.12, 1.03).translate(0, 1.68, -0.018), "#17120f"),
    tint(new THREE.TorusGeometry(0.035, 0.008, 5, 10, Math.PI).rotateZ(Math.PI).translate(0, 1.618, 0.13), "#f5efe6"),
  ];
  for (const s of [-1, 1]) {
    out.push(tint(new THREE.SphereGeometry(0.014, 6, 5).translate(s * 0.045, 1.675, 0.13), "#15110f"));
    const up = wave && s > 0, sh = [s * 0.21, 1.38, 0], el = up ? [0.38, 1.28, 0.12] : [s * 0.27, 1.12, -0.02], ha = up ? [0.33, 1.62, 0.2] : [s * 0.26, 0.87, 0.06];
    out.push(limb(0.058, 0.05, sh, el, jacket), limb(0.048, 0.038, el, ha, up ? skin : jacket), tint(new THREE.SphereGeometry(0.046, 7, 6).translate(ha[0], ha[1], ha[2]), skin));
    if (up) for (const k of [-1, 1]) out.push(limb(0.012, 0.01, ha, [ha[0] + k * 0.03, ha[1] + 0.13, ha[2] + 0.01], skin));
  }
  const parts = out.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!["position", "normal", "color"].includes(a)) n.deleteAttribute(a); return n; });
  return mergeGeometries(parts)!;
}
