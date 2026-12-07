// ==========================================
// Точка входа: рендер + UI + связка модулей
// ==========================================
import { transformPoint, mapLoomisTo3D, F } from './core/math3d.js';
import { SHAPE_PARAMS, defaultShape, getPresetShape } from './core/shape.js';
import { buildHead, eyeEditor } from './core/head.js';
import { setupBackground } from './background.js';
import {
  setupEditor,
  renderPointControls,
  renderPresetList,
  updateAppliedBadge,
} from './editor.js';

const NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);

let headParams = defaultShape();

// ==========================================
// Вспомогательные SVG-функции
// ==========================================
function clearLayers() {
  ['layer-main', 'layer-points', 'layer-sphere', 'layer-eyes', 'layer-editor', 'defs-layer']
    .forEach((id) => { $(id).innerHTML = ''; });
}

function project(pts3d, ax, ay, az) {
  return pts3d.map((p) => {
    const p3d = transformPoint(mapLoomisTo3D(p), ax, ay, az);
    const s = F / (F + p3d[2]);
    return [p3d[0] * s, p3d[1] * s];
  });
}

function pointsToPath(pts2d, closed = false) {
  if (!pts2d || pts2d.length === 0) return '';
  let d = '';
  pts2d.forEach((p, i) => {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return;
    d += (i === 0 ? 'M' : 'L') + p[0].toFixed(2) + ',' + p[1].toFixed(2);
  });
  if (closed) d += 'Z';
  return d;
}

function drawLine(layerId, x1, y1, x2, y2, color, width, dash) {
  if (width <= 0.01) return;
  if (![x1, y1, x2, y2].every(Number.isFinite)) return;
  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', x1); line.setAttribute('y1', y1);
  line.setAttribute('x2', x2); line.setAttribute('y2', y2);
  line.setAttribute('stroke', color);
  line.setAttribute('stroke-width', width);
  line.setAttribute('stroke-linecap', 'round');
  if (dash) line.setAttribute('stroke-dasharray', dash);
  $(layerId).appendChild(line);
}

// ==========================================
// РЕНДЕР
// ==========================================
function render() {
  const ax = (parseFloat($('ax').value) * Math.PI) / 180;
  const ay = (parseFloat($('ay').value) * Math.PI) / 180;
  const az = (parseFloat($('az').value) * Math.PI) / 180;

  clearLayers();

  const head = buildHead(headParams, 0);
  const COLORS = { red: '#f03e6e', blue: '#3b7cff', green: '#22c55e' };

  // Радужка и зрачок
  if (head.eyes) {
    const defs = $('defs-layer');
    const eyesLayer = $('layer-eyes');

    for (const side of ['left', 'right']) {
      const eye = head.eyes[side];
      if (!eye || !eye.outline || eye.outline.length < 3) continue;
      const outline2d = project(eye.outline, ax, ay, az);
      const iris2d = project(eye.iris, ax, ay, az);
      const pupil2d = project(eye.pupil, ax, ay, az);

      const maskId = `mask-${side}`;
      const mask = document.createElementNS(NS, 'mask');
      mask.setAttribute('id', maskId);
      mask.setAttribute('maskUnits', 'userSpaceOnUse');
      mask.setAttribute('x', -1000); mask.setAttribute('y', -1000);
      mask.setAttribute('width', 2000); mask.setAttribute('height', 2000);
      const maskPath = document.createElementNS(NS, 'path');
      maskPath.setAttribute('d', pointsToPath(outline2d, true));
      maskPath.setAttribute('fill', 'white');
      mask.appendChild(maskPath);
      defs.appendChild(mask);

      const irisPath = document.createElementNS(NS, 'path');
      irisPath.setAttribute('d', pointsToPath(iris2d, true));
      irisPath.setAttribute('fill', 'none');
      irisPath.setAttribute('stroke', '#4a90d9');
      irisPath.setAttribute('stroke-width', '1.8');
      irisPath.setAttribute('mask', `url(#${maskId})`);
      eyesLayer.appendChild(irisPath);

      const pupilPath = document.createElementNS(NS, 'path');
      pupilPath.setAttribute('d', pointsToPath(pupil2d, true));
      pupilPath.setAttribute('fill', 'none');
      pupilPath.setAttribute('stroke', '#111');
      pupilPath.setAttribute('stroke-width', '1.8');
      pupilPath.setAttribute('mask', `url(#${maskId})`);
      eyesLayer.appendChild(pupilPath);
    }
  }

  // Линии каркаса
  head.lines.forEach((line) => {
    if (line.id === '10' && !$('showGrid').checked && !eyeEditor.active) return;
    const color = COLORS[line.color] || '#fff';
    let width;
    if (line.id === '1' || line.id === '7' || line.id === '6' || line.id === '11') width = 2.5;
    else if (line.id === '9' || line.id === '10') width = 1.0;
    else width = 1.5;
    const dash = line.id === '3' ? '4 4' : (line.id === '10' ? '2 2' : '');

    const pts3d = line.pts.map((p) => transformPoint(mapLoomisTo3D(p), ax, ay, az));
    const total = pts3d.length - 1;
    const hasTaper = line.taperStart !== 1 || line.taperEnd !== 1;

    for (let i = 0; i < pts3d.length - 1; i++) {
      const p1 = pts3d[i], p2 = pts3d[i + 1];
      const s1 = F / (F + p1[2]), s2 = F / (F + p2[2]);
      let wScale = 1;
      if (hasTaper && total > 0) wScale = line.taperStart + (line.taperEnd - line.taperStart) * (i / total);
      drawLine('layer-main', p1[0] * s1, p1[1] * s1, p2[0] * s2, p2[1] * s2,
        color, width * ((s1 + s2) / 2) * wScale, dash);
    }
    if (line.closed && pts3d.length > 2) {
      const p1 = pts3d[pts3d.length - 1], p2 = pts3d[0];
      const s1 = F / (F + p1[2]), s2 = F / (F + p2[2]);
      drawLine('layer-main', p1[0] * s1, p1[1] * s1, p2[0] * s2, p2[1] * s2,
        color, width * ((s1 + s2) / 2), dash);
    }
  });

  // Точки
  if ($('showPoints').checked) {
    const showLabels = $('showLabels').checked;
    head.points.forEach((pt) => {
      const p3d = transformPoint(mapLoomisTo3D(pt.p), ax, ay, az);
      const s = F / (F + p3d[2]);
      const x = p3d[0] * s, y = p3d[1] * s;
      const r = Math.max(1.5, 5 * s);
      const circle = document.createElementNS(NS, 'circle');
      circle.setAttribute('cx', x); circle.setAttribute('cy', y); circle.setAttribute('r', r);
      circle.setAttribute('fill', pt.color); circle.setAttribute('stroke', '#000');
      circle.setAttribute('stroke-width', '1'); circle.setAttribute('opacity', '0.95');
      $('layer-points').appendChild(circle);
      if (showLabels) {
        const text = document.createElementNS(NS, 'text');
        text.setAttribute('x', x + r + 4); text.setAttribute('y', y - r - 2);
        text.setAttribute('fill', pt.color); text.setAttribute('font-size', '11');
        text.setAttribute('font-weight', '600'); text.setAttribute('font-family', 'sans-serif');
        text.setAttribute('stroke', '#000'); text.setAttribute('stroke-width', '3');
        text.setAttribute('paint-order', 'stroke'); text.textContent = pt.name;
        $('layer-points').appendChild(text);
      }
    });
  }

  // Точки редактора
  if (head.editorPoints) {
    const editorLayer = $('layer-editor');
    head.editorPoints.forEach((pair, idx) => {
      pair.forEach((p3dLocal, sideIdx) => {
        const p3d = transformPoint(mapLoomisTo3D(p3dLocal), ax, ay, az);
        const s = F / (F + p3d[2]);
        const x = p3d[0] * s, y = p3d[1] * s;
        const circle = document.createElementNS(NS, 'circle');
        circle.setAttribute('cx', x); circle.setAttribute('cy', y); circle.setAttribute('r', 7);
        circle.setAttribute('fill', sideIdx === 0 ? '#ffa500' : '#ff69b4');
        circle.setAttribute('stroke', '#fff');
        circle.setAttribute('stroke-width', '2');
        circle.setAttribute('opacity', '0.95');
        editorLayer.appendChild(circle);
        const text = document.createElementNS(NS, 'text');
        text.setAttribute('x', x); text.setAttribute('y', y + 4);
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('font-size', '10');
        text.setAttribute('font-weight', '700');
        text.setAttribute('fill', '#000');
        text.textContent = idx + 1;
        editorLayer.appendChild(text);
      });
    });
  }
}

// ==========================================
// ПАРАМЕТРЫ ФОРМЫ ГОЛОВЫ
// ==========================================
function buildControls() {
  const container = $('head-controls');
  container.innerHTML = '';
  let currentGroup = '';
  SHAPE_PARAMS.forEach((p) => {
    if (p.group !== currentGroup) {
      currentGroup = p.group;
      const title = document.createElement('div');
      title.className = 'group-h';
      title.textContent = currentGroup;
      container.appendChild(title);
    }
    const group = document.createElement('div');
    group.className = 'control-group';
    const label = document.createElement('label');
    const fmt = p.unit
      ? `${Math.round(headParams[p.key])}${p.unit}`
      : headParams[p.key].toFixed(2);
    label.innerHTML = `${p.label}: <span class="value-display" id="val-${p.key}">${fmt}</span>`;
    const input = document.createElement('input');
    input.type = 'range';
    input.min = p.min; input.max = p.max; input.step = p.step;
    input.value = headParams[p.key];
    input.addEventListener('input', (e) => {
      headParams[p.key] = parseFloat(e.target.value);
      const v = headParams[p.key];
      $(`val-${p.key}`).textContent = p.unit ? `${Math.round(v)}${p.unit}` : v.toFixed(2);
      document.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('active'));
      render();
    });
    group.appendChild(label);
    group.appendChild(input);
    container.appendChild(group);
  });
}

// ==========================================
// ПРЕСЕТЫ ГОЛОВЫ
// ==========================================
document.querySelectorAll('[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    headParams = getPresetShape(btn.dataset.preset);
    buildControls();
    document.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    render();
  });
});

// ==========================================
// 3D ВРАЩЕНИЕ
// ==========================================
let lastViewPreset = null;

['ax', 'ay', 'az'].forEach((id) => {
  $(id).addEventListener('input', (e) => {
    $(`val-${id}`).textContent = e.target.value + '°';
    if (id === 'ay') lastViewPreset = null;
    render();
  });
});

function setViewAngle(ax, ay, az, ayAlt = null) {
  if (ayAlt !== null) {
    if (lastViewPreset === ay) { ay = ayAlt; lastViewPreset = ayAlt; }
    else lastViewPreset = ay;
  } else lastViewPreset = null;

  $('ax').value = ax;
  $('val-ax').textContent = ax + '°';
  let ayVal = ay % 360; if (ayVal < 0) ayVal += 360;
  $('ay').value = ayVal;
  let d = ay;
  while (d > 180) d -= 360;
  while (d <= -180) d += 360;
  $('val-ay').textContent = d + '°';
  $('az').value = az;
  $('val-az').textContent = az + '°';
  render();
}

document.querySelectorAll('[data-angle]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const parts = btn.dataset.angle.split(',').map(Number);
    setViewAngle(parts[0], parts[1], parts[2], parts[3] ?? null);
  });
});

$('resetRotBtn').addEventListener('click', () => {
  lastViewPreset = null;
  setViewAngle(0, 0, 0);
});

$('resetHeadBtn').addEventListener('click', () => {
  headParams = defaultShape();
  buildControls();
  render();
});

['showSphere', 'showPoints', 'showLabels', 'showGrid'].forEach((id) =>
  $(id).addEventListener('change', render)
);

// ==========================================
// ЭКСПОРТ SVG
// ==========================================
$('downloadSvgBtn').addEventListener('click', () => {
  const mainSvg = $('svg-main').cloneNode(true);
  const serializer = new XMLSerializer();
  let source = serializer.serializeToString(mainSvg);
  if (!source.match(/^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)) {
    source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  source = '<?xml version="1.0" standalone="no"?>\r\n' + source;
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'loomis_head.svg';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
});

// ==========================================
// СТАРТ
// ==========================================
setupBackground();
setupEditor(render);
buildControls();
renderPointControls();
renderPresetList();
updateAppliedBadge();
setViewAngle(0, 0, 0);
