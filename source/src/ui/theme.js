// The look and the words of the menu and battle screens. Change things here first.
// Save the file and reload the page to see the result.

export const COLORS = {
  ink: '#17191b',        // dark blocks and lettering
  paper: '#e9e2d0',      // light blocks and text on dark
  poland: '#cf1f33',     // Polish side
  polandDark: '#7a1420', // shading in the Polish soldier
  germany: '#7a8890',    // German side in the menu
  germanyBand: '#c6cccd',
  germanyDark: '#3f4b54', // German blocks in battle, and shading in the German soldier
  own: '#1f4fa3',        // your side on the small map
  enemy: '#b5231c',      // the enemy on the small map
  warning: '#ffd34d',    // low ammunition, grenades, keyboard focus
};

export const FONTS = {
  poster: 'Staatliches, Impact, sans-serif',            // big lettering
  text: '"Sofia Semi", "Arial Narrow", sans-serif',     // everything you read
};

export const TEXT = {
  title: 'II World War',
  start: 'Start battle',
  sides: { poland: 'Poland', germany: 'Germany' },
  levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  // One short line per battle and side. A battle that is missing here uses the line from its mission files.
  orders: {
    mokra: {
      poland: 'Hold the line at Mokra. Beat three attacks and keep the railway.',
      germany: 'Attack Mokra. Take the village, then the railway crossing.',
    },
    westerplatte: {},
  },
  briefing: 'Briefing', controls: 'Controls', settings: 'Settings', intro: 'Watch the intro', close: 'Close',
  paused: 'Paused', resume: 'Resume', restart: 'Restart battle', quit: 'Quit to menu',
  won: 'Victory', lost: 'Defeat', again: 'Play again', change: 'Change battle or side',
  dead: 'You were killed',
  take: 'Pick up',
  keys: [
    ['Move', 'W A S D'], ['Turn', 'Mouse or ← →'], ['Sprint', 'Shift'], ['Jump', 'Space'], ['Crouch on or off', 'C'],
    ['Fire', 'Left mouse or F'], ['Aim (zoom)', 'Q on or off, or hold right mouse'], ['Reload', 'R'],
    ['Switch weapon', '1, 2 or scroll'], ['Grenade', 'G'], ['Take a gun', 'E'], ['Take ammunition', 'Walk over a gold marker'], ['Pause', 'P or Esc'],
  ],
};
