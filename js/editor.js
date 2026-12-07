// ==========================================
// Редактор глаза: ползунки точек, пресеты, кнопки
// ==========================================
import { eyeEditor, saveEyePresets, saveAppliedEye } from './core/head.js';

const $ = (id) => document.getElementById(id);

// Внешний колбэк — вызывает перерисовку (передаётся из main.js)
let onRender = () => {};

export function setupEditor(renderFn) {
  onRender = renderFn;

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
    onRender();
  });

  $('pointCount').addEventListener('input', (e) => {
    const n = parseInt(e.target.value);
    eyeEditor.pointCount = n;
    $('val-pointCount').textContent = n;
    while (eyeEditor.points.length < n) eyeEditor.points.push({ x: 0.5, y: 0.5 });
    eyeEditor.points.length = n;
    renderPointControls();
    onRender();
  });

  $('savePresetBtn').addEventListener('click', () => {
    const nameInput = $('presetName');
    const name = nameInput.value.trim() || `Пресет ${eyeEditor.presets.length + 1}`;
    eyeEditor.presets.push({
      id: Date.now(),
      name,
      pointCount: eyeEditor.pointCount,
      points: eyeEditor.points.map((p) => ({ x: p.x, y: p.y })),
      closed: eyeEditor.closed,
    });
    saveEyePresets();
    renderPresetList();
    nameInput.value = '';
  });

  $('applyEyeBtn').addEventListener('click', () => {
    if (eyeEditor.pointCount >= 3) {
      eyeEditor.applied = {
        points: eyeEditor.points.map((p) => ({ x: p.x, y: p.y })),
        closed: eyeEditor.closed,
      };
      saveAppliedEye();
      updateAppliedBadge();
      onRender();
    }
  });

  $('resetEyeToDefaultBtn').addEventListener('click', () => {
    eyeEditor.applied = null;
    saveAppliedEye();
    updateAppliedBadge();
    onRender();
  });
}

export function renderPointControls() {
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
    const upd = () => {
      headerCoord.textContent = `(${eyeEditor.points[i].x.toFixed(2)}, ${eyeEditor.points[i].y.toFixed(2)})`;
    };

    sliderX.addEventListener('input', (e) => {
      eyeEditor.points[i].x = parseFloat(e.target.value);
      displayX.textContent = eyeEditor.points[i].x.toFixed(2);
      upd();
      onRender();
    });
    sliderY.addEventListener('input', (e) => {
      eyeEditor.points[i].y = parseFloat(e.target.value);
      displayY.textContent = eyeEditor.points[i].y.toFixed(2);
      upd();
      onRender();
    });
  }
}

export function renderPresetList() {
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

  list.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      const idx = parseInt(btn.dataset.idx);
      const preset = eyeEditor.presets[idx];
      if (!preset) return;

      if (action === 'load') {
        eyeEditor.pointCount = preset.pointCount;
        eyeEditor.points = preset.points.map((p) => ({ x: p.x, y: p.y }));
        eyeEditor.closed = preset.closed !== false;
        $('pointCount').value = preset.pointCount;
        $('val-pointCount').textContent = preset.pointCount;
        renderPointControls();
        onRender();
      } else if (action === 'rename') {
        const n = prompt('Новое название:', preset.name);
        if (n && n.trim()) {
          preset.name = n.trim();
          saveEyePresets();
          renderPresetList();
        }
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

export function updateAppliedBadge() {
  $('appliedBadge').style.display = eyeEditor.applied ? 'inline-block' : 'none';
}
