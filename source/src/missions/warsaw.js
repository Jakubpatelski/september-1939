// Player-facing text and rules for Warsaw, Ochota district, 8 and 9 September 1939. Sources are listed in NOTES.md.
import { WARSAW_DEFEND, WARSAW_INVADE } from './config.js';

const PLACE = 'Ochota district, Warsaw';
const DATE = '8 and 9 September 1939';

export const WARSAW = {
  id: 'warsaw', name: 'Warsaw', place: PLACE, date: DATE,
  sides: { poland: 'Defend. Hold the barricades of Ochota.', germany: 'Invade. Fight up Grójecka Street.' },
  startForward: true,
  defend: WARSAW_DEFEND, invade: WARSAW_INVADE,

  briefings: {
    poland: {
      title: 'The Barricades of Ochota', place: PLACE, date: DATE, unit: 'Garrison of Warsaw, infantry',
      paragraphs: [
        'It is the eighth day of the war. German tanks of the 4th Panzer Division have reached the edge of the capital and are driving up Grójecka Street.',
        'Mayor Stefan Starzyński has stayed in the city. At his call, people came out with paving stones, tram cars and furniture and built barricades across the streets.',
        'Many of them are still here, hiding in the yards, shops and cellars behind you. Watch where you shoot.',
      ],
      orders: [
        'Repel four German attacks on 8 and 9 September.',
        'Do not lose Narutowicz Square. Fall back through the yards if you must.',
        'Grenades can stop a tank. A field gun covers Grójecka Street.',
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
        'Expect a counterattack once the crossing is taken.',
        'Civilians are hiding in the yards and doorways. They are not targets.',
        'If time or reinforcements run out, the attack has failed.',
      ],
    },
  },

  // Scenes at the start of the German mission. See events.js for the kinds.
  opening: [
    [2, 'barrage', { seconds: 12 }, ['8 September, 17:00', 'Artillery is firing on the barricade. Go in behind the tank.', 'info']],
    [4, 'tank', {}],
  ],
  // `before` runs in the pause that leads up to the attack.
  waves: [
    { clock: '8 September, 17:00', title: 'First attack', text: 'Tanks are coming up Grójecka Street. Trucks are unloading infantry behind them.',
      before: [[4, 'barrage', { seconds: 9 }, ['Shells are falling on Ochota', 'Get behind a wall or into a house.', 'warning']], [9, 'tank', {}]] },
    { clock: '9 September, 07:30', title: 'Second attack', text: 'They are back with more infantry. Hold the barricade.',
      before: [[7, 'barrage', { seconds: 14, rate: 1.4 }, ['9 September, 07:00. Shelling', 'The guns are clearing a way for the next attack. Take cover.', 'warning']]] },
    { clock: '9 September, 08:30', title: 'Attack through the yards', text: 'They are working round through the tenements on both sides.',
      before: [[7, 'bombers', { seconds: 16 }, ['Dive bombers over the city', 'Get off the street and into a house.', 'warning']]] },
    { clock: '9 September, 09:30', title: 'The last attack', text: 'Everything they have is coming. Hold the square.',
      before: [[7, 'barrage', { seconds: 15, rate: 1.6 }, ['The heaviest shelling so far', 'Take cover.', 'warning']], [16, 'tank', { stop: 58 }]] },
  ],

  reasons: {
    defended: 'The barricades have held and the German division is pulling back from Ochota.',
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
