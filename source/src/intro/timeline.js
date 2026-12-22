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

// Shells landing: [time, x, z, loudness]
export const SHELLS = [[17.6, 26, 58, 0.6], [20.9, -12, 66, 0.9], [22.3, 9, 78, 0.8], [23.6, -27, 74, 0.8], [25.6, -9, 52, 1], [27.9, 14, 57, 0.8], [29.6, -34, 60, 0.6]];
// The anti-tank hit that sets a tank on fire.
export const TANK_HIT = 26.4;

// Rifle fire from the trench and from the attackers: [time, side, index of the soldier].
export const SHOTS = (() => {
  const out = []; let s = 1939;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 8; i++) for (let t = 18.3 + r() * 2.4; t < 32; t += 2.1 + r() * 1.6) out.push([t, 'poland', i]);
  for (let i = 0; i < 10; i++) for (let t = 20.4 + r() * 3; t < 31; t += 2.4 + r() * 2.6) out.push([t, 'germany', i]);
  return out.sort((a, b) => a[0] - b[0]);
})();
