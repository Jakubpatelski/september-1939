// Player-facing text and rules for Monte Cassino, 11 to 18 May 1944. Sources are listed in NOTES.md.

const PLACE = 'Monte Cassino, Italy';
const DATE = '11 to 18 May 1944';

export const CASSINO = {
  id: 'cassino', name: 'Monte Cassino', place: PLACE, date: DATE, attacker: 'poland',
  sides: { poland: 'Attack. Climb the mountain and take the abbey.' },
  startForward: true,
  // Numbers are explained in config.js.
  invade: { tickets: 70, relief: 10, garrison: 9, enemies: 10, reserve: 30, counter: 8, time: 270, hold: 75, counters: [0, 1, 3, -1] },

  briefings: {
    poland: {
      title: 'The Mountain', place: PLACE, date: DATE, unit: '2nd Polish Corps, 5th Kresowa Division',
      paragraphs: [
        'Four and a half years have passed since Poland was occupied. You left through half the world, and now you wear a British helmet and stand in front of the strongest German line in Italy.',
        'The mountain bars the road to Rome. Three great attacks have failed here since January, and bombers have turned the old abbey on the summit into a ruin. German paratroopers hold the cellars and the rocks around it.',
        'This time it is the turn of the Polish corps, under General Władysław Anders. Many of the men come from prisons and camps in Siberia. The road home, they say, leads through this mountain.',
      ],
      orders: [
        'Take Phantom Ridge, Hill 593, Albaneta Farm and the terraces, one after another, up to the abbey.',
        'The guns open up at 23:00 and fire over your heads until morning. Follow the shells.',
        'Use the rocks and the dry stream beds on both wings. There is little other cover.',
        'The paratroopers come back for what they lose. Hold each height until they stop.',
        'If time or reinforcements run out, the attack has failed.',
      ],
    },
  },

  // Scenes at the start. See events.js for the kinds.
  opening: [[2, 'barrage', { seconds: 16, rate: 1.7, by: 'poland' }, ['1,600 guns are firing', 'The whole front has opened up. Go in behind the shells.', 'info']]],
  waves: [],
  // Scenes when a place is firmly taken, listed by the number of the next one.
  advance: {
    1: [[7, 'barrage', { seconds: 13, rate: 1.3 }, ['Mortars on the ridge', 'The Germans have measured every path up here. Keep moving or get behind a rock.', 'warning']]],
    2: [[8, 'barrage', { seconds: 12, by: 'poland' }, ['Our guns are firing on Albaneta', 'Keep your distance until it stops.', 'info']]],
    3: [[8, 'barrage', { seconds: 12, rate: 1.2 }, ['Shells from the abbey side', 'They can see the terraces from up there. Get behind the walls.', 'warning']]],
    4: [[7, 'barrage', { seconds: 15, rate: 1.6, by: 'poland' }, ['18 May. The last climb', 'The guns are firing on the abbey one more time. Then it is up to you.', 'info']]],
  },
  shelling: [],

  reasons: {
    captured: 'The abbey has been taken. A white and red flag is flying over the ruins.',
    polandSpent: 'The attack has cost too many men. The mountain is still German.',
    timeOut: 'The attack has stalled among the rocks and has been called off.',
  },
  history:
    'What happened: the first Polish attack, in the night of 11 May 1944, took the heights and lost them again before evening. The second began on 17 May. ' +
    'That night the German paratroopers left the abbey, because the Allies had broken through beside the mountain and they were about to be cut off. ' +
    'On the morning of 18 May a patrol of the 12th Podolian Lancers climbed into the ruins, found about thirty wounded Germans and raised a flag. ' +
    'Bugler Emil Czech played the Hejnał, the call from Saint Mary\'s Church in Kraków. ' +
    'More than 900 Polish soldiers died in the battle. Their cemetery lies between Hill 593 and the abbey. Rome was free on 4 June.',
};
