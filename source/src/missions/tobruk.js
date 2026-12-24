// Player-facing text and rules for Ras el Medauar near Tobruk, 9 and 10 December 1941. Sources are listed in NOTES.md.

const PLACE = 'Tobruk, Libya';
const DATE = '9 and 10 December 1941';

export const TOBRUK = {
  id: 'tobruk', name: 'Tobruk', place: PLACE, date: DATE, attacker: 'poland',
  sides: { poland: 'Attack. Break out of the fortress and take Medauar.' },
  startForward: true,
  // On the other side are Italians here. There are no recordings in Italian, so they fight without a word.
  foe: { nation: 'Italian', soldier: 'Italian soldier', silent: true },
  // Numbers are explained in config.js.
  invade: { tickets: 72, relief: 10, garrison: 9, enemies: 10, reserve: 30, counter: 9, time: 260, hold: 70, counters: [1, 2, -1] },

  briefings: {
    poland: {
      title: 'The Hill of a Hundred Days', place: PLACE, date: DATE, unit: 'Polish Independent Carpathian Rifle Brigade',
      paragraphs: [
        'Tobruk is a port in the Libyan desert. German and Italian troops under General Rommel have besieged it since April. Its garrison is Australian, British, Indian, Czechoslovak and, since August, Polish.',
        'The Poles hold the western edge of the fortress. Opposite them is a hill called Ras el Medauar, which the enemy took in May. From there every movement can be seen, so for months the men have lived in holes by day.',
        'Now the British Eighth Army is coming across the desert, and the enemy is beginning to pull back. General Stanisław Kopański has given the order: the brigade goes out tonight.',
      ],
      orders: [
        'Get through the wire, then take the White Knoll, the tank ditch and the old strongpoint, up to Medauar.',
        'The ground is almost flat. Use the two dry valleys on the wings, and the tank ditch.',
        'The low walls of stones stop bullets. Go from one to the next.',
        'Italian infantry holds the hill, and it will strike back. Hold what you take until it stops.',
        'If time or reinforcements run out, the attack has failed.',
      ],
    },
  },

  opening: [[2, 'barrage', { seconds: 13, rate: 1.4, by: 'poland' }, ['The Polish guns are firing', 'They have been saving shells for this night. Go in behind them.', 'info']]],
  waves: [],
  advance: {
    1: [[7, 'barrage', { seconds: 11, rate: 1.2 }, ['Mortars on the wire', 'They know the gaps. Keep moving.', 'warning']]],
    2: [[8, 'barrage', { seconds: 11, by: 'poland' }, ['Our guns are firing on the ditch', 'Keep your distance until it stops.', 'info']]],
    3: [[8, 'barrage', { seconds: 12, rate: 1.3 }, ['Guns from behind the hill', 'Get into the ditch or behind stones.', 'warning']]],
    4: [[7, 'barrage', { seconds: 14, rate: 1.5, by: 'poland' }, ['Medauar', 'After a hundred days you are at the foot of it. The guns are firing on the top.', 'info']]],
  },
  shelling: [],

  reasons: {
    captured: 'Medauar has been taken. A white and red flag is flying on the top.',
    polandSpent: 'The attack has cost too many men. The brigade is back behind the wire.',
    timeOut: 'The attack has stalled in the open and has been called off.',
  },
  history:
    'What happened: in the night of 9 December 1941 the brigade broke out of the fortress and took Medauar and the village of Acroma. ' +
    'The enemy was already retreating, so the fight was shorter than here. At half past five in the morning Captain Adam Zieliński raised the Polish flag on the hill. ' +
    'The brigade met the British Eighth Army, and the siege of Tobruk was over. A few days later it broke through the enemy line at Gazala. ' +
    '156 of its men died in Libya, 127 of them at Tobruk. Many of the others later fought at Monte Cassino.',
};
