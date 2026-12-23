// The look and the words of the menu and battle screens. Change things here first.
// Save the file and reload the page to see the result.

export const COLORS = {
  ink: '#1f2622',        // lettering and dark buttons
  card: '#eceadb',       // paper cards
  chosen: '#fffdf0',     // the card you picked
  map: '#d5dacb',        // map paper
  forest: '#a9bd9a',
  contour: '#a87c52',    // height lines
  water: '#7fa3ad',
  road: '#f1f0e4',
  own: '#1f4fa3',        // your side: blue pencil
  enemy: '#b5231c',      // the enemy, damage and warnings: red pencil
  focus: '#c98a00',      // keyboard focus ring
};

export const FONTS = {
  title: 'Poltawski, Georgia, serif',                   // names and headings
  text: '"Sofia Semi", "Arial Narrow", sans-serif',     // everything else
};

export const TEXT = {
  title: 'II World War', credit: 'Voices: elevenlabs.io', // the free voice plan requires the credit beside the title
  start: 'Start battle', resumeFrom: 'Continue', over: 'Start over', // after a checkpoint
  modes: { battle: 'Battle', holdout: 'Hold out' }, holdout: 'Attacks without end. Hold for as long as you can.', record: 'Your record',
  sides: { poland: 'Poland', germany: 'Germany' },
  levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  briefing: 'Briefing', controls: 'Controls', settings: 'Settings', intro: 'Watch the intro', films: 'History films', story: 'The true story', close: 'Close',
  paused: 'Paused', resume: 'Resume', restart: 'Restart battle', quit: 'Quit to menu',
  won: 'Battle won', lost: 'Battle lost', again: 'Play again', retry: 'Try again', restartAll: 'Start over', next: 'Next battle', first: 'Start again from', loading: 'Loading…', change: 'Change battle or side',
  dead: 'You were killed',
  skip: 'Skip (Space or click)', // on the scene after a battle
  take: 'Pick up',
  subtitles: 'Subtitles', voices: "The voices of soldiers and civilians are computer-generated with ElevenLabs (elevenlabs.io).", // the voice licence requires this line
  speaker: { poland: 'Polish soldier', germany: 'German soldier', civilian: 'Civilian' },
  keys: [
    ['Move', 'W A S D'], ['Turn', 'Mouse or ← →'], ['Sprint', 'Shift'], ['Jump', 'Space'], ['Crouch on or off', 'C'],
    ['Fire', 'Left mouse or F'], ['Aim (zoom)', 'Q on or off, or hold right mouse'], ['Reload', 'R'],
    ['Switch weapon', '1, 2 or scroll'], ['Grenade', 'G'], ['Take a gun', 'E'], ['Take ammunition', 'Walk over a gold marker'], ['Pause', 'P or Esc'],
  ],
};
