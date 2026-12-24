// Player-facing text and rules for Warsaw, Ochota district, 8 and 9 September 1939. Sources are listed in NOTES.md.

const PLACE = 'Ochota district, Warsaw';
const DATE = '8 and 9 September 1939';

const CAR = { short: 'armoured car', good: 'It is burning in front of the barricade.' }, TP = { short: 'Polish tank', good: 'The way into the square is open.', lost: 'Its crew will not be coming back.' };
const CAR_COMING = ['An armoured car', 'It is coming up Grójecka Street. One grenade stops it.', 'warning'];
const COMING = ['A tank is coming', 'Two grenades will stop it. Stay out of its sight.', 'warning'];
const TANK = { good: 'It is burning in front of the barricade.', bad: 'A Polish field gun covers the street. Go on without it.' };

export const WARSAW = {
  id: 'warsaw', name: 'Warsaw', place: PLACE, date: DATE,
  sides: { poland: 'Defend. Hold the barricades of Ochota.', germany: 'Invade. Fight up Grójecka Street.' },
  startForward: true,
  // Numbers are explained in config.js. One entry in `attacks` for each entry in `waves`.
  defend: { tickets: 48, relief: 8, attacks: [[13, 7, 180], [18, 8, 210], [21, 9, 220], [20, 9, 220], [28, 11, 300], [18, 9, 0]] },
  invade: { tickets: 62, relief: 15, garrison: 9, enemies: 9, reserve: 30, counter: 7, time: 260, hold: 80, counters: [0, 1, -1] },

  briefings: {
    poland: {
      title: 'The Barricades of Ochota', place: PLACE, date: DATE, unit: 'Garrison of Warsaw, infantry',
      paragraphs: [
        'It is the eighth day of the war. German tanks of the 4th Panzer Division have reached the edge of the capital and are driving up Grójecka Street.',
        'Mayor Stefan Starzyński has stayed in the city. At his call, people came out with paving stones, tram cars and furniture and built barricades across the streets.',
        'Many of them are still here, hiding in the yards, shops and cellars behind you. Watch where you shoot.',
      ],
      orders: [
        'Repel five German attacks on 8 and 9 September, then win back the lost barricade.',
        'Do not lose Narutowicz Square. Fall back through the yards if you must.',
        'Grenades can stop a tank. A field gun covers Grójecka Street.',
        'Look for extra orders on the map. Each one makes the next minutes easier.',
        'Check your target. Civilians are hiding here.',
      ],
    },
    germany: {
      title: 'The Attack on Ochota', place: PLACE, date: DATE, unit: '4th Panzer Division, motorised infantry',
      paragraphs: [
        'Germany has invaded Poland, and the 4th Panzer Division has reached Warsaw in eight days. The commander expects to drive into the centre.',
        'The people of the city have blocked the streets with trams and paving stones. Soldiers are firing from the tenements to protect their homes, and families are hiding in the yards and cellars.',
        'On the day, the attack was thrown back and the division lost dozens of tanks. This mission puts you in that attack.',
      ],
      orders: [
        'Take the Opaczewska barricade, then the Kopińska crossing, then Narutowicz Square.',
        'Expect a counterattack at every place you take. Hold it until they stop.',
        'Civilians are hiding in the yards and doorways. They are not targets.',
        'If time or reinforcements run out, the attack has failed.',
      ],
    },
  },

  // Scenes at the start of the German mission. See events.js for the kinds.
  opening: [
    [2, 'barrage', { seconds: 12 }, ['8 September, 17:00', 'Artillery is firing on the barricade. Go in behind the tank.', 'info']],
    [4, 'tank', { texts: TANK }],
  ],
  // `before` runs in the pause that leads up to the attack.
  // line, flank and the rest are explained in mokra.js.
  waves: [
    { clock: '8 September, 17:00', title: 'First attack', text: 'Tanks are coming up Grójecka Street. Trucks are unloading infantry behind them.', lull: 16,
      before: [[4, 'barrage', { seconds: 9 }, ['Shells are falling on Ochota', 'Get behind a wall or into a house.', 'warning']], [9, 'tank', { texts: TANK }, COMING]] },
    { clock: '9 September, 07:30', title: 'Second attack', text: 'They are back with more infantry. Hold the barricade.',
      before: [[7, 'barrage', { seconds: 14, rate: 1.4 }, ['9 September, 07:00. Shelling', 'The guns are clearing a way for the next attack. Take cover.', 'warning']], [20, 'armour', { id: 'sdkfz222', road: 'car', seconds: 50, texts: CAR }, CAR_COMING]] },
    { clock: '9 September, 07:45', title: 'Attack through the yards', text: 'They are working round through the tenements.', flank: 'left',
      before: [[7, 'bombers', { seconds: 16 }, ['Dive bombers over the city', 'Get off the street and into a house.', 'warning']]] },
    { clock: '9 September, 08:30', title: 'Attack on the crossing', text: 'They are over the first barricade and pushing up both sides of the street.', line: 0.5, fallback: 'The first barricade has been broken through.',
      before: [[26, 'tank', { texts: TANK }, COMING]] },
    { clock: '9 September, 09:30', title: 'The last German attack', text: 'Everything they have is coming. Hold on.', line: 0.5,
      before: [[7, 'barrage', { seconds: 15, rate: 1.6 }, ['The heaviest shelling so far', 'Take cover.', 'warning']], [20, 'tank', { texts: TANK }, COMING]] },
    { clock: '9 September, 16:20', title: 'Counterattack', goal: 'Counterattack: win back the barricade', text: 'Fresh companies are attacking along Opaczewska. Take the barricade back.', line: 0.5, retake: 1, lull: 26,
      before: [[2, 'standby', { id: '7tp' }], [4, 'armour', { id: '7tp', road: 'counter', seconds: 150, texts: TP }, ['Polish 7TP tanks', 'One is going forward. Another stands without a crew in Kopińska Street, west of the crossing: press E beside it to drive it.', 'good']]] },
  ],
  // Scenes on the German side when a place is firmly taken, listed by the number of the next one.
  advance: {
    1: [[8, 'barrage', { seconds: 12, by: 'poland' }, ['Polish artillery', 'Guns inside the city are firing on this street. Take cover.', 'warning']]],
    2: [[7, 'bombers', { seconds: 15 }, ['Dive bombers over the city', 'They are bombing the square ahead. Keep your distance.', 'info']], [18, 'armour', { id: '7tp', road: 'square', seconds: 75, texts: TP }, ['A Polish 7TP tank', 'It is guarding the square. Two grenades stop it. Stay out of its sight.', 'warning']]],
  },
  // Scenes that "hold out" can use.
  shelling: [
    [6, 'barrage', { seconds: 14, rate: 1.4 }, ['Shells are falling on Ochota', 'Get behind a wall or into a house.', 'warning']],
    [6, 'bombers', { seconds: 15 }, ['Dive bombers over the city', 'Get off the street and into a house.', 'warning']],
    [6, 'tank', { texts: TANK }, COMING],
    [10, 'armour', { id: 'sdkfz222', road: 'car', seconds: 50, texts: CAR }, CAR_COMING],
  ],

  reasons: {
    defended: 'The barricade is Polish again and the German division is pulling back from Ochota.',
    railwayLost: 'The square has fallen and the road into the city is open.',
    polandSpent: 'There are no men left to hold the barricades.',
    captured: 'Narutowicz Square has been taken.',
    germanySpent: 'The division has taken too many losses to go on.',
    timeOut: 'The attack has stalled in the streets and has been called off.',
    civilians: 'You killed four civilians. You have been relieved and arrested.',
  },
  history:
    'What happened: on 8 and 9 September 1939 soldiers and volunteers stopped the 4th Panzer Division in Ochota and Wola. It lost dozens of tanks, by some counts about 80 of 220. ' +
    'The Germans then surrounded Warsaw and shelled and bombed it for almost three weeks, homes, hospitals and waterworks included. ' +
    'The city gave up on 28 September 1939, with water, food and ammunition running out. About 18,000 civilians had been killed, along with about 5,000 of the soldiers who defended them.',
};
