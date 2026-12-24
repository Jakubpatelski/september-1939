// Player-facing text and rules for Ankenes near Narvik, 28 and 29 May 1940. Sources are listed in NOTES.md.

const PLACE = 'Ankenes, near Narvik, Norway';
const DATE = '28 and 29 May 1940';

export const ANKENES = {
  id: 'ankenes', name: 'Ankenes', place: PLACE, date: DATE, attacker: 'poland',
  sides: { poland: 'Attack. Take the hill, and go down to the fjord.' },
  startForward: true,
  // Numbers are explained in config.js.
  invade: { tickets: 48, relief: 10, garrison: 9, enemies: 11, reserve: 30, counter: 8, time: 260, hold: 70, counters: [0, 1, 3] },

  briefings: {
    poland: {
      title: 'The Sun at Midnight', place: PLACE, date: DATE, unit: 'Podhale Rifle Brigade, 2nd Battalion',
      paragraphs: [
        'Poland is occupied, but its army has gathered again in France. In April 1940 Germany invaded Norway, and a brigade of Polish highland riflemen was shipped north to help.',
        'Above the Arctic Circle lies Narvik, the port from which Swedish iron ore goes to Germany. Norwegians, French, British and Poles have closed in on it for weeks, through snow and over bare rock.',
        'Tonight the French and the Norwegians cross the fjord to take the town. Your part is the peninsula opposite: Ankenes and the pier of Nyborg. German mountain troops hold the hill above them.',
      ],
      orders: [
        'Take the snow saddle and Hill 295, then go down through the birches to the village and the pier.',
        'It does not get dark here. Use the rocks, and the beds of the streams on both wings.',
        'On open snow everyone sees you. Do not stop there.',
        'The Germans will try to win the hill back. Hold it until they stop.',
        'If time or reinforcements run out, the attack has failed.',
      ],
    },
  },

  opening: [[2, 'barrage', { seconds: 14, rate: 1.4, by: 'poland' }, ['The guns have opened fire', 'British ships are firing from the fjord as well. Go in behind the shells.', 'info']]],
  waves: [],
  advance: {
    1: [[7, 'barrage', { seconds: 11, rate: 1.2 }, ['Mortars from the hill', 'Get off the snow and behind a rock.', 'warning']]],
    2: [[8, 'barrage', { seconds: 11, by: 'poland' }, ['Our mortars are firing on the slope', 'Keep your distance until it stops.', 'info']]],
    3: [[8, 'barrage', { seconds: 11, rate: 1.1 }, ['Mortars from the shore', 'They are firing at the village road. Stay between the houses.', 'warning']]],
    4: [[6, 'barrage', { seconds: 13, rate: 1.4, by: 'poland' }, ['The Germans are making for their boats', 'Our guns are firing on the shore. The pier is the last place they hold.', 'info']]],
  },
  shelling: [],

  reasons: {
    captured: 'The pier has been taken. The last Germans are crossing the fjord under fire.',
    polandSpent: 'The attack has cost too many men. The hill is still German.',
    timeOut: 'The attack has stalled in the snow and has been called off.',
  },
  history:
    'What happened: the attack began in the night of 28 May 1940. The Poles reached the edge of Ankenes, the Germans struck back and retook Hill 295, and attack after attack on it failed. ' +
    'In the end the German mountain troops ran out of ammunition. They left the hill and crossed the fjord under machine gun fire, with heavy losses. On 29 May the Poles were in Ankenes and Nyborg. ' +
    'Narvik was the first town that the Allies won back from Germany in this war. It did not last: France was collapsing, and by 8 June all Allied troops had been taken away again. ' +
    'The brigade lost 97 dead. Many of them lie in the cemeteries of Narvik and Håkvik.',
};
