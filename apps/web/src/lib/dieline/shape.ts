// Shape helpers for professional dieline detail: rounded corners,
// bleed (outward offset) and safe zones (inward offset).
import type { Pt } from "./geometry";

const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const len = (a: Pt) => Math.hypot(a[0], a[1]);
const norm = (a: Pt): Pt => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};

/** Round the corners at the given indexes of a polygon with radius r. */
export function fillet(pts: Pt[], corners: number[], r: number, steps = 6): Pt[] {
  const out: Pt[] = [];
  pts.forEach((p, i) => {
    if (!corners.includes(i)) return out.push(p);
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const u = norm(sub(a, p));
    const v = norm(sub(b, p));
    const ang = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    if (ang < 0.05 || ang > Math.PI - 0.05) return out.push(p);
    // keep the arc inside both edges
    const t = Math.min(r / Math.tan(ang / 2), len(sub(a, p)) * 0.45, len(sub(b, p)) * 0.45);
    const rr = t * Math.tan(ang / 2);
    const bis = norm([u[0] + v[0], u[1] + v[1]]);
    const c: Pt = [p[0] + bis[0] * (rr / Math.sin(ang / 2)), p[1] + bis[1] * (rr / Math.sin(ang / 2))];
    const t1: Pt = [p[0] + u[0] * t, p[1] + u[1] * t];
    const t2: Pt = [p[0] + v[0] * t, p[1] + v[1] * t];
    const a1 = Math.atan2(t1[1] - c[1], t1[0] - c[0]);
    const a2 = Math.atan2(t2[1] - c[1], t2[0] - c[0]);
    let d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    for (let k = 0; k <= steps; k++) {
      const an = a1 + (d * k) / steps;
      out.push([c[0] + rr * Math.cos(an), c[1] + rr * Math.sin(an)]);
    }
  });
  return out;
}

/** Signed area: > 0 means clockwise on screen (y grows downwards). */
export function signedArea(pts: Pt[]) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

/**
 * Grow a closed outline outwards by d (mm) — used for the bleed line.
 * Sharp corners are bevelled so they don't shoot out into long spikes.
 */
export function offsetOutline(loop: Pt[], d: number): Pt[] {
  // Drop repeated points, and the closing point (it can differ by a rounding hair)
  const raw = loop.filter((p, i) => i === 0 || len(sub(p, loop[i - 1])) > 1e-6);
  const pts = raw.length > 2 && len(sub(raw[0], raw[raw.length - 1])) < 1e-6 ? raw.slice(0, -1) : raw;
  const sign = signedArea(pts) > 0 ? 1 : -1;
  const normal = (a: Pt, b: Pt): Pt => {
    const [dx, dy] = norm(sub(b, a));
    return [sign * dy, -sign * dx];
  };
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const p = pts[i];
    const next = pts[(i + 1) % pts.length];
    if (len(sub(p, prev)) < 1e-6 || len(sub(next, p)) < 1e-6) continue;
    const n1 = normal(prev, p);
    const n2 = normal(p, next);
    const m = norm([n1[0] + n2[0], n1[1] + n2[1]]);
    const cos = m[0] * n1[0] + m[1] * n1[1];
    if (cos < 0.35) {
      out.push([p[0] + n1[0] * d, p[1] + n1[1] * d], [p[0] + n2[0] * d, p[1] + n2[1] * d]);
    } else {
      out.push([p[0] + (m[0] * d) / cos, p[1] + (m[1] * d) / cos]);
    }
  }
  out.push(out[0]);
  return removeLoops(out);
}

/** Where segments AB and CD cross (not at their ends), or null. */
function hit(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const r = sub(b, a), s = sub(d, c);
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-12) return null;
  const q = sub(c, a);
  const t = (q[0] * s[1] - q[1] * s[0]) / den;
  const u = (q[0] * r[1] - q[1] * r[0]) / den;
  if (t <= 1e-9 || t >= 1 - 1e-9 || u <= 1e-9 || u >= 1 - 1e-9) return null;
  return [a[0] + r[0] * t, a[1] + r[1] * t];
}

/**
 * An outward offset folds over itself inside narrow notches (between two
 * flaps a few mm apart). Cut each such crossing and keep the bigger outline.
 * `pts` is closed (last point = first).
 */
function removeLoops(pts: Pt[]): Pt[] {
  let p = pts;
  for (let guard = 0; guard < 100; guard++) {
    const n = p.length;
    let found: Pt[] | null = null;
    for (let i = 0; i < n - 1 && !found; i++)
      for (let j = i + 2; j < n - 1; j++) {
        if (i === 0 && j === n - 2) continue; // these two meet at the closing point
        const x = hit(p[i], p[i + 1], p[j], p[j + 1]);
        if (!x) continue;
        const outside = [...p.slice(0, i + 1), x, ...p.slice(j + 1)];
        const loop = [x, ...p.slice(i + 1, j + 1), x];
        found = Math.abs(signedArea(outside)) >= Math.abs(signedArea(loop)) ? outside : loop;
        break;
      }
    if (!found) break;
    p = found;
  }
  return p;
}

/** Axis-aligned rectangle pieces shrunk by d — the "keep text inside" safe area. */
export function safeAreas(pieces: Pt[][], d: number, minSide = 15): Pt[][] {
  const out: Pt[][] = [];
  for (const p of pieces) {
    if (p.length !== 4) continue;
    const xs = p.map((q) => q[0]);
    const ys = p.map((q) => q[1]);
    const aligned = p.every((q, i) => {
      const n = p[(i + 1) % 4];
      return Math.abs(q[0] - n[0]) < 1e-6 || Math.abs(q[1] - n[1]) < 1e-6;
    });
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (!aligned || x1 - x0 < minSide || y1 - y0 < minSide) continue;
    out.push([[x0 + d, y0 + d], [x1 - d, y0 + d], [x1 - d, y1 - d], [x0 + d, y1 - d], [x0 + d, y0 + d]]);
  }
  return out;
}
