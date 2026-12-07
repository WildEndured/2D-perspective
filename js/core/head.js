// ==========================================
// Каркас головы + шестиугольный глаз + радужка
// ==========================================
import { rad, sub, len, mirror } from './math3d.js';
import { smoothBezier, rounded } from './curves.js';

// ---- Состояние редактора глаза ----
export const eyeEditor = {
  active: false,
  points: [
    { x: 0.0,  y: 0.5  }, // 0 — левая
    { x: 0.25, y: 0.0  }, // 1 — нижняя левая
    { x: 0.75, y: 0.0  }, // 2 — нижняя правая
    { x: 1.0,  y: 0.5  }, // 3 — правая
    { x: 0.75, y: 1.0  }, // 4 — верхняя правая
    { x: 0.25, y: 1.0  }, // 5 — верхняя левая
  ],
  round: 0,                  // 0 — ломаные, 1 — гладкая кривая
  edges: [1, 1, 1, 1, 1, 1], // прозрачность сторон 0..5
  presets: [],
  applied: null,
};

// ---- Загрузка из localStorage ----
try {
  const saved = JSON.parse(localStorage.getItem('loomis-eye-presets') || '[]');
  if (Array.isArray(saved)) eyeEditor.presets = saved;
  const applied = JSON.parse(localStorage.getItem('loomis-eye-applied') || 'null');
  if (applied && Array.isArray(applied.points) && applied.points.length === 6) {
    eyeEditor.applied = {
      points: applied.points.map(p => ({ x: p.x, y: p.y })),
      round: typeof applied.round === 'number' ? applied.round : 0,
      edges: Array.isArray(applied.edges) && applied.edges.length === 6
        ? applied.edges.slice(0, 6)
        : [1,1,1,1,1,1],
    };
  }
} catch (e) { console.error('Load presets error:', e); }

export function saveEyePresets() {
  try { localStorage.setItem('loomis-eye-presets', JSON.stringify(eyeEditor.presets)); } catch (e) {}
}
export function saveAppliedEye() {
  try { localStorage.setItem('loomis-eye-applied', JSON.stringify(eyeEditor.applied)); } catch (e) {}
}

// ---- Вспомогательное: переход между двумя массивами точек (одинаковой длины) ----
function lerpPolyline(ptsA, ptsB, t) {
  const n = Math.min(ptsA.length, ptsB.length);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push([
      ptsA[i][0] * (1 - t) + ptsB[i][0] * t,
      ptsA[i][1] * (1 - t) + ptsB[i][1] * t,
    ]);
  }
  return out;
}

// ---- Построить контур шестиугольника с учётом round ----
// Возвращает { segments: [ [pts1..6], [pts2..], ... ], closed: true }
// Каждый сегмент — массив 2D-точек (u,v) в локальных координатах глаза.
function buildHexEye(localPts, round, stepsPerSeg = 24) {
  const N = localPts.length;
  if (N < 2) return [];

  // Для каждого сегмента i → i+1:
  //   прямая = [Pi, Pi+1]
  //   кривая = smoothBezier([Pi, Pi+1]) — но с авто-касательными получится дуга.
  // Нам нужно независимое сглаживание по всей фигуре, чтобы углы были острые.
  // Используем локальный Безье: C1 = Pi + (Pi+1 - PiPrev)/6, C2 = Pi+1 - (PiNext - Pi)/6
  const segments = [];
  for (let i = 0; i < N; i++) {
    const i2 = (i + 1) % N;
    const P = localPts[i];
    const Q = localPts[i2];
    const prev = localPts[(i - 1 + N) % N];
    const next = localPts[(i2 + 1) % N];

    // Прямая
    const line = [P, Q];

    // Кривая (кубическая Безье) — касательные направлены внутрь
    const t0 = [(Q[0] - prev[0]) / 6, (Q[1] - prev[1]) / 6];
    const t1 = [(next[0] - P[0]) / 6, (next[1] - P[1]) / 6];
    const C1 = [P[0] + t0[0], P[1] + t0[1]];
    const C2 = [Q[0] - t1[0], Q[1] - t1[1]];

    const curve = [];
    for (let j = 0; j <= stepsPerSeg; j++) {
      const t = j / stepsPerSeg;
      const mt = 1 - t;
      const mt2 = mt * mt, t2 = t * t;
      const a = mt2 * mt, b = 3 * mt2 * t, c = 3 * mt * t2, d = t2 * t;
      curve.push([
        a * P[0] + b * C1[0] + c * C2[0] + d * Q[0],
        a * P[1] + b * C1[1] + c * C2[1] + d * Q[1],
      ]);
    }

    // Смешиваем прямую и кривую по round
    // Для смешивания нужно одинаковое число точек.
    // Прямую тоже разобьём на stepsPerSeg+1 точку.
    const lineSub = [];
    for (let j = 0; j <= stepsPerSeg; j++) {
      const t = j / stepsPerSeg;
      lineSub.push([P[0] * (1 - t) + Q[0] * t, P[1] * (1 - t) + Q[1] * t]);
    }

    segments.push(lerpPolyline(lineSub, curve, round));
  }
  return segments;
}

export function makeBall({ cut, r0, top = 1, back = 1 }) {
  const width = cut / Math.sqrt(1 - r0 * r0);
  const sy = (y) => (y > 0 ? back : 1);
  const sz = (z) => (z > 0 ? top : 1);
  return {
    width, cut, r0, top, back, sy, sz,
    stretch: (x, y, z) => [x, y * sy(y), z * sz(z)],
    normal: (x, y, z) => {
      const v = [x / (width * width), y / (sy(y) ** 2), z / (sz(z) ** 2)];
      const l = Math.hypot(...v) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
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
    return [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift];
  };
  const rim = (t, x = xPlane) => {
    const [, y, z] = stretch(0, r0 * Math.cos(t), r0 * Math.sin(t));
    return [x, y, z];
  };

  const lines = [];
  const add = (id, color, pts, closed = false, taperStart = 1, taperEnd = 1, opacity = 1) =>
    lines.push({ id, color, closed, pts, taperStart, taperEnd, opacity });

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

  // ①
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
  const eyeEdge = [xPlane, -Math.sqrt(Math.max(0, r0 * r0 - zEyeU * zEyeU)), zEye];
  add('8', 'blue', [CfR, eyeEdge]);
  add('8', 'blue', [CfL, mirror(eyeEdge)]);

  // ⑥
  const zPer = zEye + -0.5;
  const zPerU = zPer / ball.sz(zPer);
  const yPerU = -Math.sqrt(Math.max(0, 1 - zPerU * zPerU));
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

    // Выбор формы: редактор / применённая / стандарт
    let pts = null, round = 0, edges = [1,1,1,1,1,1];
    if (eyeEditor.active) {
      pts = eyeEditor.points;
      round = eyeEditor.round;
      edges = eyeEditor.edges;
    } else if (eyeEditor.applied) {
      pts = eyeEditor.applied.points;
      round = eyeEditor.applied.round;
      edges = eyeEditor.applied.edges;
    }

    if (pts && pts.length === 6) {
      const localPts = pts.map(p => [p.x * W, p.y * H]);
      const segments = buildHexEye(localPts, round, 24);

      // Строим 6 отдельных сегментов для левого и правого глаза
      // Сегмент i → i+1
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const opacity = edges[i] ?? 1;
        if (opacity <= 0.001) continue;

        // Левая сторона
        const ptsLeft = seg.map(([u, v]) => localTo3D(u, v, -1));
        add('11', 'red', ptsLeft, false, 1, 1, opacity);

        // Правая сторона (зеркальная, но та же кривая — просто sideSign = +1)
        const ptsRight = seg.map(([u, v]) => localTo3D(u, v, +1));
        add('11', 'red', ptsRight, false, 1, 1, opacity);
      }

      // Сохраняем точки для маркеров редактора
      if (eyeEditor.active) {
        editorPoints = pts.map(p => [
          localTo3D(p.x * W, p.y * H, -1),
          localTo3D(p.x * W, p.y * H, +1),
        ]);
      }

      // Контур для маски (замкнутый): склеиваем все сегменты
      const closedCurve = [];
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        for (let j = 0; j < seg.length - 1; j++) closedCurve.push(seg[j]);
      }
      closedCurve.push(segments[0][0]); // замкнуть

      const outlineLeft = closedCurve.map(([u, v]) => localTo3D(u, v, -1));
      const outlineRight = closedCurve.map(([u, v]) => localTo3D(u, v, +1));

      // Радужка и зрачок
      const irisRX = (W / 2) * s.iris_w;
      const irisRY = (H / 2) * s.iris_h;
      const pupilRX = irisRX * s.pupil_w;
      const pupilRY = irisRY * s.pupil_h;

      const ellipsePts = (sideSign, rx, ry) => {
        const arr = [];
        const N = 48;
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * Math.PI * 2;
          const u = W / 2 + Math.cos(t) * rx;
          const v = H / 2 + Math.sin(t) * ry;
          arr.push(localTo3D(u, v, sideSign));
        }
        return arr;
      };

      eyes.left = {
        iris: ellipsePts(-1, irisRX, irisRY),
        pupil: ellipsePts(-1, pupilRX, pupilRY),
        outline: outlineLeft,
      };
      eyes.right = {
        iris: ellipsePts(+1, irisRX, irisRY),
        pupil: ellipsePts(+1, pupilRX, pupilRY),
        outline: outlineRight,
      };
    } else {
      // Стандарт: прямоугольник (по умолчанию — 6 точек шестиугольника)
      const defaultPts = [
        [0, H / 2], [W / 4, 0], [3 * W / 4, 0],
        [W, H / 2], [3 * W / 4, H], [W / 4, H],
      ];
      const segments = buildHexEye(defaultPts, 0, 24);

      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        add('11', 'red', seg.map(([u, v]) => localTo3D(u, v, -1)), false, 1, 1, 1);
        add('11', 'red', seg.map(([u, v]) => localTo3D(u, v, +1)), false, 1, 1, 1);
      }

      const closedCurve = [];
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        for (let j = 0; j < seg.length - 1; j++) closedCurve.push(seg[j]);
      }
      closedCurve.push(segments[0][0]);

      const outlineLeft = closedCurve.map(([u, v]) => localTo3D(u, v, -1));
      const outlineRight = closedCurve.map(([u, v]) => localTo3D(u, v, +1));

      const irisRX = (W / 2) * s.iris_w;
      const irisRY = (H / 2) * s.iris_h;
      const pupilRX = irisRX * s.pupil_w;
      const pupilRY = irisRY * s.pupil_h;

      const ellipsePts = (sideSign, rx, ry) => {
        const arr = [];
        const N = 48;
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * Math.PI * 2;
          const u = W / 2 + Math.cos(t) * rx;
          const v = H / 2 + Math.sin(t) * ry;
          arr.push(localTo3D(u, v, sideSign));
        }
        return arr;
      };

      eyes.left = {
        iris: ellipsePts(-1, irisRX, irisRY),
        pupil: ellipsePts(-1, pupilRX, pupilRY),
        outline: outlineLeft,
      };
      eyes.right = {
        iris: ellipsePts(+1, irisRX, irisRY),
        pupil: ellipsePts(+1, pupilRX, pupilRY),
        outline: outlineRight,
      };
    }

    buildGrid(+1);
    buildGrid(-1);
  } catch (err) {
    console.error('Eye build error:', err);
  }

  return { lines, points, sphereSamples: [], eyes, editorPoints };
    }
