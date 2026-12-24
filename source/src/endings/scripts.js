// What happens in each scene. Places are [x, z] in stage metres: x to the right, z towards the first camera.
// cues: [second, what, ...]; see CUES in index.js. Gestures are listed in models/anim.js. Lines are in fx/lines.js.
// say: who, line, its number, and which of the side's two voices. Voice 1 has only victory 0 and 2 and fallen 1.
const sort = (cues) => cues.sort((a, b) => a[0] - b[0]);

export function win() {
  return {
    fade: 0.6, seconds: 14.6,
    cast: {
      // a and b stand far enough apart, and turned a little to the camera, that no gun reaches into the other man
      a: { at: [-0.7, 0.9], face: [0.35, 1.6], act: 'fist' }, b: { at: [0.95, 1.0], face: [0.0, 1.9], act: 'cheer' },
      c: { at: [-1.75, 0.0], face: [-0.4, 6], act: 'cheer' }, d: { at: [1.8, -0.1], face: [0, 6], act: 'lift' },
      e: { at: [-0.75, -1.4], face: [0, 6], act: 'lift' }, f: { at: [0.7, -1.7], face: [0, 6], act: 'fist' },
      g: { at: [-4.2, -2.6], face: [0, 0] }, h: { at: [3.9, -3.2], face: [0, 0] },
    },
    shots: [
      { at: 0, seconds: 5.4, fov: 52, from: [[-2.3, 1.05, 5.0], [-1.0, 1.35, 4.5]], look: [[0, 1.35, 0], [0.1, 1.4, 0]] },
      { at: 5.4, seconds: 5.4, fov: 40, from: [[1.35, 1.6, 3.9], [0.95, 1.58, 3.8]], look: [[0.1, 1.42, 0.9]] },
      { at: 10.8, seconds: 4.2, fov: 54, from: [[0.6, 1.5, 4.6], [1.6, 4.4, 7.6]], look: [[0, 1.4, 0], [0, 1.0, -0.4]] },
    ],
    cues: sort([
      [0.7, 'go', 'g', [-2.6, -1.3], { run: true, face: [0, 6], then: 'cheer' }], [1.0, 'go', 'h', [2.7, -1.5], { run: true, face: [0, 6], then: 'fist' }],
      [0.9, 'say', 'c', 'victory', 0, 1], [1.25, 'say', 'f', 'victory', 0, 0], [3.0, 'say', 'a', 'victory', 1, 0],
      [5.0, 'act', 'a', 'talk'], [5.0, 'act', 'b', 'listen'], [5.2, 'act', 'c', 'listen'], [5.2, 'face', 'c', [0, 0.9]], [5.2, 'act', 'g', 'talk'], [5.2, 'face', 'g', [-1.7, 0]],
      [5.9, 'say', 'a', 'victory', 3, 0], [7.6, 'act', 'a', 'listen'], [7.6, 'act', 'b', 'talk'], [8.0, 'say', 'b', 'victory', 2, 1],
      [9.4, 'act', 'a', 'laugh'], [9.9, 'act', 'b', 'laugh'],
      [10.8, 'act', 'a', 'cheer'], [10.9, 'act', 'c', 'cheer'], [11.0, 'act', 'b', 'fist'], [11.1, 'act', 'g', 'lift'], [10.8, 'face', 'a', [0, 6]], [10.8, 'face', 'b', [0, 6]], [10.8, 'face', 'c', [0, 6]], [10.8, 'face', 'g', [0, 6]],
      [11.2, 'say', 'e', 'victory', 0, 0], [11.5, 'say', 'd', 'victory', 0, 1], [13.9, 'black', true, 0.7],
    ]),
  };
}

// The fallen player lies with the feet away from the camera and the head near [0, 1].
export function lose() {
  return {
    fade: 0.9, seconds: 17,
    cast: {
      me: { fallen: true, at: [0, 0], face: [0, -9] },
      a: { at: [-1.6, -6.4], face: [0, 1] }, b: { at: [1.2, -7.2], face: [0, 1] }, c: { at: [3.4, -5.6], face: [0, 1] },
      d: { at: [-3.2, -4.6], face: [0, 6], act: 'cheer' }, e: { at: [2.4, -4.2], face: [0, 6], act: 'fist' }, f: { at: [-0.4, -5.2], face: [0, 6], act: 'lift' },
    },
    shots: [
      { at: 0, seconds: 7.6, fov: 66, sway: 0.02, roll: 0.16, linear: true, from: [[0.02, 0.44, 1.02], [0, 0.40, 1.05]], look: [[0, 0.95, -2.2], [0, 1.25, -1.2]] },
      { at: 7.6, seconds: 5.6, fov: 48, from: [[2.5, 0.55, 3.5], [1.5, 0.85, 4.3]], look: [[0, 0.75, -0.6], [0, 0.95, -0.8]] },
      { at: 13.2, seconds: 4, fov: 52, from: [[-1.4, 2.2, 4.2], [-1.0, 4.6, 5.4]], look: [[0, 0.6, -0.4], [0, 0.3, -0.4]] },
    ],
    cues: sort([
      [0, 'eyes', 0, 0], [1.0, 'muffle', 1], [1.0, 'sound', 'heartbeat', { gain: 1 }], [1.9, 'sound', 'heartbeat', { gain: 0.9 }], [2.8, 'sound', 'heartbeat', { gain: 0.8 }], [3.7, 'sound', 'heartbeat', { gain: 0.6 }],
      [1.3, 'eyes', 0.55, 0.9], [2.3, 'eyes', 0.1, 0.25], [2.65, 'eyes', 0.95, 0.5], [4.7, 'eyes', 0.25, 0.18], [4.95, 'eyes', 1, 0.3],
      [1.1, 'go', 'a', [-0.75, -1.35], { face: [0, 1], then: 'look' }], [1.0, 'go', 'b', [0.8, -1.5], { face: [0, 1], then: 'look' }], [1.6, 'go', 'c', [1.75, -0.1], { face: [0, 1], then: 'look' }],
      [2.6, 'say', 'f', 'victory', 0, 1], [5.0, 'say', 'a', 'fallen', 0, 0], [6.6, 'eyes', 0, 0.9],
      [7.4, 'act', 'b', 'cheer'], [7.4, 'act', 'a', 'fist'], [7.4, 'act', 'c', 'laugh'], [7.4, 'face', 'a', [0.5, -1.5]], [7.4, 'face', 'b', [0, 5]],
      [7.3, 'go', 'd', [-2.3, -2.2], { run: true, face: [0, 6], then: 'cheer' }], [7.3, 'go', 'e', [2.5, -2.0], { run: true, face: [0, 6], then: 'lift' }], [7.3, 'go', 'f', [0.1, -2.8], { run: true, face: [0, 6], then: 'lift' }],
      [7.7, 'eyes', 1, 0.5], [8.2, 'say', 'b', 'victory', 0, 0], [8.55, 'say', 'd', 'victory', 0, 1], [10.2, 'say', 'e', 'victory', 2, 1], [12.0, 'say', 'c', 'fallen', 1, 1],
      [13.4, 'act', 'a', 'talk'], [13.4, 'act', 'c', 'cheer'], [13.4, 'face', 'a', [0.8, -1.5]], [14.0, 'say', 'a', 'victory', 1, 0], [16.2, 'black', true, 0.8],
    ]),
  };
}
