// ==========================================
// Редактор глаза: 6 точек + скругление + прозрачности + пресеты
// ==========================================
import { eyeEditor, saveEyePresets, saveAppliedEye } from './core/head.js';

const $ = (id) => document.getElementById(id);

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
      renderPointControls();
      renderEdgeControls();
      renderPresetList();
      updateAppliedBadge();
      $('eyeRound').value = eyeEditor.round;
      $('val-eyeRound').textContent = eyeEditor.round.toFixed(2);
    }
    onRender();
  });

  $('eyeRound').addEventListener('input', (e) => {
    eyeEditor.round = parseFloat(e.target.value);
    $('val-eyeRound').textContent = eyeEditor.round.toFixed(2);
    onRender();
  });

  $('savePresetBtn').addEventListener('click', () => {
    const nameInput = $('presetName');
    const name = nameInput.value.trim() || `Пресет ${eyeEditor.presets.length + 1}`;
    eyeEditor.presets.push({
      id: Date.now(),
      name,
      points: eyeEditor.points.map((p) => ({ x: p.x, y: p.y })),
      round: eyeEditor.round,
      edges: eyeEditor.edges.slice(),
    });
    saveEyePresets();
    renderPresetList();
    nameInput.value = '';
  });

  $('applyEyeBtn').addEventListener('click', () => {
    eyeEditor.applied = {
      points: eyeEditor.points.map((p) => ({ x: p.x, y: p.y })),
      round: eyeEditor.round,
      edges: eyeEditor.edges.slice(),
    };
    saveAppliedEye();
    updateAppliedBadge();
    onRender();
  });

  $('resetEyeToDefaultBtn').addEventListener('click', () => {
    eyeEditor.applied = null;
    saveAppliedEye();
    updateAppliedBadge();
    onRender();
  });
}

// ---- 6 точек X/Y ----
export function renderPointControls() {
  const container = $('pointControls');
  container.innerHTML = '';
  const n = 6;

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

// ---- 6 прозрачностей сторон ----
export function renderEdgeControls() {
  const container = $('edgeControls');
  container.innerHTML = '';
  const n = 6;

  for (let i = 0; i < n; i++) {
    const op = eyeEditor.edges[i] ?? 1;
    const row = document.createElement('div');
    row.className = 'point-row';
    row.innerHTML = `
      <div class="point-row-header">
        <span>Сторона ${i + 1}–${((i + 1) % n) + 1}</span>
      </div>
      <div class="control-group">
        <label>Прозрачность: <span class="value-display" id="val-edgeOp-${i}">${op.toFixed(2)}</span></label>
        <input type="range" id="edgeOp-${i}" min="0" max="1" step="0.01" value="${op}">
      </div>
    `;
    container.appendChild(row);

    const slider = $(`edgeOp-${i}`);
    const display = $(`val-edgeOp-${i}`);
    slider.addEventListener('input', (e) => {
      eyeEditor.edges[i] = parseFloat(e.target.value);
      display.textContent = eyeEditor.edges[i].toFixed(2);
      onRender();
    });
  }
}

// ---- Пресеты ----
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
        eyeEditor.points = preset.points.map((p) => ({ x: p.x, y: p.y }));
        eyeEditor.round = typeof preset.round === 'number' ? preset.round : 0;
        eyeEditor.edges = Array.isArray(preset.edges) && preset.edges.length === 6
          ? preset.edges.slice(0, 6)
          : [1, 1, 1, 1, 1, 1];

        $('eyeRound').value = eyeEditor.round;
        $('val-eyeRound').textContent = eyeEditor.round.toFixed(2);

        renderPointControls();
        renderEdgeControls();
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
