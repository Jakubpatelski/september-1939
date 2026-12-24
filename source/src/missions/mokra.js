// Player-facing text and rules for the Battle of Mokra, 1 September 1939.
// Sources and simplifications are listed in NOTES.md.

const PLACE = 'Mokra, north of Kłobuck, Poland';
const DATE = '1 September 1939';

const BRIEFINGS = {
  poland: {
    title: 'Hold the Line at Mokra',
    place: PLACE,
    date: DATE,
    unit: 'Wołyńska Cavalry Brigade, fighting dismounted',
    paragraphs: [
      'Germany attacked Poland early this morning without declaring war. The 4th Panzer Division is advancing on Mokra, a farming village in front of the woods and the railway line.',
      'The Wołyńska Cavalry Brigade under Colonel Julian Filipowicz holds this sector. The horses are in the rear and the uhlans are fighting on foot, as they were trained to do.',
      'Hold the forward positions for as long as you can. You may fall back through the village, but the railway embankment is the main line and must not be lost.',
    ],
    orders: [
      'Hold through the whole day: five German attacks and one counterattack of your own.',
      'The line will be pulled back during the day. Fall back when you are told to.',
      'Look for extra orders on the map. Each one makes the next minutes easier.',
      'If the railway falls or the reserves run out, the line is broken.',
    ],
  },
  germany: {
    title: 'The Attack on Mokra',
    place: PLACE,
    date: DATE,
    unit: 'Motorised infantry, 4th Panzer Division',
    paragraphs: [
      'Germany has invaded Poland without a declaration of war. The 4th Panzer Division has been ordered through Mokra as part of the drive by Army Group South towards Warsaw.',
      'Polish cavalry of the Wołyńska Brigade is dug in on foot around the village, with anti-tank guns and artillery behind the railway. They are defending their own country and are not expected to give way easily.',
      'On the day, repeated attacks here failed with heavy losses. This mission puts you in that attack.',
    ],
    orders: [
      'Fight your way from the windmill over the stream and through the village to the railway crossing.',
      'Expect the Poles to come back for what you have taken. Hold it until they stop.',
      'Look for extra orders on the map. Each one makes the next minutes easier.',
      'If time or reinforcements run out, the attack has failed.',
    ],
  },
};

// Shown on the end screen under the result, whichever side was played.
const HISTORY =
  'What happened: the brigade held at Mokra through 1 September 1939 against repeated attacks. It withdrew that night because German forces had taken Kłobuck on its flank. ' +
  'About 200 Polish soldiers were killed and 300 wounded. German losses are usually put at about 800 killed, wounded, missing or captured, and accounts of the vehicles lost differ. ' +
  'German units also destroyed the nearby villages of Krzepice and Starokrzepice and drove out the people who lived there.';

// Numbers are explained in config.js. One entry in `attacks` for each entry in WAVES.
const DEFEND = { tickets: 36, relief: 7, attacks: [[12, 7, 170], [17, 8, 200], [20, 9, 220], [14, 8, 0], [22, 9, 230], [30, 11, 300]] };
const INVADE = { tickets: 60, relief: 14, garrison: 6, enemies: 9, reserve: 18, counter: 6, time: 230, hold: 70, counters: [1, 3, -1] };

const CAR = { short: 'armoured car', good: 'It is burning at the edge of the field.' }, TKS = { short: 'tankette', good: 'The way through the village is open.', lost: 'It was only a small one, with thin armour.' };
const CAR_COMING = ['An armoured car', 'It is coming along the field track on the right. One grenade stops it.', 'warning'];
const COMING = ['A tank is coming', 'Two grenades will stop it. Stay out of its sight.', 'warning'];
const TANK = { good: 'It is burning in front of the Polish line.', bad: 'A Polish anti-tank gun has hit it. Go on without it.' };

// line: how far the defence has been pulled back, from 0 (first place) to 1 (the last). flank: they come round one side.
// retake: the Poles attack and win back this many places. `before` runs in the pause that leads up to the attack.
const WAVES = [
  { clock: '06:30', title: 'Reconnaissance attack', text: 'Motorcycle troops and infantry are testing the forward positions.',
    before: [[0.5, 'bikes', { count: 3 }, ['Motorcycles', 'Three men on each. Shoot before they get off.', 'warning']]] },
  { clock: '08:00', title: 'Second attack', text: 'They are back with more men and are trying to get past you.', flank: 'right',
    before: [[8, 'bombers', { seconds: 14 }, ['Dive bombers', 'Get into a trench or a house.', 'warning']], [16, 'armour', { id: 'sdkfz222', road: 'car', seconds: 50, texts: CAR }, CAR_COMING]] },
  { clock: '10:15', title: 'Attack from the woods', text: 'Tanks and infantry have broken through the trees.', line: 0.25, flank: 'left',
    fallback: 'The first position cannot be held any longer.', before: [[24, 'tank', { texts: TANK }, COMING]] },
  { clock: 'About 11:00', title: 'Counterattack', goal: 'Counterattack: take back the lost position', text: 'Dismounted uhlans are going forward. Go with them.', line: 0.5, retake: 1, lull: 22,
    fallback: 'German tanks are through on the flank.',
    before: [[4, 'armour', { id: 'tks', road: 'tksA', seconds: 80, texts: TKS }, ['Polish tankettes', 'Two TKS of the 21st Armoured Unit are coming through the village. Go forward with them.', 'good']], [8, 'armour', { id: 'tks', road: 'tksB', seconds: 80, texts: TKS }]] },
  { clock: '12:15', title: 'Midday attack', text: 'About a hundred tanks have been counted in front of Mokra. Their infantry is coming at you.', line: 0.5,
    before: [[8, 'barrage', { seconds: 14, rate: 1.3 }, ['Shelling', 'Houses are burning. Take cover.', 'warning']], [26, 'tank', { texts: TANK }, COMING]] },
  { clock: '15:00', title: 'Main attack', text: 'The largest attack of the day has begun. Hold the railway.', line: 0.75, lull: 38,
    fallback: 'The village is in flames.',
    before: [[10, 'barrage', { seconds: 16, rate: 1.6 }, ['The heaviest shelling so far', 'Take cover.', 'warning']], [22, 'armour', { id: 'tks', road: 'village', seconds: 70, texts: TKS }, ['The tankettes are back', 'Colonel Filipowicz has sent them into the village once more.', 'good']], [30, 'tank', { texts: TANK }, COMING]] },
];
// Scenes at the start of the German mission, and those that "hold out" can use.
const OPENING = [[2, 'barrage', { seconds: 12 }, ['Artillery is firing on the Polish line', 'Go in behind the shells.', 'info']], [6, 'tank', { texts: TANK }], [9, 'bikes', { count: 1, from: 2 }, ['Motorcycle troops', 'They are going in on your left.', 'info']]];
// Scenes on the German side when a place is firmly taken, listed by the number of the next one.
const ADVANCE = {
  1: [[7, 'barrage', { seconds: 11, by: 'poland' }, ['Polish artillery', 'Their guns behind the railway have found you. Take cover.', 'warning']]],
  2: [[6, 'tank', { texts: TANK }, ['A tank is coming up', 'Go forward with it.', 'info']]],
  3: [[7, 'bombers', { seconds: 14 }, ['Dive bombers', 'They are bombing the village ahead. Keep your distance.', 'info']], [14, 'armour', { id: 'tks', road: 'village', seconds: 60, texts: TKS }, ['Polish tankettes', 'They are coming through the village. A grenade stops one.', 'warning']], [18, 'armour', { id: 'tks', road: 'village', short: 12, seconds: 60, texts: TKS }]],
  4: [[7, 'barrage', { seconds: 13, rate: 1.3, by: 'poland' }, ['The armoured train Śmiały', 'It is shelling you from the railway line. Take cover.', 'warning']], [16, 'tank', { texts: TANK }]],
};
const SHELLING = [
  [6, 'barrage', { seconds: 13, rate: 1.3 }, ['Shelling', 'Take cover.', 'warning']],
  [6, 'bombers', { seconds: 14 }, ['Dive bombers', 'Get into a trench or a house.', 'warning']],
  [10, 'armour', { id: 'sdkfz222', road: 'car', seconds: 50, texts: CAR }, CAR_COMING],
];

const REASONS = {
  defended: 'The attacks have been repelled and the railway is still in Polish hands.',
  railwayLost: 'The railway embankment has fallen and the line is broken.',
  polandSpent: 'The brigade has no reserves left to hold the line.',
  captured: 'The railway crossing has been taken.',
  germanySpent: 'The attacking force has taken too many losses to go on.',
  timeOut: 'The attack has stalled and has been called off.',
};

export const MOKRA = {
  id: 'mokra', name: 'Mokra', place: 'Mokra, Poland', date: DATE,
  sides: { poland: 'Defend. Hold the village and the railway.', germany: 'Invade. Take the village, then the railway.' },
  briefings: BRIEFINGS, history: HISTORY, waves: WAVES, opening: OPENING, advance: ADVANCE, shelling: SHELLING, reasons: REASONS, defend: DEFEND, invade: INVADE,
};
