// What the soldiers shout: [original words, English subtitle]. Several per situation, so nobody repeats himself.
// Recorded with ElevenLabs (Eleven v4). How: tools/voices/README.md.
// The recordings in voices.js follow this file. After changing words here, run tools/voices (see its README).
export const LINES = {
  // Seeing the enemy
  contact: {
    pl: [['Niemcy idą!', 'The Germans are coming!'], ['Niemcy na wprost!', 'Germans straight ahead!'], ['Tam są! Strzelać!', 'There they are! Shoot!'], ['Pierdoleni Niemcy!', 'Fucking Germans!']],
    de: [['Der Feind kommt!', 'The enemy is coming!'], ['Da sind sie! Schießt!', 'There they are! Shoot!'], ['Polen, direkt vor uns!', 'Poles, right in front of us!'], ['Scheiß Polen!', 'Fucking Poles!']],
  },
  // A new attack begins
  wave: {
    pl: [['Niemcy atakują! Na stanowiska!', 'The Germans are attacking! To your positions!'], ['Idą na nas! Do broni!', 'They are coming at us! To arms!'], ['Bronić się, chłopaki!', 'Defend yourselves, lads!']],
    de: [['Angriff! Vorwärts!', 'Attack! Forward!'], ['Auf, marsch, marsch!', 'Up, move, move!']],
  },
  advance: {
    pl: [['Naprzód! Za mną!', 'Forward! Follow me!'], ['Do ataku!', 'Attack!'], ['Kurwa, na nich!', 'Fucking get them!'], ['Rozkurwimy ich!', 'We will fuck them up!']],
    de: [['Los, los, vorwärts!', 'Go, go, forward!'], ['Mir nach!', 'Follow me!'], ['Macht sie fertig!', 'Finish them!']],
  },
  hold: {
    pl: [['Trzymać pozycje!', 'Hold your positions!'], ['Ani kroku w tył!', 'Not one step back!'], ['Jebać ich!', 'Fuck them!']],
    de: [['Stellung halten!', 'Hold the position!'], ['Keiner geht zurück!', 'Nobody falls back!'], ['Fickt euch!', 'Fuck you!']],
  },
  cover: {
    pl: [['Kryj się!', 'Take cover!'], ['Padnij!', 'Get down!']],
    de: [['Alle in Deckung!', 'Everyone, take cover!'], ['Runter mit euch!', 'Get down, all of you!']],
  },
  pinned: {
    pl: [['Przygwoździli nas!', 'They have us pinned down!'], ['Kurwa mać!', 'Fucking hell!']],
    de: [['Wir liegen fest!', 'We are pinned down!'], ['Verdammte Scheiße!', 'Fucking hell!']],
  },
  grenade: {
    pl: [['Granat! Uważaj!', 'Grenade! Watch out!'], ['Granat! Kryj się!', 'Grenade! Take cover!']],
    de: [['Achtung, Handgranate!', 'Look out, grenade!'], ['Granate! Weg hier!', 'Grenade! Get away!']],
  },
  throwing: {
    pl: [['Rzucam granat!', 'Throwing a grenade!']],
    de: [['Ich werfe eine Handgranate!', 'I am throwing a grenade!']],
  },
  reload: {
    pl: [['Ładuję! Osłaniaj mnie!', 'Reloading! Cover me!']],
    de: [['Ich muss nachladen! Gib mir Deckung!', 'Reloading! Cover me!']],
  },
  wounded: {
    pl: [['Dostałem!', 'I am hit!'], ['Jestem ranny!', 'I am wounded!']],
    de: [['Ich bin getroffen!', 'I am hit!'], ['Ich bin verwundet!', 'I am wounded!']],
  },
  mandown: {
    pl: [['Dostał! Sanitariusz!', 'He is hit! Medic!'], ['Sanitariusz! Szybko!', 'Medic! Quickly!']],
    de: [['Sanitäter! Schnell!', 'Medic! Quickly!'], ['Er ist getroffen! Sanitäter!', 'He is hit! Medic!']],
  },
  kill: {
    pl: [['Mam go!', 'Got him!'], ['Zdychaj, skurwysynu!', 'Die, you son of a bitch!']],
    de: [['Ich hab ihn erwischt!', 'I got him!'], ['Verreck, du Schwein!', 'Die, you pig!']],
  },
  repelled: {
    pl: [['Cofają się! Dobra robota!', 'They are falling back! Good work!']],
    de: [['Zurück! Sammeln!', 'Back! Regroup!']],
  },
  // Poland loses a position
  lost: {
    pl: [['Wycofać się! Do tyłu!', 'Fall back! Get back!']],
    de: [['Stellung genommen! Weiter!', 'Position taken! Keep going!']],
  },
  retaken: {
    pl: [['Odbiliśmy pozycję!', 'We have retaken the position!']],
    de: [['Wir müssen zurück!', 'We have to fall back!']],
  },
  counterattack: {
    pl: [['Kontratak! Naprzód!', 'Counterattack! Forward!']],
    de: [['Gegenangriff! Stellung halten!', 'Counterattack! Hold the position!']],
  },
  reserves: {
    pl: [['Zostało nas niewielu! Trzymać się!', 'There are few of us left! Hold on!']],
    de: [['Wir brauchen Verstärkung!', 'We need reinforcements!']],
  },
  // Westerplatte
  guns: {
    pl: [['Okręt strzela! Kryć się!', 'The ship is firing! Take cover!']],
    de: [['Unser Schiff schießt! In Deckung!', 'Our ship is firing! Take cover!']],
  },
  bombers: {
    pl: [['Bombowce! Kryć się!', 'Bombers! Take cover!']],
    de: [['Unsere Flieger kommen!', 'Our planes are coming!']],
  },
  train: {
    pl: [['Uwaga! Płonący pociąg!', 'Look out! A burning train!']],
    de: [['Weg von den Gleisen!', 'Get away from the tracks!']],
  },
  // Warsaw
  barrage: {
    pl: [['Ostrzał! Kryć się!', 'Shelling! Take cover!']],
    de: [['Unsere Artillerie schießt!', 'Our artillery is firing!']],
  },
  tank: {
    pl: [['Czołg! Uwaga, czołg!', 'Tank! Look out, a tank!'], ['Granaty na czołg!', 'Grenades at the tank!']],
    de: [['Der Panzer kommt! Mir nach!', 'The tank is coming! Follow me!']],
  },
};

// Frightened people sheltering in Warsaw. Polish only; nobody here is a soldier. Asked for with `civilian:voice`.
export const CIVILIANS = {
  scream: [['O Boże!', 'Oh God!'], ['Jezus Maria!', 'Jesus, Mary!'], ['Ratunku!', 'Help!']],
  run: [['Do bramy! Szybko!', 'Into the gateway! Quickly!'], ['Szybko, do piwnicy!', 'Quick, into the cellar!'], ['Uciekajmy stąd!', 'Let us get away from here!']],
  hide: [['Boże, ratuj nas.', 'God, save us.'], ['Nie płacz, już dobrze.', 'Do not cry, it is all right.'], ['Zdrowaś Maryjo, łaski pełna.', 'Hail Mary, full of grace.'], ['Tak się boję.', 'I am so afraid.'], ['Zostań przy mnie.', 'Stay with me.']],
  plane: [['Samoloty! Kryć się!', 'Planes! Take cover!'], ['Znowu lecą!', 'They are coming again!']],
  soldier: [['Uważajcie na siebie, chłopcy!', 'Take care of yourselves, boys!'], ['Niech was Bóg prowadzi!', 'May God guide you!']],
  plead: [['Nie strzelajcie!', 'Do not shoot!'], ['Błagam, nie strzelajcie!', 'I beg you, do not shoot!']],
  death: [['Nie!', 'No!']],
};
