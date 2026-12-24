// Player-facing text and rules for the Warsaw Uprising in Ochota, August 1944. Sources are listed in NOTES.md.

const PLACE = 'Ochota district, Warsaw';
const DATE = '1 August 1944';
const COMING = ['A German tank', 'It is coming down Grójecka Street. Two grenades will stop it. Stay out of its sight.', 'warning'];
const TANK = { good: 'It is burning in the street.' };

export const RISING = {
  id: 'rising', name: 'Warsaw Uprising', place: PLACE, date: DATE, attacker: 'poland',
  sides: { poland: 'Attack. Win back your own street.' },
  startForward: true,
  // What people had hidden for five years, and what they took from the Germans
  rifles: { poland: [['wz29', 0.5], ['kar98k', 0.22], ['mp38', 0.18], ['wz28', 0.1]] },
  // Numbers are explained in config.js.
  invade: { tickets: 60, relief: 13, garrison: 8, enemies: 9, reserve: 28, counter: 8, time: 260, hold: 80, counters: [0, 1, -1] },

  briefings: {
    poland: {
      title: 'Hour W', place: PLACE, date: DATE, unit: 'Home Army, 4th District, Ochota',
      paragraphs: [
        'Five years ago the barricades of Ochota stopped the German tanks for a day. Since then the city has been ruled by round-ups, executions and hunger. Its Jews were locked into a ghetto and murdered.',
        'All that time an army has been growing in secret. Its soldiers are students, tram drivers, nurses and clerks. They have a white and red band on the sleeve, and only some of them have a gun.',
        'The front has reached the river Vistula. The order has come: Hour W is today at 17:00. Your target is the German police barracks in the student house on Narutowicz Square.',
      ],
      orders: [
        'Take the Opaczewska corner, then the Kopińska crossing, then the student house.',
        'Go through the yards. Machine guns cover the whole of Grójecka Street.',
        'Pick up what the enemy drops. You have few rounds of your own.',
        'The Germans will come back with tanks. Hold what you take until they stop.',
        'Civilians are hiding in the yards. Check your target.',
      ],
    },
  },

  // Scenes at the start. See events.js for the kinds.
  opening: [],
  waves: [],
  // Scenes when a place is firmly taken, listed by the number of the next one.
  advance: {
    1: [[9, 'tank', { texts: TANK }, COMING]],
    2: [[8, 'barrage', { seconds: 12, rate: 1.2 }, ['Mortars', 'The Germans are shelling the streets they have lost. Get inside a house.', 'warning']], [24, 'tank', { texts: TANK }, COMING]],
  },
  shelling: [],

  reasons: {
    captured: 'The student house is in Polish hands. For the first time in five years a white and red flag hangs over the square.',
    polandSpent: 'There are too few left to go on. The survivors are leaving through the yards.',
    timeOut: 'The attack has been stopped by the machine guns. The company has to pull back.',
    civilians: 'You killed four civilians. You have been disarmed and arrested.',
  },
  history:
    'What happened: the attack on the student house failed. Some platoons had two rifles and twenty pistols against machine guns and concrete posts, and most of the men left the city that night. ' +
    'A few hundred stayed and held two blocks in Ochota until 11 August. In those days German units and the RONA brigade, men from Russia in German service, murdered about 10,000 people of the district. ' +
    'The Uprising was meant to last a few days. It lasted 63. When Warsaw gave up on 2 October 1944 about 18,000 insurgents and 150,000 civilians were dead. ' +
    'The Germans drove out everyone who was left, and blew up the city house by house.',
};
