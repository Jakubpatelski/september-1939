# intro: the opening film
2 min 25 s, played when the game opens (after a click, so that the browser allows sound) or on `intro:play`.
It ends with "Would you change the course of history?" and then emits `intro:done {side?}`. "Yes" preselects Poland; both sides stay open in the menu.

- `timeline.js`: narration lines, shells, shots and all shared times. `film3d.js`: the shots at Mokra, filmed in the game world. `sheets.js`: map, Pilecki, camps, lights.
- `mapdata.js`: Europe in 1939. Coasts and modern outlines from Natural Earth (public domain). The 1939 Polish border and the demarcation line are hand-drawn and approximate. Built by `tools/intro/map.mjs`.
- `sound.js`: the finished mix as MP3. Built by `tools/intro/` (`lines.json` + `say.py` voice, `sfx.mjs` battle sounds from src/fx, `score.py` music and mix). A changed time in timeline.js needs a new mix.
- `intro.time = x` moves the clock by hand and turns the sound off; used for tests and for the video file.
- While active it hides `ctx.ui.root`, dims the sun and hides the wrecks, and puts all of it back at the end.

## Facts and sources (checked 22 December 2026)
| In the film | Source |
|---|---|
| 6 million Jews, 3.3 million Soviet prisoners of war, 1.8 million Poles, at least 250,000 Roma (possibly 500,000), 250,000–300,000 people with disabilities; the numbers for the five camps | US Holocaust Memorial Museum, "How many people did the Nazis murder?" https://encyclopedia.ushmm.org/content/en/article/documenting-numbers-of-victims-of-the-holocaust-and-nazi-persecution |
| Almost 3 million Polish Jews | Yad Vashem: 3.3 million before the war, about 380,000 alive at the end, https://yadvashem.org/holocaust/about/fate-of-jews/poland ; Poland's Institute of National Remembrance: 2.7–2.9 million |
| About 60 million dead worldwide, most of them civilians | National WWII Museum: 15 million in battle, 45 million civilians; estimates vary, https://www.nationalww2museum.org/students-teachers/student-resources/research-starters/research-starters-worldwide-deaths-world-war |
| Pilecki: arrest September 1940, reports from October 1940, escape April 1943, Warsaw Uprising, executed May 1948; number 4859 | Auschwitz Museum https://www.auschwitz.org/en/education/e-learning/podcast/story-of-witold-pilecki-co-founder-of-resistance-in-auschwitz/ and Holocaust Memorial Day Trust https://www.hmd.org.uk/resource/witold-pilecki/ |
| Mokra: held all day, withdrew overnight | https://en.wikipedia.org/wiki/Battle_of_Mokra |

The five groups are not everyone: millions of other Soviet civilians and others were killed too. The time of the first attack is disputed (04:40 or 05:40), so the film says "before sunrise".
The camps are shown only as places on a map, never as a scene.
