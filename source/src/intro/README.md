# intro: the opening film
About two and a half minutes, played when the game opens (after a click, so that the browser allows sound) or on `intro:play`.
It ends at the monument in Mokra and opens the menu by itself (`intro:done`). Skipping it goes straight to the menu.

The film uses wartime film footage, photographs and maps, with its own fonts and styles. It shows nothing from the game world and takes nothing from `src/ui`, so changes to the game or its menus don't touch it.

- `timeline.js`: narration lines, footage and photographs with their captions, and all shared times.
- `reel.js`: plays the footage in step with the film. `footage.js`: the clips as one silent MP4, built by `tools/intro/footage.sh`.
- `mokra.js`: the sketch map of the battle.
- `photos.js`: shows the photographs. `pictures.js`: the photographs themselves and all credits, built by `tools/intro/pictures.py`.
- `sheets.js`: titles, map, Pilecki, camps, lights. `fonts.js`: the film's own copy of its fonts.
- `mapdata.js`: Europe in 1939. Coasts and modern outlines from Natural Earth (public domain). The 1939 Polish border and the demarcation line are hand-drawn and approximate. Built by `tools/intro/map.mjs`.
- `sound.js`: the finished mix as MP3. Built by `tools/intro/` (`lines.json` + `say.py` voice, `sfx.mjs` battle sounds from src/fx, `score.py` music and mix). A changed time in timeline.js needs a new mix.
- `intro.time = x` moves the clock by hand and turns the sound off; used for tests and for the video file.
- While active it hides `ctx.ui.root` and puts it back at the end.

## Footage and photographs
All from Wikimedia Commons and all marked public domain there. Captions say no more than the source does.

| In the film | File on Commons | Clips |
|---|---|---|
| Planes, bombs, burning city, cavalry, tanks, city in ruins | Why We Fight- The Nazis Strike.webm (US Army, 1943, National Archives) | 29:01.7, 30:22.3, 30:34, 31:22.3, 34:44.7, 31:31, 28:49, 35:22, 37:45 |
| Nuremberg and New York, 1945 | The War Ends in Europe.webm (United News, 1945, National Archives 38936) | 3:46, 0:24 |
| Wieluń from the air (title card, and until the footage has loaded) | Zniszczenia1939 0.jpg | |
| Pilecki before the war; in Auschwitz | Witold Pilecki in b&w.jpg; Witold Pilecki KL Auschwitz.jpg | |
| Gatehouse of Auschwitz-Birkenau, 1945 (built after Pilecki arrived, so not shown with his arrival) | Bundesarchiv B 285 Bild-04413, KZ Auschwitz, Einfahrt.jpg (Stanisław Mucha) | |
| Monument at Mokra (its inscription names Mokra) | Mokra.jpg | |

"The Nazis Strike" is an American propaganda film that reuses German wartime footage. It is public domain as a US government work; the German parts could still be claimed in some countries. The film doesn't name the towns, so the captions don't either.
The film does not say whose cavalry it shows, or where, so the caption says only "cavalry" and nothing claims it is Mokra. The armoured train Śmiały and the retreat towards Łobodno at night are described in https://en.wikipedia.org/wiki/Battle_of_Mokra . The sketch map is not to scale.

## Facts and sources (checked 22 December 2026)
| In the film | Source |
|---|---|
| 6 million Jews, 3.3 million Soviet prisoners of war, 1.8 million Poles, at least 250,000 Roma (possibly 500,000), 250,000–300,000 people with disabilities; the numbers for the five camps | US Holocaust Memorial Museum, "How many people did the Nazis murder?" https://encyclopedia.ushmm.org/content/en/article/documenting-numbers-of-victims-of-the-holocaust-and-nazi-persecution |
| Almost 3 million Polish Jews | Yad Vashem: 3.3 million before the war, about 380,000 alive at the end, https://yadvashem.org/holocaust/about/fate-of-jews/poland ; Poland's Institute of National Remembrance: 2.7–2.9 million |
| About 60 million dead worldwide, most of them civilians | National WWII Museum: 15 million in battle, 45 million civilians; estimates vary, https://www.nationalww2museum.org/students-teachers/student-resources/research-starters/research-starters-worldwide-deaths-world-war |
| Pilecki: arrest September 1940, reports from October 1940, escape April 1943, Warsaw Uprising, executed May 1948; number 4859 | Auschwitz Museum https://www.auschwitz.org/en/education/e-learning/podcast/story-of-witold-pilecki-co-founder-of-resistance-in-auschwitz/ and Holocaust Memorial Day Trust https://www.hmd.org.uk/resource/witold-pilecki/ |
| Mokra: held all day, withdrew overnight | https://en.wikipedia.org/wiki/Battle_of_Mokra |

The five groups are not everyone: millions of other Soviet civilians and others were killed too. The time of the first attack is disputed (04:40 or 05:40), so the film says "before sunrise".
The camps are shown as places on a map, and with one photograph of the gatehouse. No victims are shown except Pilecki's own camp photograph.
