import { DEFEND, INVADE } from './config.js';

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
      'Repel three German attacks.',
      'Lost ground can be retaken, above all in the pauses between attacks.',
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
      'Take the forward position, then the village, then the railway crossing.',
      'Expect a counterattack once the village is taken.',
      'If time or reinforcements run out, the attack has failed.',
    ],
  },
};

// Shown on the end screen under the result, whichever side was played.
const HISTORY =
  'What happened: the brigade held at Mokra through 1 September 1939 against repeated attacks. It withdrew that night because German forces had taken Kłobuck on its flank. ' +
  'About 200 Polish soldiers were killed and 300 wounded. German losses are usually put at about 800 killed, wounded, missing or captured, and accounts of the vehicles lost differ. ' +
  'German units also destroyed the nearby villages of Krzepice and Starokrzepice and drove out the people who lived there.';

const WAVES = [
  { clock: '06:30', title: 'Reconnaissance attack', text: 'Motorcycle troops and infantry are testing the forward positions.' },
  { clock: '10:00', title: 'Second attack', text: 'A stronger force is moving on the village.' },
  { clock: '15:00', title: 'Main attack', text: 'The largest attack of the day has begun. Hold the railway.' },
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
  briefings: BRIEFINGS, history: HISTORY, waves: WAVES, reasons: REASONS, defend: DEFEND, invade: INVADE,
};
