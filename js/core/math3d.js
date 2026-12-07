// ==========================================
// 3D-математика
// ==========================================
export function rotX(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0], p[1]*c - p[2]*s, p[1]*s + p[2]*c];
}
export function rotY(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0]*c + p[2]*s, p[1], -p[0]*s + p[2]*c];
}
export function rotZ(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0]*c - p[1]*s, p[0]*s + p[1]*c, p[2]];
}

export function transformPoint(p, ax, ay, az) {
  let r = rotX(p, ax);
  r = rotY(r, ay);
  r = rotZ(r, az);
  return r;
}

export const rad = (d) => (d * Math.PI) / 180;

export const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => {
  const l = len(a) || 1;
  return [a[0]/l, a[1]/l, a[2]/l];
};
export const mirror = (a) => [-a[0], a[1], a[2]];

export const F = 600;
export const LOOMIS_SCALE = 160;

export function mapLoomisTo3D(p) {
  return [p[0]*LOOMIS_SCALE, -p[2]*LOOMIS_SCALE, p[1]*LOOMIS_SCALE];
}
