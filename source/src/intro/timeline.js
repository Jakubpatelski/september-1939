// Everything that has a time in the film: narration, battle events, length. The sound mix was built from this
// same list (tools/intro), so if a time changes here, the sound file must be built again.
export const LENGTH = 158;
export const QUESTION_AT = 144.2;

// [id, start, seconds, subtitle]
export const LINES = [
  ['a1', 3.2, 7.87, 'Before sunrise, on the first of September 1939, Nazi Germany attacks Poland.'],
  ['a2', 11.6, 2.7, 'There is no declaration of war.'],
  ['b1', 16.4, 6.79, 'At the village of Mokra, a Polish cavalry brigade stands in the way of a German tank division.'],
  ['b2', 26.6, 3.78, 'They hold all day. In the night, they have to fall back.'],
  ['c1', 33.8, 4.92, 'On the seventeenth of September, the Soviet Union attacks from the east.'],
  ['c2', 39.5, 6.24, 'After five weeks, the whole country is occupied. But Poland’s government never surrenders.'],
  ['d1', 47.6, 5.27, 'One of Poland’s soldiers is Witold Pilecki, a cavalry officer.'],
  ['d2', 53.5, 7.6, 'In 1940, he lets the Germans arrest him, to find out what is happening inside a new camp.'],
  ['d3', 61.7, 2.06, 'Its name is Auschwitz.'],
  ['d4', 65.0, 5.34, 'He builds a secret resistance there, and smuggles out reports to warn the world.'],
  ['d5', 71.0, 3.03, 'After two and a half years, he escapes.'],
  ['e1', 77.6, 5.66, 'In occupied Poland, Nazi Germany builds camps with one purpose. Murder.'],
  ['f1', 89.0, 2.72, 'Every light is one thousand people.'],
  ['f2', 92.8, 7.86, 'Nazi Germany and its helpers murder six million Jews. Almost three million of them are citizens of Poland.'],
  ['f3', 101.8, 3.52, 'More than three million Soviet prisoners of war.'],
  ['f4', 106.2, 3.0, 'One million, eight hundred thousand Poles.'],
  ['f5', 110.2, 6.51, 'At least a quarter of a million Roma. And a quarter of a million people with disabilities.'],
  ['g1', 121.0, 9.04, 'On the eighth of May 1945, Germany surrenders. The war in Europe is over, after almost six years.'],
  ['g2', 130.6, 3.6, 'Around the world, about sixty million people are dead.'],
  ['h1', 137.0, 4.07, 'It began on one quiet morning, in places like this.'],
  ['h2', 141.4, 2.67, 'If you could stand here, on that morning,'],
  ['h3', 144.4, 2.76, 'would you change the course of history?'],
];

// The photographs: [picture, from, to, start frame, end frame, caption, what is above it]. A frame is [centre x, centre y, zoom],
// with 0 to 1 across the picture; zoom 1 fills the screen. Every caption says only what the source says.
export const PHOTOS = [
  ['wielun_air', 0.5, 9.0, [0.5, 0.5, 1.0], [0.52, 0.46, 1.14], 'Wieluń, Poland, after the German bombing of 1 September 1939'],
  ['heinkel', 8.4, 12.2, [0.5, 0.42, 1.0], [0.5, 0.56, 1.08], 'A German bomber over Warsaw, September 1939', 800],
  ['wielun_centre', 11.5, 16.6, [0.46, 0.5, 1.18], [0.54, 0.52, 1.02], 'The centre of Wieluń, 1939'],
  ['train', 16.0, 21.0, [0.5, 0.5, 1.0], [0.52, 0.55, 1.1], 'A car of the armoured train Śmiały, which fought at Mokra'],
  ['infantry', 20.4, 25.9, [0.5, 0.42, 1.02], [0.5, 0.5, 1.16], 'Polish infantry, 1939'],
  ['graves', 25.4, 33.0, [0.5, 0.48, 1.0], [0.7, 0.45, 1.4], 'Miedźno, next to Mokra: graves of soldiers who fell in the battle'],
  ['gate', 77.2, 82.2, [0.5, 0.5, 1.0], [0.5, 0.4, 1.12], 'Auschwitz-Birkenau from the inside, photographed after liberation in 1945'],
  ['keitel', 120.6, 126.4, [0.5, 0.42, 1.0], [0.5, 0.4, 1.1], 'Berlin, 8 May 1945: the German surrender is signed'],
  ['oldtown', 125.8, 136.2, [0.46, 0.5, 1.0], [0.52, 0.48, 1.18], 'The Old Town of Warsaw, 1945'],
  ['mokra', 135.4, 999, [0.5, 0.4, 1.0], [0.5, 0.36, 1.1], 'Mokra: the monument to the battle', 1240],
];
