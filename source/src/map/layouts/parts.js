// Scenery that more than one battlefield uses.
const SHIELD = 0x59604a, BARREL = 0x4c523f;

// The Polish 75 mm field gun, without its crew. ry = 0 points the barrel to +Z.
export function gun75(B, ground, x, z, ry) {
  const y = ground(x, z), c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hx = c + 0.6 * s, hz = 0.6 * c + s;
  B.at(x, y, z, ry); B.box('metal', -0.75, 0.55, 0.32, -0.12, 1.5, 0.36, SHIELD).box('metal', 0.12, 0.55, 0.32, 0.75, 1.5, 0.36, SHIELD).box('metal', -0.12, 1.15, 0.32, 0.12, 1.5, 0.36, SHIELD);
  B.cyl('metal', 0, 1, -0.5, 0.09, 0.07, 2.5, BARREL, { axis: 'z' }).box('metal', -0.13, 0.75, -0.6, 0.13, 0.9, 0.9, SHIELD).box('metal', -0.1, 0.1, -2.4, 0.1, 0.6, -0.4, SHIELD);
  for (const q of [-0.95, 0.85]) B.cyl('wood', q, 0.62, 0, 0.62, 0.62, 0.1, 0x4c4a38, { axis: 'x', seg: 14 });
  B.home(); B.solid(x - hx, y, z - hz, x + hx, y + 1.35, z + hz, 'metal', true);
}
