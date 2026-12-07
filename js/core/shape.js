// ==========================================
// Параметры формы головы и пресеты
// ==========================================
export const SHAPE_PARAMS = [
  { key: 'cut',        label: 'Ширина головы',           min: 0.4,  max: 0.95, step: 0.01, def: 0.73, group: 'Голова (сфера)' },
  { key: 'top',        label: 'Высота макушки',          min: 0.8,  max: 1.4,  step: 0.01, def: 1.0,  group: 'Голова (сфера)' },
  { key: 'back',       label: 'Выступ затылка',          min: 0.8,  max: 1.4,  step: 0.01, def: 1.0,  group: 'Голова (сфера)' },
  { key: 'r0',         label: '③ Размер круга',          min: 0.3,  max: 0.95, step: 0.01, def: 0.68, group: 'Голова (сфера)' },
  { key: 'eye',        label: '② Уровень глаз',          min: -0.9, max: 0.9,  step: 0.01, def: 0.0,  group: 'Лицо' },
  { key: 'forehead',   label: '④ Линия волос',           min: 0.3,  max: 1.4,  step: 0.01, def: 1.0,  group: 'Лицо' },
  { key: 'nose_front', label: 'Нос: выступ',             min: -2.5, max: -0.5, step: 0.01, def: -1.7, group: 'Лицо' },
  { key: 'nose_z',     label: 'Нос: высота',             min: -1.0, max: 0.5,  step: 0.01, def: -0.3, group: 'Лицо' },
  { key: 'eye_rect_w', label: 'Ширина прямоугольника',   min: 0.05, max: 0.4,  step: 0.01, def: 0.4,  group: 'Глаза' },
  { key: 'eye_rect_h', label: 'Высота прямоугольника',   min: 0.05, max: 0.4,  step: 0.01, def: 0.4,  group: 'Глаза' },
  { key: 'eye_y_off',  label: 'Смещение по высоте',      min: -0.5, max: 0.5,  step: 0.01, def: 0.0,  group: 'Глаза' },
  { key: 'iris_w',     label: 'Радужка: ширина',         min: 0.05, max: 0.95, step: 0.01, def: 0.35, group: 'Глаза' },
  { key: 'iris_h',     label: 'Радужка: высота',         min: 0.05, max: 0.95, step: 0.01, def: 0.35, group: 'Глаза' },
  { key: 'pupil_w',    label: 'Зрачок: ширина',          min: 0.05, max: 0.95, step: 0.01, def: 0.5,  group: 'Глаза' },
  { key: 'pupil_h',    label: 'Зрачок: высота',          min: 0.05, max: 0.95, step: 0.01, def: 0.5,  group: 'Глаза' },
  { key: 'jaw_start',  label: 'Ⓐ Начало челюсти',        min: -60,  max: 60,   step: 1,    def: 0,    group: 'Челюсть', unit: '°' },
  { key: 'jaw_len',    label: '⑦ Длина челюсти',         min: 0,    max: 1.2,  step: 0.01, def: 0.4,  group: 'Челюсть' },
  { key: 'jaw_tilt',   label: '⑦ Наклон челюсти',        min: -40,  max: 70,   step: 1,    def: 10,   group: 'Челюсть', unit: '°' },
  { key: 'jaw_x',      label: 'Ⓑ Ширина скулы',          min: 0.2,  max: 0.95, step: 0.01, def: 0.62, group: 'Челюсть' },
  { key: 'chin_len',   label: 'Ⓒ Высота подбородка',     min: 0.5,  max: 1.5,  step: 0.01, def: 1.0,  group: 'Подбородок' },
  { key: 'chin_front', label: 'Ⓒ Выступ подбородка',     min: 0.4,  max: 1.4,  step: 0.01, def: 0.85, group: 'Подбородок' },
  { key: 'chin_w',     label: 'Ⓒ Ширина подбородка',     min: 0.03, max: 0.6,  step: 0.01, def: 0.22, group: 'Подбородок' },
  { key: 'chin_round', label: 'Ⓒ Скругление подбородка', min: 0,    max: 1,    step: 0.01, def: 0.5,  group: 'Подбородок' },
];

export const PRESETS = {
  standard: { r0: 0.68, eye: 0.0,   jaw_len: 0.40, jaw_x: 0.62, chin_len: 1.0,  chin_w: 0.22 },
  youth:    { r0: 0.70, eye: -0.1,  jaw_len: 0.45, jaw_x: 0.60, chin_len: 1.05, chin_w: 0.18 },
  girl:     { r0: 0.64, eye: -0.35, jaw_len: 0.30, jaw_x: 0.55, chin_len: 0.85, chin_w: 0.16 },
  child:    { r0: 0.58, eye: -0.6,  jaw_len: 0.20, jaw_x: 0.60, chin_len: 0.65, chin_w: 0.25 },
};

export function defaultShape() {
  const s = {};
  for (const p of SHAPE_PARAMS) s[p.key] = p.def;
  return s;
}

export function getPresetShape(name) {
  const preset = PRESETS[name];
  if (!preset) return defaultShape();
  return { ...defaultShape(), ...preset };
}
