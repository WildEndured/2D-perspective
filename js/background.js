// ==========================================
// Подложка: загрузка, drag&drop, Ctrl+V, слайдеры
// ==========================================
const $ = (id) => document.getElementById(id);

const bgState = { src: null, name: null, opacity: 0.5, scale: 1.0, x: 0, y: 0 };

let bgImage, bgFileInput, bgFileName, canvasArea;

function updateBgTransform() {
  if (!bgState.src) { bgImage.style.display = 'none'; return; }
  bgImage.style.display = 'block';
  bgImage.setAttribute('opacity', bgState.opacity);
  const size = 600 * bgState.scale;
  bgImage.setAttribute('x', -size / 2 + bgState.x);
  bgImage.setAttribute('y', -size / 2 + bgState.y);
  bgImage.setAttribute('width', size);
  bgImage.setAttribute('height', size);
}

function loadBgFromFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    alert('Пожалуйста, выберите файл изображения');
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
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
  bgState.src = null;
  bgState.name = null;
  bgImage.setAttribute('href', '');
  bgImage.style.display = 'none';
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

export function setupBackground() {
  bgImage = $('bgImage');
  bgFileInput = $('bgFileInput');
  bgFileName = $('bgFileName');
  canvasArea = $('canvasArea');

  $('bgPickBtn').addEventListener('click', () => bgFileInput.click());
  bgFileInput.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (f) loadBgFromFile(f);
  });
  $('bgRemoveBtn').addEventListener('click', removeBg);

  [
    { id: 'bgOpacity', key: 'opacity', fmt: (v) => v.toFixed(2) },
    { id: 'bgScale',   key: 'scale',   fmt: (v) => v.toFixed(2) },
    { id: 'bgX',       key: 'x',       fmt: (v) => Math.round(v) },
    { id: 'bgY',       key: 'y',       fmt: (v) => Math.round(v) },
  ].forEach(({ id, key, fmt }) => {
    $(id).addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      bgState[key] = v;
      $(`val-${id}`).textContent = fmt(v);
      updateBgTransform();
    });
  });

  // Drag & drop
  let dragCounter = 0;
  canvasArea.addEventListener('dragenter', (e) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      dragCounter++;
      canvasArea.classList.add('dragging');
    }
  });
  canvasArea.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragCounter--;
    if (dragCounter <= 0) {
      dragCounter = 0;
      canvasArea.classList.remove('dragging');
    }
  });
  canvasArea.addEventListener('dragover', (e) => e.preventDefault());
  canvasArea.addEventListener('drop', (e) => {
    e.preventDefault();
    dragCounter = 0;
    canvasArea.classList.remove('dragging');
    const f = e.dataTransfer.files?.[0];
    if (f) loadBgFromFile(f);
  });

  // Ctrl+V
  document.addEventListener('paste', (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const f = item.getAsFile();
        if (f) loadBgFromFile(f);
        break;
      }
    }
  });
}
