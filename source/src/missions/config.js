// Balance numbers. Times in seconds.
export const MAX_SOLDIERS = 23;      // hard cap on live soldiers, both sides together, player not counted
export const LULL = 34;              // pause between attacks on the defend mission
export const FIRST_CONTACT = 12;     // time to look around before the first attack
export const RESUME_LULL = 15;       // the same, when starting again from a checkpoint
export const COUNTER_TIME = 60;      // how long a place must be held after it is taken
export const CAPTURE_TIME = 18;      // one soldier's worth of advantage
export const RETAKE_FROM = 30;       // a Polish attack on a lost place lasts at least this long
export const MAX_ADVANTAGE = 3;      // more soldiers than this do not speed a capture up
export const PLAYER_WEIGHT = 2;      // the player counts as this many soldiers in a capture area
export const SPAWN_GAP = 1.2;        // between single reinforcements
export const SAFE_SPAWN_DISTANCE = 30;
export const STRAGGLERS = 2;         // an attack is beaten when this few are left
export const FLANKERS = 0.4;          // share of the attackers who go round one side
export const FIRE_SUPPORT = 55;       // how long machine gunners fire from a distance before they go in too
export const SQUAD = 3;               // men who follow the player
export const SQUAD_WAIT = 12;         // before somebody takes a fallen man's place
export const CIVILIAN_LIMIT = 4;     // the mission is lost when the player has killed this many

export const RIFLES = {
  germany: [['kar98k', 0.7], ['mp38', 0.15], ['mg34', 0.15]],
  poland: [['wz29', 0.8], ['wz28', 0.2]],
};

// The numbers below are for normal. The soldiers themselves also get better or worse, see ai/config.js.
const LEVELS = {
  easy: { size: 0.8, alive: -1, tickets: 1.2, reserve: 0.8, allies: 0, time: 1.2 },
  normal: { size: 1, alive: 0, tickets: 1, reserve: 1, allies: 0, time: 1 },
  hard: { size: 0.95, alive: 0, tickets: 1.05, reserve: 0.95, allies: 1, time: 0.95 },
};
const level = (id) => LEVELS[id] || LEVELS.normal;

// Poland. tickets: men in reserve at the start, relief: how many join after each attack, allies: friendly soldiers alive at once.
// attacks: [men in the attack, how many of them at once, time limit].
export function defendRules({ tickets, relief, allies = 9, attacks }, difficulty) {
  const k = level(difficulty);
  return {
    tickets: Math.round(tickets * k.tickets), relief: Math.round(relief * k.tickets), allies: allies + k.allies,
    waves: attacks.map(([size, alive, time]) => ({ size: Math.round(size * k.size), alive: alive + k.alive, time })),
  };
}

// Germany. For each place to take: garrison (Poles there at the start), enemies (Poles alive at once), reserve (Poles who come up later),
// counter (men in a counterattack), time to take it, hold: how long a counterattack lasts. counters: after which places the Poles come back, counted from 0 (-1 is the last).
export function invadeRules({ tickets, relief, allies = 10, garrison, enemies, reserve, counter, time, hold, counters }, difficulty) {
  const k = level(difficulty);
  return {
    tickets: Math.round(tickets * k.tickets), relief: Math.round(relief * k.tickets), allies: allies + k.allies, garrison: garrison + k.alive,
    enemies: enemies + k.alive, reserve: Math.round(reserve * k.reserve), counter, time: Math.round(time * k.time), hold, counters,
  };
}

// "Hold out": attacks without end, each a little harder than the last.
export function endlessWave(n, difficulty) {
  const k = level(difficulty);
  return { size: Math.round(Math.min(60, 11 + n * 3) * k.size), alive: Math.min(16, Math.round(7 + n * 0.9)) + (n < 4 ? k.alive : 0), time: 170 };
}
// Fewer friends and fewer fresh men as time goes on, so that the player's own shooting decides how long it lasts.
export const ENDLESS = { tickets: 30, relief: (n) => Math.max(0, 7 - n), allies: (n) => Math.max(5, 9 - Math.floor(n / 2)) };
