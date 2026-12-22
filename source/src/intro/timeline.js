// Everything that has a time in the film: narration, battle events, length. The sound mix was built from this
// same list (tools/intro), so if a time changes here, the sound file must be built again.
export const LENGTH = 147.5;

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
];

// The film footage: [from, to, second in the footage video, ...captions as [from, to, text]].
export const REEL = [
  [0.5, 25, 0, [1, 15.4, 'German planes attack Poland. Footage from the US Army film “The Nazis Strike”, 1943'],
    [16.2, 24.3, 'Cavalry and German tanks in the campaign of 1939. Footage from “The Nazis Strike”, 1943']],
  [120.6, 135.9, 24.549, [121, 125.7, 'Nuremberg, April 1945: American soldiers blow up the swastika above the Nazi party stadium'], [126.3, 129.7, 'New York celebrates the end of the war in Europe'], [130.3, 135.4, 'Poland in ruins. Footage from “The Nazis Strike”, 1943']],
];

// The photographs: [picture, from, to, start frame, end frame, caption, where a tall picture stands]. A frame is [centre x, centre y, zoom],
// with 0 to 1 across the picture; zoom 1 fills the screen. Every caption says only what the source says.
export const PHOTOS = [
  ['gate', 77.2, 82.2, [0.5, 0.5, 1.0], [0.5, 0.4, 1.12], 'Auschwitz-Birkenau from the inside, photographed after liberation in 1945'],
  ['mokra', 135.2, 999, [0.36, 0.74, 1.12], [0.36, 0.42, 1.12], 'The monument to the battle at Mokra'],
];
