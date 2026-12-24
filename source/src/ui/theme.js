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
  // Lettering that lies straight on the battle, without paper behind it
  light: '#f7f4e6', lightOwn: '#bcd7ff', lightEnemy: '#ffb0a3',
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
  // The map of the war
  war: 'War map', chapter: 'September 1939', begin: 'Begin with', goOn: 'Go on to', replay: 'Play', letter: 'Letter',
  whatIf: 'This mission is made up. It never happened.', allWon: 'You have come all the way. Pick any battle on the map to play it again.', tally: (won, all) => `${won} of ${all} won`,
  briefing: 'Briefing', controls: 'Controls', settings: 'Settings', intro: 'Watch the intro', films: 'History films', story: 'The true story', close: 'Close',
  paused: 'Paused', resume: 'Resume', restart: 'Restart battle', quit: 'Quit to menu',
  wonAs: { poland: 'Won as Poland', germany: 'Won as Germany' }, // on the card of a battle
  won: 'Battle won', lost: 'Battle lost', again: 'Play again', retry: 'Try again', restartAll: 'Start over', next: 'Next battle', first: 'Start again from', loading: 'Loading…', change: 'Back to the war map',
  startQuiet: 'Start mission', doneQuiet: 'Mission complete', lostQuiet: 'Mission failed', // a mission without weapons
  watch: { quiet: 'Careful', curious: 'A guard is looking your way', alarm: 'They have seen you' }, // under the line that shows how close a guard is to noticing you
  dead: 'You were killed',
  goal: { losing: 'being lost', taking: 'being taken', here: 'hold here' }, // on the marker of a place
  // Shown one at a time in the very first battle.
  tips: [['move', 'Move with W A S D'], ['turn', 'Turn with the mouse or ← →'], ['sprint', 'Run: hold Shift'], ['aim', 'Zoom in and out: Q'], ['fire', 'Fire: click or F'], ['crouch', 'Crouch behind cover: C'], ['prone', 'Lie down and crawl: X'], ['melee', 'Strike a man close to you: V']],
  skip: 'Skip (Space or click)', // on the scene after a battle
  take: 'Pick up',
  subtitles: 'Subtitles', voices: "The voices of soldiers and civilians are computer-generated with ElevenLabs (elevenlabs.io). Mountains at Narvik: height data © Kartverket.", // the voice licence requires this line
  speaker: { poland: 'Polish soldier', germany: 'German soldier', civilian: 'Civilian' },
  keys: [
    ['Move', 'W A S D'], ['Turn', 'Mouse or ← →'], ['Sprint', 'Shift'], ['Jump', 'Space'], ['Crouch on or off', 'C'], ['Lie down or get up', 'X'],
    ['Fire', 'Left mouse or F'], ['Aim (zoom)', 'Q on or off, or hold right mouse'], ['Reload', 'R'], ['Strike close up', 'V'],
    ['Switch weapon', '1, 2 or scroll'], ['Grenade', 'G'], ['Take a gun or an empty tank', 'E'], ['Squad: follow or hold', 'T'], ['Take ammunition', 'Walk over a gold marker'], ['Pause', 'P or Esc'],
  ],
};
