// ==========================================
// Точка входа: весь UI, рендер, редактор, подложка
// ==========================================
import { transformPoint, mapLoomisTo3D, F } from './core/math3d.js';
import { SHAPE_PARAMS, PRESETS, defaultShape, getPresetShape } from './core/shape.js';
import { buildHead, eyeEditor, saveEyePresets, saveAppliedEye } from './core/head.js';
import { smoothBezier } from './core/curves.js';

const NS = 'http://www.w3.org/2000/svg';

// ==========================================
// Состояние
// ==========================================
let headParams = defaultShape();

// ==========================================
// DOM-хелперы
// ==========================================
const $ = (id) => document.getElementById(id);

function clearLayers() {
  ['layer-main', 'layer-points', 'layer-sphere', 'layer-eyes', 'layer-editor', 'defs-layer']
    .forEach(id => $(id).innerHTML = '');
}

function project(pts3d, ax, ay, az) {
  return pts3d.map(p => {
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
  head.lines.forEach(line => {
    if (line.id === '10' && !$('showGrid').checked && !eyeEditor.active) return;
    const color = COLORS[line.color] || '#fff';
    let width;
    if (line.id === '1' || line.id === '7' || line.id === '6' || line.id === '11') width = 2.5;
    else if (line.id === '9' || line.id === '10') width = 1.0;
    else width = 1.5;
    const dash = line.id === '3' ? '4 4' : (line.id === '10' ? '2 2' : '');

    const pts3d = line.pts.map(p => transformPoint(mapLoomisTo3D(p), ax, ay, az));
    const total = pts3d.length - 1;
    const hasTaper = line.taperStart !== 1 || line.taperEnd !== 1;

    for (let i = 0; i < pts3d.length - 1; i++) {
      const p1 = pts3d[i], p2 = pts3d[i + 1];
      const s1 = F / (F + p1[2]), s2 = F / (F + p2[2]);
      let wScale = 1;
      if (hasTaper && total > 0) wScale = line.taperStart + (line.taperEnd - line.taperStart) * (i / total);
      drawLine('layer-main', p1[0]*s1, p1[1]*s1, p2[0]*s2, p2[1]*s2,
        color, width * ((s1 + s2) / 2) * wScale, dash);
    }
    if (line.closed && pts3d.length > 2) {
      const p1 = pts3d[pts3d.length - 1], p2 = pts3d[0];
      const s1 = F / (F + p1[2]), s2 = F / (F + p2[2]);
      drawLine('layer-main', p1[0]*s1, p1[1]*s1, p2[0]*s2, p2[1]*s2,
        color, width * ((s1 + s2) / 2), dash);
    }
  });

  // Точки
  if ($('showPoints').checked) {
    const showLabels = $('showLabels').checked;
    head.points.forEach(pt => {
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
// ПАРАМЕТРЫ ФОРМЫ ГОЛОВЫ (ползунки)
// ==========================================
function buildControls() {
  const container = $('head-controls');
  container.innerHTML = '';
  let currentGroup = '';
  SHAPE_PARAMS.forEach(p => {
    if (p.group !== currentGroup) {
      currentGroup = p.group;
      const title = document.createElement('div');
      title.className = 'group-h'; title.textContent = currentGroup;
      container.appendChild(title);
    }
    const group = document.createElement('div');
    group.className = 'control-group';
    const label = document.createElement('label');
    const fmt = p.unit ? `${Math.round(headParams[p.key])}${p.unit}` : headParams[p.key].toFixed(2);
    label.innerHTML = `${p.label}: <span class="value-display" id="val-${p.key}">${fmt}</span>`;
    const input = document.createElement('input');
    input.type = 'range'; input.min = p.min; input.max = p.max; input.step = p.step;
    input.value = headParams[p.key];
    input.addEventListener('input', e => {
      headParams[p.key] = parseFloat(e.target.value);
      const v = headParams[p.key];
      $(`val-${p.key}`).textContent = p.unit ? `${Math.round(v)}${p.unit}` : v.toFixed(2);
      document.querySelectorAll('[data-preset]').forEach(b => b.classList.remove('active'));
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
document.querySelectorAll('[data-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
    headParams = getPresetShape(btn.dataset.preset);
    buildControls();
    document.querySelectorAll('[data-preset]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    render();
  });
});

// ==========================================
// 3D ВРАЩЕНИЕ И РАКУРСЫ
// ==========================================
let lastViewPreset = null;

['ax', 'ay', 'az'].forEach(id => {
  $(id).addEventListener('input', e => {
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
  let d = ay; while (d > 180) d -= 360; while (d <= -180) d += 360;
  $('val-ay').textContent = d + '°';
  $('az').value = az;
  $('val-az').textContent = az + '°';
  render();
}

document.querySelectorAll('[data-angle]').forEach(btn => {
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

['showSphere', 'showPoints', 'showLabels', 'showGrid'].forEach(id =>
  $(id).addEventListener('change', render)
);

// ==========================================
// РЕДАКТОР ГЛАЗА
// ==========================================
function renderPointControls() {
  const container = $('pointControls');
  container.innerHTML = '';
  const n = eyeEditor.pointCount;
  for (let i = 0; i < n; i++) {
    const pt = eyeEditor.points[i] || { x: 0.5, y: 0.5 };
    const row = document.createElement('div');
    row.className = 'point-row';
    row.innerHTML = `
      <div class="point-row-header">
        <span>Точка ${i + 1}</span>
        <span style="font-size:.65rem;color:#94a3b8;" id="ptCoords-${i}">(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)})</span>
      </div>
      <div class="control-group"><label>X: <span class="value-display" id="val-ptX-${i}">${pt.x.toFixed(2)}</span></label><input type="range" id="ptX-${i}" min="0" max="1" step="0.01" value="${pt.x}"></div>
      <div class="control-group"><label>Y: <span class="value-display" id="val-ptY-${i}">${pt.y.toFixed(2)}</span></label><input type="range" id="ptY-${i}" min="0" max="1" step="0.01" value="${pt.y}"></div>
    `;
    container.appendChild(row);

    const sliderX = $(`ptX-${i}`);
    const sliderY = $(`ptY-${i}`);
    const displayX = $(`val-ptX-${i}`);
    const displayY = $(`val-ptY-${i}`);
    const headerCoord = $(`ptCoords-${i}`);
    const upd = () => headerCoord.textContent = `(${eyeEditor.points[i].x.toFixed(2)}, ${eyeEditor.points[i].y.toFixed(2)})`;

    sliderX.addEventListener('input', e => {
      eyeEditor.points[i].x = parseFloat(e.target.value);
      displayX.textContent = eyeEditor.points[i].x.toFixed(2);
      upd(); render();
    });
    sliderY.addEventListener('input', e => {
      eyeEditor.points[i].y = parseFloat(e.target.value);
      displayY.textContent = eyeEditor.points[i].y.toFixed(2);
      upd(); render();
    });
  }
}

function renderPresetList() {
  const list = $('presetList');
  list.innerHTML = '';
  if (!eyeEditor.presets.length) {
    list.innerHTML = '<p style="font-size:.75rem;color:#64748b;margin:0;">Нет сохранённых пресетов</p>';
    return;
  }
  eyeEditor.presets.forEach((preset, idx) => {
    const item = document.createElement('div');
    item.className = 'preset-item';
    item.innerHTML = `
      <span class="preset-item-name" title="${preset.name}">${preset.name}</span>
      <button class="btn btn-small" data-action="load" data-idx="${idx}">↻</button>
      <button class="btn btn-small" data-action="rename" data-idx="${idx}">✎</button>
      <button class="btn btn-small btn-danger" data-action="delete" data-idx="${idx}">×</button>
    `;
    list.appendChild(item);
  });
  list.querySelectorAll('button[data-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      const idx = parseInt(btn.dataset.idx);
      const preset = eyeEditor.presets[idx];
      if (!preset) return;
      if (action === 'load') {
        eyeEditor.pointCount = preset.pointCount;
        eyeEditor.points = preset.points.map(p => ({ x: p.x, y: p.y }));
        eyeEditor.closed = preset.closed !== false;
        $('pointCount').value = preset.pointCount;
        $('val-pointCount').textContent = preset.pointCount;
        renderPointControls();
        render();
      } else if (action === 'rename') {
        const n = prompt('Новое название:', preset.name);
        if (n && n.trim()) { preset.name = n.trim(); saveEyePresets(); renderPresetList(); }
      } else if (action === 'delete') {
        if (confirm(`Удалить пресет "${preset.name}"?`)) {
          eyeEditor.presets.splice(idx, 1);
          saveEyePresets();
          renderPresetList();
        }
      }
    });
  });
}

function updateAppliedBadge() {
  $('appliedBadge').style.display = eyeEditor.applied ? 'inline-block' : 'none';
}

$('eyeEditorToggle').addEventListener('click', () => {
  eyeEditor.active = !eyeEditor.active;
  $('eyeEditorPanel').style.display = eyeEditor.active ? 'block' : 'none';
  const btn = $('eyeEditorToggle');
  btn.textContent = eyeEditor.active ? '✏️ Выйти из редактора' : '✏️ Рисовать глаз';
  btn.classList.toggle('btn-success', eyeEditor.active);
  btn.classList.toggle('btn-primary', !eyeEditor.active);
  if (eyeEditor.active) {
    while (eyeEditor.points.length < eyeEditor.pointCount) {
      eyeEditor.points.push({ x: 0.5, y: 0.5 });
    }
    eyeEditor.points.length = eyeEditor.pointCount;
    renderPointControls();
    renderPresetList();
    updateAppliedBadge();
  }
  render();
});

$('pointCount').addEventListener('input', e => {
  const n = parseInt(e.target.value);
  eyeEditor.pointCount = n;
  $('val-pointCount').textContent = n;
  while (eyeEditor.points.length < n) eyeEditor.points.push({ x: 0.5, y: 0.5 });
  eyeEditor.points.length = n;
  renderPointControls();
  render();
});

$('savePresetBtn').addEventListener('click', () => {
  const nameInput = $('presetName');
  const name = nameInput.value.trim() || `Пресет ${eyeEditor.presets.length + 1}`;
  eyeEditor.presets.push({
    id: Date.now(),
    name,
    pointCount: eyeEditor.pointCount,
    points: eyeEditor.points.map(p => ({ x: p.x, y: p.y })),
    closed: eyeEditor.closed,
  });
  saveEyePresets();
  renderPresetList();
  nameInput.value = '';
});

$('applyEyeBtn').addEventListener('click', () => {
  if (eyeEditor.pointCount >= 3) {
    eyeEditor.applied = {
      points: eyeEditor.points.map(p => ({ x: p.x, y: p.y })),
      closed: eyeEditor.closed,
    };
    saveAppliedEye();
    updateAppliedBadge();
    render();
  }
});

$('resetEyeToDefaultBtn').addEventListener('click', () => {
  eyeEditor.applied = null;
  saveAppliedEye();
  updateAppliedBadge();
  render();
});

// ==========================================
// ПОДЛОЖКА
// ==========================================
const bgState = { src: null, name: null, opacity: 0.5, scale: 1.0, x: 0, y: 0 };
const bgImage = $('bgImage');
const bgFileInput = $('bgFileInput');
const bgFileName = $('bgFileName');
const canvasArea = $('canvasArea');

function updateBgTransform() {
  if (!bgState.src) { bgImage.style.display = 'none'; return; }
  bgImage.style.display = 'block';
  bgImage.setAttribute('opacity', bgState.opacity);
  const size = 600 * bgState.scale;
  bgImage.setAttribute('x', -size/2 + bgState.x);
  bgImage.setAttribute('y', -size/2 + bgState.y);
  bgImage.setAttribute('width', size);
  bgImage.setAttribute('height', size);
}

function loadBgFromFile(file) {
  if (!file || !file.type.startsWith('image/')) { alert('Пожалуйста, выберите файл изображения'); return; }
  const reader = new FileReader();
  reader.onload = e => {
    bgState.src = e.target.result;
    bgState.name = file.name;
    bgImage.setAttribute('href', bgState.src);
    bgFileName.textContent = file.name;
    bgFileName.classList.add('has-file');
    updateBgTransform();
  };
  reader.readAsDataURL(file);
}

function removeBg() {
  bgState.src = null; bgState.name = null;
  bgImage.setAttribute('href', ''); bgImage.style.display = 'none';
  bgFileName.textContent = 'Нет файла';
  bgFileName.classList.remove('has-file');
  bgFileInput.value = '';
  $('bgOpacity').value = 0.5; bgState.opacity = 0.5;
  $('bgScale').value = 1.0; bgState.scale = 1.0;
  $('bgX').value = 0; bgState.x = 0;
  $('bgY').value = 0; bgState.y = 0;
  $('val-bgOpacity').textContent = '0.50';
  $('val-bgScale').textContent = '1.00';
  $('val-bgX').textContent = '0';
  $('val-bgY').textContent = '0';
}

$('bgPickBtn').addEventListener('click', () => bgFileInput.click());
bgFileInput.addEventListener('change', e => {
  const f = e.target.files?.[0]; if (f) loadBgFromFile(f);
});
$('bgRemoveBtn').addEventListener('click', removeBg);

[
  { id: 'bgOpacity', key: 'opacity', fmt: v => v.toFixed(2) },
  { id: 'bgScale', key: 'scale', fmt: v => v.toFixed(2) },
  { id: 'bgX', key: 'x', fmt: v => Math.round(v) },
  { id: 'bgY', key: 'y', fmt: v => Math.round(v) },
].forEach(({ id, key, fmt }) => {
  $(id).addEventListener('input', e => {
    const v = parseFloat(e.target.value);
    bgState[key] = v;
    $(`val-${id}`).textContent = fmt(v);
    updateBgTransform();
  });
});

let dragCounter = 0;
canvasArea.addEventListener('dragenter', e => {
  e.preventDefault();
  if (e.dataTransfer.types.includes('Files')) { dragCounter++; canvasArea.classList.add('dragging'); }
});
canvasArea.addEventListener('dragleave', e => {
  e.preventDefault();
  dragCounter--;
  if (dragCounter <= 0) { dragCounter = 0; canvasArea.classList.remove('dragging'); }
});
canvasArea.addEventListener('dragover', e => e.preventDefault());
canvasArea.addEventListener('drop', e => {
  e.preventDefault(); dragCounter = 0;
  canvasArea.classList.remove('dragging');
  const f = e.dataTransfer.files?.[0]; if (f) loadBgFromFile(f);
});
document.addEventListener('paste', e => {
  const items = e.clipboardData?.items; if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      e.preventDefault();
      const f = item.getAsFile(); if (f) loadBgFromFile(f);
      break;
    }
  }
});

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
  document.body.appendChild(link); link.click(); document.body.removeChild(link);
});

// ==========================================
// СТАРТ
// ==========================================
buildControls();
renderPointControls();
renderPresetList();
updateAppliedBadge();
setViewAngle(0, 0, 0);
