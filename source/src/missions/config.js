// Balance numbers. Times in seconds.
// allies: friendly soldiers alive at once, not counting the player. enemies: the same for the other side.
export const DEFEND = {
  easy:   { tickets: 45, allies: 9, waves: [{ size: 8,  alive: 6,  time: 150 }, { size: 14, alive: 8,  time: 210 }, { size: 20, alive: 10, time: 270 }] },
  normal: { tickets: 38, allies: 9, waves: [{ size: 10, alive: 7,  time: 150 }, { size: 18, alive: 9,  time: 210 }, { size: 26, alive: 11, time: 270 }] },
  hard:   { tickets: 40, allies: 10, waves: [{ size: 10, alive: 7,  time: 150 }, { size: 17, alive: 8,  time: 210 }, { size: 24, alive: 10, time: 270 }] },
};
export const INVADE = {
  easy:   { tickets: 45, allies: 10, garrison: 5, enemies: 7,  reserve: 26, counter: 5, time: [210, 240, 270] },
  normal: { tickets: 45, allies: 10,  garrison: 6, enemies: 9,  reserve: 32, counter: 5, time: [180, 210, 240] },
  hard:   { tickets: 48, allies: 11, garrison: 5, enemies: 7,  reserve: 30, counter: 4, time: [180, 210, 240] },
};
export const MAX_SOLDIERS = 23;      // hard cap on live soldiers, both sides together, player not counted
export const LULL = 25;              // pause between attacks on the defend mission
export const FIRST_CONTACT = 12;     // time to look around before the first attack
export const COUNTER_TIME = 60;      // how long the village must be held after it is taken
export const CAPTURE_TIME = 16;      // one soldier's worth of advantage
export const MAX_ADVANTAGE = 3;      // more soldiers than this do not speed a capture up
export const PLAYER_WEIGHT = 2;      // the player counts as this many soldiers in a capture area
export const SPAWN_GAP = 1.2;        // between single reinforcements
export const SAFE_SPAWN_DISTANCE = 30;
export const STRAGGLERS = 2;         // an attack is beaten when this few are left

export const RIFLES = {
  germany: [['kar98k', 0.7], ['mp38', 0.15], ['mg34', 0.15]],
  poland: [['wz29', 0.8], ['wz28', 0.2]],
};

// Westerplatte: four attacks, with longer pauses because shelling, dive bombers and the burning train fall in them.
export const WESTERPLATTE_DEFEND = {
  easy:   { tickets: 50, allies: 9, waves: [{ size: 9,  alive: 6,  time: 150, lull: 16 }, { size: 14, alive: 7, time: 190, lull: 26 }, { size: 17, alive: 8,  time: 210, lull: 40 }, { size: 24, alive: 10, time: 290, lull: 28 }] },
  normal: { tickets: 45, allies: 9, waves: [{ size: 12, alive: 7,  time: 150, lull: 16 }, { size: 18, alive: 8, time: 190, lull: 26 }, { size: 22, alive: 9,  time: 210, lull: 40 }, { size: 30, alive: 11, time: 290, lull: 28 }] },
  hard:   { tickets: 46, allies: 10, waves: [{ size: 12, alive: 7, time: 150, lull: 16 }, { size: 18, alive: 8, time: 190, lull: 26 }, { size: 22, alive: 9,  time: 210, lull: 40 }, { size: 28, alive: 10, time: 290, lull: 28 }] },
};
export const WESTERPLATTE_INVADE = {
  easy:   { tickets: 45, allies: 10, garrison: 7, enemies: 8,  reserve: 32, counter: 6, time: [220, 250, 280] },
  normal: { tickets: 49, allies: 10, garrison: 8, enemies: 10, reserve: 36, counter: 6, time: [210, 240, 270] },
  hard:   { tickets: 48, allies: 11, garrison: 8, enemies: 10, reserve: 40, counter: 6, time: [200, 230, 260] },
};

// Warsaw: four attacks through the streets. Short sight lines, so the fighting is close.
export const WARSAW_DEFEND = {
  easy:   { tickets: 56, allies: 9, waves: [{ size: 9,  alive: 6,  time: 170, lull: 16 }, { size: 14, alive: 7, time: 200, lull: 26 }, { size: 17, alive: 8,  time: 220, lull: 27 }, { size: 24, alive: 10, time: 290, lull: 28 }] },
  normal: { tickets: 54, allies: 9, waves: [{ size: 12, alive: 7,  time: 170, lull: 16 }, { size: 18, alive: 8, time: 200, lull: 26 }, { size: 22, alive: 9,  time: 220, lull: 27 }, { size: 30, alive: 11, time: 290, lull: 28 }] },
  hard:   { tickets: 54, allies: 10, waves: [{ size: 12, alive: 7, time: 170, lull: 16 }, { size: 18, alive: 8, time: 200, lull: 26 }, { size: 22, alive: 9,  time: 220, lull: 27 }, { size: 28, alive: 10, time: 290, lull: 28 }] },
};
export const WARSAW_INVADE = {
  easy:   { tickets: 58, allies: 10, garrison: 8, enemies: 9,  reserve: 36, counter: 6, time: [230, 260, 290] },
  normal: { tickets: 66, allies: 10, garrison: 9, enemies: 9,  reserve: 38, counter: 6, time: [220, 250, 280] },
  hard:   { tickets: 60, allies: 11, garrison: 9, enemies: 10, reserve: 46, counter: 6, time: [210, 240, 270] },
};
export const CIVILIAN_LIMIT = 4;     // the mission is lost when the player has killed this many
