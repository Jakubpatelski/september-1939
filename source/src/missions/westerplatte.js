// Player-facing text and rules for Westerplatte, 1 to 7 September 1939. Sources are listed in NOTES.md.

const PLACE = 'Westerplatte, Free City of Danzig';
const DATE = '1 to 7 September 1939';

export const WESTERPLATTE = {
  id: 'westerplatte', name: 'Westerplatte', place: PLACE, date: DATE,
  sides: { poland: 'Defend. Hold the depot for seven days.', germany: 'Invade. Break through to the barracks.' },
  startForward: true,
  // Numbers are explained in config.js. One entry in `attacks` for each entry in `waves`.
  defend: { tickets: 45, relief: 8, attacks: [[13, 7, 170], [18, 8, 200], [21, 9, 220], [16, 8, 190], [23, 9, 230], [30, 11, 300]] },
  invade: { tickets: 56, relief: 13, garrison: 7, enemies: 9, reserve: 20, counter: 6, time: 230, hold: 70, counters: [1, 3, -1] },

  briefings: {
    poland: {
      title: 'Seven Days on Westerplatte', place: PLACE, date: DATE, unit: 'Garrison of the Military Transit Depot',
      paragraphs: [
        'About 200 Polish soldiers under Major Henryk Sucharski guard an ammunition depot at the mouth of Danzig harbour. They were ordered to hold for twelve hours.',
        'The German battleship Schleswig-Holstein came into the harbour last week on what was called a courtesy visit. She is moored across the canal, a short distance away, with an assault company of marines ashore.',
        'The outpost called Prom covers the railway gate. Behind it stand the guardhouses, built with hidden machine-gun positions, the munitions magazines and the New Barracks. You may fall back, but the barracks must not be lost.',
      ],
      orders: [
        'Repel six German attacks between 1 and 7 September.',
        'Take cover when the battleship fires or aircraft dive. Buildings and trenches protect you.',
        'The line will be pulled back towards the barracks. Fall back when you are told to.',
        'Look for extra orders on the map. Each one makes the next minutes easier.',
      ],
    },
    germany: {
      title: 'The Assault on Westerplatte', place: PLACE, date: DATE, unit: 'Naval assault company from the battleship Schleswig-Holstein',
      paragraphs: [
        'Germany has begun its invasion of Poland. The guns of the Schleswig-Holstein have blown holes in the wall of the Polish depot, and the assault company has been ordered to take it within minutes.',
        'The Polish garrison has felled trees, strung wire and hidden machine guns in its guardhouses. It is defending a small piece of its own country and was not told that you were coming.',
        'On the day, the first attack was stopped after about an hour with heavy losses. This mission puts you in that attack.',
      ],
      orders: [
        'Take the Prom outpost and Guardhouse No. 1, then push on past the magazines and Guardhouse No. 5 to the New Barracks.',
        'Expect the Poles to come back for what you have taken. Hold it until they stop.',
        'Look for extra orders on the map. Each one makes the next minutes easier.',
        'If time or reinforcements run out, the attack has failed.',
      ],
    },
  },

  // Scenes at the start of the German mission. See events.js for the kinds.
  opening: [[1.5, 'guns', { seconds: 16 }, ['04:48. The battleship opens fire', 'Schleswig-Holstein is shelling the depot at close range.', 'info']]],
  // `before` runs in the pause that leads up to the attack.
  // line, flank and the rest are explained in mokra.js.
  waves: [
    { clock: '1 September, 04:55', title: 'First attack', text: 'Marines are coming through the breaches in the wall.', lull: 16,
      before: [[5.5, 'guns', { seconds: 9 }, ['04:48. The battleship opens fire', 'The shells are breaching the wall. Stay in cover.', 'warning']]] },
    { clock: '1 September, 08:55', title: 'Second attack', text: 'The assault company is trying again with more men.', flank: 'left',
      before: [[7, 'guns', { seconds: 15 }, ['07:40. The battleship fires again', 'Get into a trench or a building.', 'warning']]] },
    { clock: '6 September, 03:00', title: 'Attack through the smoke', text: 'Infantry is advancing behind the fire. Hold the line.', line: 0.25, lull: 42, fallback: 'The outposts are being given up.',
      before: [
        [6, 'bombers', { seconds: 15 }, ['2 September, 18:05. Dive bombers', 'Take cover inside a building or a trench.', 'warning']],
        [28, 'train', {}, ['6 September, 03:00. The burning train', 'They are sending fuel wagons down the siding to burn you out. Keep away from the rails.', 'warning']],
      ] },
    { clock: '6 September, morning', title: 'Probing attack', text: 'Small groups are feeling their way forward through the burnt woods.', line: 0.25, flank: 'right' },
    { clock: '6 September, afternoon', title: 'Fifth attack', text: 'A second burning train has failed as well. Now their infantry is coming.', line: 0.5, fallback: 'The guardhouses are badly damaged.',
      before: [[8, 'barrage', { seconds: 14, rate: 1.3 }, ['Howitzers from the mainland', 'Take cover.', 'warning']]] },
    { clock: '7 September, 04:30', title: 'The last attack', text: 'Everything they have is coming. Hold the barracks.', line: 0.75, lull: 38, fallback: 'The shelling has broken up the line.',
      before: [[9, 'guns', { seconds: 20, rate: 1.5 }, ['7 September, before dawn', 'The heaviest shelling so far. Take cover.', 'warning']]] },
  ],
  // Scenes on the German side when a place is firmly taken, listed by the number of the next one.
  advance: {
    1: [[7, 'guns', { seconds: 12 }, ['The battleship fires again', 'The shells are falling ahead of you. Keep your distance.', 'info']]],
    2: [[7, 'bombers', { seconds: 14 }, ['2 September, 18:05. Dive bombers', 'They are bombing the garrison. Keep your distance.', 'info']]],
    3: [[7, 'train', {}, ['6 September, 03:00. The burning train', 'Fuel wagons are rolling towards the Polish line. Keep away from the rails.', 'warning']]],
    4: [[7, 'barrage', { seconds: 13, rate: 1.3 }, ['Howitzers from the mainland', 'They are firing on the barracks. Keep your distance.', 'info']]],
  },
  // Scenes that "hold out" can use.
  shelling: [
    [6, 'guns', { seconds: 14 }, ['The battleship opens fire', 'Get into a trench or a building.', 'warning']],
    [6, 'bombers', { seconds: 14 }, ['Dive bombers', 'Take cover inside a building or a trench.', 'warning']],
    [6, 'barrage', { seconds: 13, rate: 1.3 }, ['Howitzers from the mainland', 'Take cover.', 'warning']],
  ],

  reasons: {
    defended: 'The garrison has held Westerplatte for seven days.',
    railwayLost: 'The barracks have fallen and the depot is lost.',
    polandSpent: 'The garrison has no men left to hold the depot.',
    captured: 'The barracks have been taken.',
    germanySpent: 'The assault company has taken too many losses to go on.',
    timeOut: 'The attack has stalled in front of the guardhouses and has been called off.',
  },
  history:
    'What happened: the garrison was asked to hold for twelve hours and held for seven days against the battleship, artillery, dive bombers and repeated attacks. ' +
    'With no relief coming, wounded men without proper care and the buildings breaking up, Major Sucharski surrendered on the morning of 7 September 1939. ' +
    'About 15 Polish soldiers were killed. German losses are usually put at about 50 killed and 150 wounded. ' +
    'After the surrender the Germans shot the Polish radio operator, Sergeant Kazimierz Rasiński, who had refused to give up his codes.',
};
