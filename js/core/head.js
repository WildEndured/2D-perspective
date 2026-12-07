// ==========================================
// Каркас головы + глаза (⑨–⑪) + радужка
// ==========================================
import { rad, sub, len, mirror } from './math3d.js';
import { smoothBezier, rounded } from './curves.js';

// ---- Глобальное состояние редактора глаза ----
// (импортируется из main.js как объект, но живёт здесь, чтобы head.js мог его использовать)
export const eyeEditor = {
  active: false,
  pointCount: 4,
  points: [
    { x: 0.1, y: 0.2 }, { x: 0.9, y: 0.2 },
    { x: 0.9, y: 0.6 }, { x: 0.1, y: 0.6 },
  ],
  closed: true,
  presets: [],
  applied: null,
};

// Загрузка пресетов и применённой формы
try {
  const saved = JSON.parse(localStorage.getItem('loomis-eye-presets') || '[]');
  if (Array.isArray(saved)) eyeEditor.presets = saved;
  const applied = JSON.parse(localStorage.getItem('loomis-eye-applied') || 'null');
  if (applied && Array.isArray(applied.points) && applied.points.length >= 3) {
    applied.points = applied.points.map(p => ({ x: p.x, y: p.y }));
    eyeEditor.applied = applied;
  }
} catch (e) { console.error('Load presets error:', e); }

export function saveEyePresets() {
  try { localStorage.setItem('loomis-eye-presets', JSON.stringify(eyeEditor.presets)); } catch (e) {}
}
export function saveAppliedEye() {
  try { localStorage.setItem('loomis-eye-applied', JSON.stringify(eyeEditor.applied)); } catch (e) {}
}

export function makeBall({ cut, r0, top = 1, back = 1 }) {
  const width = cut / Math.sqrt(1 - r0 * r0);
  const sy = (y) => (y > 0 ? back : 1);
  const sz = (z) => (z > 0 ? top : 1);
  return {
    width, cut, r0, top, back, sy, sz,
    stretch: (x, y, z) => [x, y * sy(y), z * sz(z)],
    normal: (x, y, z) => {
      const v = [x / (width*width), y / (sy(y)**2), z / (sz(z)**2)];
      const l = Math.hypot(...v) || 1;
      return [v[0]/l, v[1]/l, v[2]/l];
    },
  };
}

export function buildHead(s, lift = 0) {
  const ball = makeBall(s);
  const { width, cut, r0, stretch, normal } = ball;
  const zEye = s.eye * r0;
  const zHair = Math.min(s.forehead * r0, 0.98 * s.top);
  const zNose = -r0;
  const zChin = -r0 - r0 * s.chin_len;
  const xPlane = cut + lift;

  const surf = (p) => {
    const n = normal(...p);
    return [p[0] + n[0]*lift, p[1] + n[1]*lift, p[2] + n[2]*lift];
  };
  const rim = (t, x = xPlane) => {
    const [, y, z] = stretch(0, r0 * Math.cos(t), r0 * Math.sin(t));
    return [x, y, z];
  };

  const lines = [];
  const add = (id, color, pts, closed = false, taperStart = 1, taperEnd = 1) =>
    lines.push({ id, color, closed, pts, taperStart, taperEnd });

  const points = [];
  const addPoint = (name, p, color = '#ffdd00') => points.push({ name, p, color });

  const ring = (z) => {
    const zu = z / ball.sz(z);
    const rho = Math.sqrt(Math.max(0, 1 - zu * zu));
    const half = width * rho;
    const at = (t) => surf(stretch(half * Math.cos(t), rho * Math.sin(t), zu));
    if (half <= cut * (1 + 1e-6)) {
      const pts = [];
      for (let i = 0; i < 128; i++) pts.push(at((i / 128) * Math.PI * 2));
      return [{ pts, closed: true }];
    }
    const t0 = Math.acos(Math.min(1, Math.max(-1, cut / half)));
    const arc = (a, b) => {
      const n = Math.max(8, Math.round((128 * (b - a)) / (Math.PI * 2)));
      const pts = [];
      for (let i = 0; i <= n; i++) pts.push(at(a + ((b - a) * i) / n));
      return { pts, closed: false };
    };
    return [arc(-Math.PI + t0, -t0), arc(t0, Math.PI - t0)];
  };

  // ① Сфера
  const pts1 = [];
  for (let i = 0; i < 128; i++) {
    const t = (i / 128) * Math.PI * 2;
    pts1.push(surf(stretch(0, Math.cos(t), Math.sin(t))));
  }
  add('1', 'red', pts1, true);

  // ② ④ ⑤
  for (const [id, color, z] of [['2','red',zEye], ['4','blue',zHair], ['5','blue',zNose]]) {
    const parts = ring(z);
    for (const part of parts) add(id, color, part.pts, part.closed);
  }

  // ③
  for (const sx of [1, -1]) {
    const x = sx * xPlane;
    const circle = [];
    for (let i = 0; i < 128; i++) circle.push(rim((i / 128) * Math.PI * 2, x));
    add('3', 'red', circle, true);
    add('3', 'red', [rim(Math.PI / 2, x), rim(-Math.PI / 2, x)]);
    add('3', 'red', [rim(Math.PI, x), rim(0, x)]);
  }

  // ⑦ Челюсть
  const A = rim(rad(-90 - s.jaw_start));
  const tilt = rad(s.jaw_tilt);
  const B = [s.jaw_x, A[1] - s.jaw_len * Math.sin(tilt), A[2] - s.jaw_len * Math.cos(tilt)];
  const Cf = [s.chin_w, -s.chin_front, zChin];
  const k = s.chin_round;

  const jaw = rounded([
    { p: A }, { p: B, k: 0 }, { p: Cf, k },
    { p: mirror(Cf), k }, { p: mirror(B), k: 0 }, { p: mirror(A) },
  ], 0.05);
  add('7', 'blue', jaw.pts);

  let closestToCf = jaw.pts[0];
  let minDist = Infinity;
  for (const pt of jaw.pts) {
    const d = len(sub(pt, Cf));
    if (d < minDist) { minDist = d; closestToCf = pt; }
  }
  const CfR = closestToCf;
  const CfL = mirror(CfR);

  const zEyeU = zEye / ball.sz(zEye);
  const eyeEdge = [xPlane, -Math.sqrt(Math.max(0, r0*r0 - zEyeU*zEyeU)), zEye];
  add('8', 'blue', [CfR, eyeEdge]);
  add('8', 'blue', [CfL, mirror(eyeEdge)]);

  // ⑥ Профиль
  const zPer = zEye + -0.5;
  const zPerU = zPer / ball.sz(zPer);
  const yPerU = -Math.sqrt(Math.max(0, 1 - zPerU*zPerU));
  const pPer_1 = surf(stretch(0, yPerU, zPerU));
  const pPer_2 = [0, -1.3 * r0, zNose - 0.05 * r0];
  const pNose = [0, s.nose_front * r0, zNose + s.nose_z * r0];
  const pChin = [0, -s.chin_front, zChin];

  addPoint('Переносица_1', pPer_1, '#ffdd00');
  addPoint('Переносица_2', pPer_2, '#ff8800');
  addPoint('Нос', pNose, '#ff8800');
  addPoint('Подбородок', pChin, '#ff8800');
  addPoint('Макушка', [0, 0, r0 * s.top], '#a78bfa');
  addPoint('Затылок', [0, r0 * s.back, 0], '#a78bfa');
  addPoint('Центр глаз', [0, -r0, zEye], '#22d3ee');
  addPoint('Угол челюсти', A, '#22d3ee');
  addPoint('Скула', B, '#22d3ee');

  const centerProfile = rounded([
    { p: pPer_1, k: 0.8 },
    { p: pPer_2, k: 0 },
    { p: pNose,  k: 0 },
    { p: pChin,  k: 0.4 },
  ], 0.015);
  add('6', 'red', centerProfile.pts);

  // === ГЛАЗА ===
  let eyes = { left: null, right: null };
  let editorPoints = null;
  try {
    const eyeW = s.eye_rect_w * r0;
    const eyeH = s.eye_rect_h * r0;
    const gap = eyeW / 2;
    const zEyeOff = zEye + s.eye_y_off * r0;

    const localTo3D = (u, v, sideSign) => {
      const xLocal = sideSign * (gap + u);
      const zLocal = zEyeOff - eyeH / 2 + v;
      const zu = zLocal / ball.sz(zLocal);
      const rho = Math.sqrt(Math.max(0, 1 - zu * zu));
      const xMax = width * rho;
      if (xMax < 1e-6) return surf(stretch(0, -1, zu));
      const cu = Math.max(-1, Math.min(1, xLocal / xMax));
      const yUnit = -Math.sqrt(Math.max(0, 1 - cu * cu)) * rho;
      return surf(stretch(xLocal, yUnit, zu));
    };

    const buildGrid = (sideSign) => {
      const COLS = 3, ROWS = 2;
      add('10', 'green', [
        localTo3D(0, 0, sideSign), localTo3D(eyeW, 0, sideSign),
        localTo3D(eyeW, eyeH, sideSign), localTo3D(0, eyeH, sideSign),
      ], true);
      for (let i = 1; i < COLS; i++) {
        const u = (i / COLS) * eyeW;
        add('10', 'green', [localTo3D(u, 0, sideSign), localTo3D(u, eyeH, sideSign)]);
      }
      for (let j = 1; j < ROWS; j++) {
        const v = (j / ROWS) * eyeH;
        add('10', 'green', [localTo3D(0, v, sideSign), localTo3D(eyeW, v, sideSign)]);
      }
    };

    const W = eyeW, H = eyeH;

    let pts = null, isClosed = false;
    if (eyeEditor.active) {
      pts = eyeEditor.points;
      isClosed = eyeEditor.closed;
    } else if (eyeEditor.applied) {
      pts = eyeEditor.applied.points;
      isClosed = eyeEditor.applied.closed !== false;
    }

    if (pts && pts.length >= 2) {
      const localPts = pts.map(p => [p.x * W, p.y * H]);
      const curve = smoothBezier(localPts, 30, isClosed);
      if (curve.length >= 2) {
        const ptsLeft = curve.map(([u, v]) => localTo3D(u, v, -1));
        add('11', 'red', ptsLeft, isClosed, 1, 1);
        const ptsRight = curve.map(([u, v]) => localTo3D(u, v, +1));
        add('11', 'red', ptsRight, isClosed, 1, 1);
      }
    } else {
      const lowerPts = smoothBezier([[0, 0], [W, 0]], 40, false);
      const upperPts = smoothBezier([[W, 0], [W, H/2], [W/3, H], [0, H/2]], 30, false);

      const ptsLeftLower = lowerPts.map(([u, v]) => localTo3D(u, v, -1));
      add('11', 'red', ptsLeftLower, false, 0, 1);
      const ptsLeftUpper = upperPts.map(([u, v]) => localTo3D(u, v, -1));
      add('11', 'red', ptsLeftUpper, false, 1, 0);

      const ptsRightLower = lowerPts.map(([u, v]) => localTo3D(u, v, +1)).reverse();
      add('11', 'red', ptsRightLower, false, 1, 0);
      const ptsRightUpper = upperPts.map(([u, v]) => localTo3D(u, v, +1)).reverse();
      add('11', 'red', ptsRightUpper, false, 0, 1);
    }

    buildGrid(+1);
    buildGrid(-1);

    // Контур для маски
    let outlineLeft, outlineRight;
    if (pts && pts.length >= 2) {
      const localPts = pts.map(p => [p.x * W, p.y * H]);
      const curve = smoothBezier(localPts, 30, isClosed);
      if (curve.length >= 2) {
        const closedCurve = isClosed ? curve : [...curve, curve[0]];
        outlineLeft = closedCurve.map(([u, v]) => localTo3D(u, v, -1));
        outlineRight = closedCurve.map(([u, v]) => localTo3D(u, v, +1));
      }
    }
    if (!outlineLeft) {
      const makeOutline = (sideSign) => {
        const lowerPts = smoothBezier([[0, 0], [W, 0]], 40, false);
        const upperPts = smoothBezier([[W, 0], [W, H/2], [W/3, H], [0, H/2]], 30, false);
        const arr = [];
        for (const [u, v] of lowerPts) arr.push(localTo3D(u, v, sideSign));
        const upperRev = upperPts.slice(1).reverse();
        for (const [u, v] of upperRev) arr.push(localTo3D(u, v, sideSign));
        const N = 10;
        for (let i = 1; i <= N; i++) {
          const v = (H/2) * (1 - i/N);
          arr.push(localTo3D(0, v, sideSign));
        }
        return arr;
      };
      outlineLeft = makeOutline(-1);
      outlineRight = makeOutline(+1);
    }

    // Радужка и зрачок
    const irisRX = (W/2) * s.iris_w;
    const irisRY = (H/2) * s.iris_h;
    const pupilRX = irisRX * s.pupil_w;
    const pupilRY = irisRY * s.pupil_h;

    const ellipsePts = (sideSign, rx, ry) => {
      const arr = [];
      const N = 48;
      for (let i = 0; i <= N; i++) {
        const t = (i/N) * Math.PI * 2;
        const u = W/2 + Math.cos(t) * rx;
        const v = H/2 + Math.sin(t) * ry;
        arr.push(localTo3D(u, v, sideSign));
      }
      return arr;
    };

    eyes.left = { iris: ellipsePts(-1, irisRX, irisRY), pupil: ellipsePts(-1, pupilRX, pupilRY), outline: outlineLeft };
    eyes.right = { iris: ellipsePts(+1, irisRX, irisRY), pupil: ellipsePts(+1, pupilRX, pupilRY), outline: outlineRight };

    if (eyeEditor.active) {
      editorPoints = eyeEditor.points.map(p => [
        localTo3D(p.x * W, p.y * H, -1),
        localTo3D(p.x * W, p.y * H, +1),
      ]);
    }
  } catch (err) {
    console.error('Eye build error:', err);
  }

  return { lines, points, sphereSamples: [], eyes, editorPoints };
}
