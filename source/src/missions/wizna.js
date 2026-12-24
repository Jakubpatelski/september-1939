// Player-facing text and rules for Wizna, 7 to 10 September 1939. Sources are listed in NOTES.md.

const PLACE = 'Wizna, on the river Narew';
const DATE = '7 to 10 September 1939';

const CAR = { short: 'armoured car', good: 'It is burning on the road.' };
const COMING = ['Tanks on the bridge', 'One is coming up the road. Two grenades will stop it. Stay out of its sight.', 'warning'];
const TANK = { good: 'It is burning on the road below the bunkers.', bad: 'A Polish gun covers the road. Go on without it.' };
const BRIDGE = ['Their bridge is growing', 'Engineers are laying a floating bridge over the Narew. Trucks and tanks will follow.', 'warning'];

export const WIZNA = {
  id: 'wizna', name: 'Wizna', place: PLACE, date: DATE,
  sides: { poland: 'Defend. Hold the bunkers above the Narew.', germany: 'Invade. Cross the river and take the hill.' },
  startForward: true,
  // Numbers are explained in config.js. One entry in `attacks` for each entry in `waves`.
  defend: { tickets: 38, relief: 5, attacks: [[16, 8, 190], [21, 9, 220], [23, 9, 230], [22, 9, 230], [26, 10, 250], [32, 11, 310]] },
  invade: { tickets: 74, relief: 17, garrison: 7, enemies: 9, reserve: 25, counter: 6, time: 250, hold: 70, counters: [0, 2, -1] },

  briefings: {
    poland: {
      title: 'The Bunkers of Wizna', place: PLACE, date: DATE, unit: 'Garrison of the Wizna section, Captain Raginis',
      paragraphs: [
        'It is the seventh day of the war. A few hundred men under Captain Władysław Raginis hold a line of concrete bunkers above the river Narew. Some of the bunkers were never finished.',
        'An army corps of about 41,000 men is on its way here, with General Guderian in command. Your engineers have just blown up the road bridge in front of the first German tanks.',
        'Now they are coming over the river in rubber boats. Raginis has sworn that he will not leave this hill alive.',
      ],
      orders: [
        'Repel six German attacks between 7 and 10 September.',
        'Shoot at the boats while they are still on the water. Every man you hit will not land.',
        'Fire through the slits of the bunkers. The walls stop bullets and shells.',
        'The line will be pulled back up the hill. Do not lose the command bunker at Strękowa Góra.',
        'Look for extra orders on the map. Each one makes the next minutes easier.',
      ],
    },
    germany: {
      title: 'Crossing the Narew', place: PLACE, date: DATE, unit: 'XIX Army Corps, infantry and engineers',
      paragraphs: [
        'Germany has invaded Poland. Your corps is to cross the Narew at Wizna and drive on far behind Warsaw, to cut off the Polish armies.',
        'The bridge is gone. The first of you have crossed in rubber boats and are lying under the flood bank. Engineers will lay a floating bridge as soon as the bank is safe.',
        'A small Polish garrison is in the bunkers on the hill. They have hardly any guns that can stop a tank, and they are not leaving.',
      ],
      orders: [
        'Take the causeway, then the bunkers one after another, up to Strękowa Góra.',
        'Go round the bunkers through the gullies. The doors are at the back.',
        'Expect the Poles to come back for what you have taken. Hold it until they stop.',
        'If time or reinforcements run out, the attack has failed.',
      ],
    },
  },

  // Scenes at the start of the German mission. See events.js for the kinds.
  opening: [[2, 'barrage', { seconds: 12 }, ['Artillery is firing on the Polish line', 'Get over the flood bank and go in behind the shells.', 'info']]],
  // `before` runs in the pause that leads up to the attack.
  // line, flank and the rest are explained in mokra.js.
  waves: [
    { clock: '7 September, evening', title: 'First crossing', text: 'Boats on the river. Shoot before they land.', lull: 22 },
    { clock: '8 September', title: 'Second crossing', text: 'More boats are coming, and men are landing further along the bank.', flank: 'left',
      before: [[7, 'barrage', { seconds: 13, rate: 1.3 }, ['Guns on the far bank', 'Get into a trench or a bunker.', 'warning']]] },
    { clock: '9 September, morning', title: 'Attack on Kurpiki', text: 'They have a bridge. Trucks are bringing infantry straight to the hill.', line: 0.25, lull: 42, fallback: 'The river bank cannot be held any longer.',
      before: [[5, 'bridge', { seconds: 20 }, BRIDGE], [16, 'bombers', { seconds: 15 }, ['Leaflets, then dive bombers', 'They asked us to give up. Nobody did. Take cover.', 'warning']], [30, 'armour', { id: 'sdkfz222', road: 'car', seconds: 50, texts: CAR }, ['An armoured car', 'It has come over the bridge and is driving up the road. One grenade stops it.', 'warning']]] },
    { clock: '9 September, midday', title: 'Attack through the gullies', text: 'They are working their way round the bunker.', line: 0.25, flank: 'right',
      before: [[20, 'tank', { texts: TANK }, COMING]] },
    { clock: '9 September, 18:00', title: 'Attack on the hill', text: 'The trenches are given up. Only the bunkers are still firing.', line: 0.5, fallback: 'Tanks have broken through beside the bunkers.',
      before: [[8, 'barrage', { seconds: 15, rate: 1.5 }, ['Heavy shelling', 'They are firing at the bunkers one by one. Take cover.', 'warning']], [27, 'tank', { texts: TANK }, COMING]] },
    { clock: '10 September, 11:00', title: 'The last attack', text: 'Engineers, tanks and infantry are coming up together. Hold Strękowa Góra.', line: 0.75, lull: 38, fallback: 'One bunker after another has fallen silent.',
      before: [[9, 'barrage', { seconds: 16, rate: 1.7 }, ['The heaviest shelling so far', 'Take cover.', 'warning']], [29, 'tank', { texts: TANK }, COMING]] },
  ],
  // Scenes on the German side when a place is firmly taken, listed by the number of the next one.
  advance: {
    1: [[5, 'bridge', { seconds: 18 }, ['The bridge is going up', 'Engineers are laying it over the Narew. Trucks can follow you now.', 'good']], [16, 'barrage', { seconds: 10, by: 'poland' }, ['Polish artillery', 'Their few guns are firing at the crossing. Get away from the river.', 'warning']], [27, 'armour', { id: 'sdkfz222', road: 'car', seconds: 50, texts: CAR }, ['An armoured car has come over', 'It is driving ahead up the road.', 'info']]],
    2: [[6, 'tank', { texts: TANK }, ['A tank has come over the bridge', 'Go up the hill with it.', 'info']]],
    3: [[7, 'bombers', { seconds: 14 }, ['Dive bombers', 'They are bombing the bunkers ahead. Keep your distance.', 'info']]],
    4: [[7, 'barrage', { seconds: 14, rate: 1.4 }, ['The guns are firing on Strękowa Góra', 'Keep your distance until it stops.', 'info']], [15, 'tank', { texts: TANK }]],
  },
  // Scenes that "hold out" can use.
  shelling: [
    [6, 'barrage', { seconds: 14, rate: 1.4 }, ['Guns on the far bank', 'Get into a trench or a bunker.', 'warning']],
    [6, 'bombers', { seconds: 15 }, ['Dive bombers', 'Get into a trench or a bunker.', 'warning']],
    [6, 'tank', { texts: TANK }, COMING],
  ],

  reasons: {
    defended: 'The last bunker is still firing, and the road past the hill is closed.',
    railwayLost: 'Strękowa Góra has fallen and the way to the east is open.',
    polandSpent: 'There is nobody left to hold the bunkers.',
    captured: 'Strękowa Góra has been taken.',
    germanySpent: 'The attack has cost too many men and has been called off.',
    timeOut: 'The attack has stalled in front of the bunkers. The corps is losing time.',
  },
  history:
    'What happened: the small garrison held up the German XIX Army Corps from 7 to 10 September 1939. Polish accounts speak of 720 men, some historians of no more than 360, against about 41,000. ' +
    'Tanks broke through between the bunkers on the evening of 9 September. The last ones, at Strękowa Góra, stopped firing around midday on the 10th. ' +
    'Captain Władysław Raginis told his men to lay down their arms. He had sworn not to give up his post, and he died there. ' +
    'How many fell on each side is not known for certain. In Poland the battle is called the Polish Thermopylae.',
};
