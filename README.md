# September 1939

A first-person shooter for the browser, set at the Battle of Mokra on 1 September 1939. Play as Poland and defend the village, or as Germany and attack it.

**Play:** https://jakubpatelski.github.io/september-1939/

![Screenshot](screenshot.jpg)

- `index.html` is the finished game in one file. GitHub Pages serves it.
- The game opens with a short film about September 1939, one soldier's story and the victims of Nazi Germany, told with historical photographs. It can be skipped. Photo sources are in `source/src/intro/README.md`.
- `source/` is the code it is built from. To rebuild, run this from a folder where esbuild is installed (`npm i esbuild`): `node source/tools/build.mjs index.html`

Uses [three.js](https://threejs.org) (MIT licence, see `source/vendor/LICENSE`), surfaces, plants and sky from [Poly Haven](https://polyhaven.com) (CC0), and the fonts Poltawski Nowy, Staatliches and Sofia Sans Semi Condensed (SIL Open Font License 1.1).
