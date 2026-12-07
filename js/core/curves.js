// ==========================================
// Кривые: кубическая Безье (smooth) + скругление
// ==========================================
import { sub, len, norm } from './math3d.js';

export function smoothBezier(points, stepsPerSegment = 30, closed = false) {
  const n = points.length;
  if (n < 2) return points.map(p => [p[0], p[1]]);

  const clean = points.filter(p =>
    Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])
  );
  if (clean.length < 2) return clean.length ? [[clean[0][0], clean[0][1]]] : [];
  const N = clean.length;

  const tangents = [];
  for (let i = 0; i < N; i++) {
    let prev, next;
    if (closed) {
      prev = clean[(i - 1 + N) % N];
      next = clean[(i + 1) % N];
    } else {
      prev = clean[Math.max(0, i - 1)];
      next = clean[Math.min(N - 1, i + 1)];
    }
    tangents.push([(next[0] - prev[0]) / 3, (next[1] - prev[1]) / 3]);
  }

  const segments = closed ? N : N - 1;
  const out = [];

  for (let i = 0; i < segments; i++) {
    const i2 = (i + 1) % N;
    const p0 = clean[i];
    const p3 = clean[i2];
    const t0 = tangents[i];
    const t3 = tangents[i2];
    const c1 = [p0[0] + t0[0], p0[1] + t0[1]];
    const c2 = [p3[0] - t3[0], p3[1] - t3[1]];

    for (let j = 0; j < stepsPerSegment; j++) {
      const t = j / stepsPerSegment;
      const mt = 1 - t;
      const mt2 = mt * mt, t2 = t * t;
      const a = mt2 * mt, b = 3 * mt2 * t, c = 3 * mt * t2, d = t2 * t;
      const x = a * p0[0] + b * c1[0] + c * c2[0] + d * p3[0];
      const y = a * p0[1] + b * c1[1] + c * c2[1] + d * p3[1];
      if (Number.isFinite(x) && Number.isFinite(y)) out.push([x, y]);
    }
  }

  if (closed) out.push([clean[0][0], clean[0][1]]);
  else out.push([clean[N - 1][0], clean[N - 1][1]]);

  return out;
}

export function rounded(items, radius) {
  const pts0 = [];
  for (const it of items) {
    if (!pts0.length || len(sub(it.p, pts0[pts0.length - 1].p)) > 1e-6) pts0.push(it);
  }
  if (pts0.length < 3) return { pts: pts0.map(it => it.p), corners: [] };

  const out = [pts0[0].p];
  const corners = [];

  for (let i = 1; i < pts0.length - 1; i++) {
    const P = pts0[i - 1].p, V = pts0[i].p, N = pts0[i + 1].p;
    const kk = pts0[i].k ?? 0;
    const d1 = sub(V, P), d2 = sub(N, V);
    const L1 = len(d1), L2 = len(d2);
    const u1 = norm(d1), u2 = norm(d2);
    const cos = Math.max(-1, Math.min(1, u1[0]*u2[0] + u1[1]*u2[1] + u1[2]*u2[2]));
    const turn = Math.acos(cos);

    if (turn < 1e-3) {
      out.push(V);
      corners.push({ v: V, p: V });
      continue;
    }

    const base = radius * Math.tan(Math.min(turn, Math.PI * 0.95) / 2);
    const t1 = Math.min(Math.max(base, kk * 0.5 * L1), L1 * 0.5);
    const t2 = Math.min(Math.max(base, kk * 0.5 * L2), L2 * 0.5);
    const T1 = [V[0] - u1[0]*t1, V[1] - u1[1]*t1, V[2] - u1[2]*t1];
    const T2 = [V[0] + u2[0]*t2, V[1] + u2[1]*t2, V[2] + u2[2]*t2];
    const STEPS = 2 * (3 + Math.round(kk * 9));

    for (let j = 0; j <= STEPS; j++) {
      const s = j / STEPS, a = (1-s)*(1-s), b = 2*s*(1-s), c = s*s;
      out.push([
        a*T1[0] + b*V[0] + c*T2[0],
        a*T1[1] + b*V[1] + c*T2[1],
        a*T1[2] + b*V[2] + c*T2[2]
      ]);
    }

    corners.push({
      v: V,
      p: [
        0.25*T1[0] + 0.5*V[0] + 0.25*T2[0],
        0.25*T1[1] + 0.5*V[1] + 0.25*T2[1],
        0.25*T1[2] + 0.5*V[2] + 0.25*T2[2]
      ]
    });
  }

  out.push(pts0[pts0.length - 1].p);
  return { pts: out, corners };
}
