// Colours and height lines shared by the big menu maps and the small map in battle.
import { COLORS } from './theme.js';

export const MAP = {
  paper: COLORS.map, forest: COLORS.forest, contour: COLORS.contour, ink: COLORS.ink,
  water: COLORS.water, road: COLORS.road, own: COLORS.own, enemy: COLORS.enemy,
};

// Marching squares. Returns a Path2D per call, in output pixels.
export function contourPath(h, cols, rows, level, sx, sy) {
  const p = new Path2D();
  const at = (x, y) => h[y * cols + x];
  const mix = (a, b) => (level - a) / (b - a);
  for (let y = 0; y < rows - 1; y++) {
    for (let x = 0; x < cols - 1; x++) {
      const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1);
      const pts = [];
      if (a < level !== b < level) pts.push([x + mix(a, b), y]);
      if (b < level !== c < level) pts.push([x + 1, y + mix(b, c)]);
      if (d < level !== c < level) pts.push([x + mix(d, c), y + 1]);
      if (a < level !== d < level) pts.push([x, y + mix(a, d)]);
      for (let i = 0; i + 1 < pts.length; i += 2) {
        p.moveTo(pts[i][0] * sx, pts[i][1] * sy);
        p.lineTo(pts[i + 1][0] * sx, pts[i + 1][1] * sy);
      }
    }
  }
  return p;
}
