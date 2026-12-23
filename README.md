# September 1939

A first-person shooter for the browser, set in September 1939. Play as Poland or Germany at Mokra, Westerplatte or Warsaw.

**Play:** https://jakubpatelski.github.io/september-1939/

![Screenshot](screenshot.jpg)

- `index.html` is the finished game in one file. GitHub Pages serves it.
- The game opens with a short film about September 1939, one soldier's story and the victims of Nazi Germany, told with historical photographs and film footage. It can be skipped. Sources are in `source/src/intro/README.md`.
- `source/` is the code it is built from. To rebuild, run this from a folder where esbuild is installed (`npm i esbuild`): `node source/tools/build.mjs index.html`

The soldiers' voices are computer-generated with Supertonic 3 (OpenRAIL-M licence).

Uses [three.js](https://threejs.org) (MIT licence, see `source/vendor/LICENSE`), surfaces, plants and sky from [Poly Haven](https://polyhaven.com) (CC0), heads and hands from [MakeHuman](http://www.makehumancommunity.org) (CC0), and the fonts Poltawski Nowy and Sofia Sans Semi Condensed (SIL Open Font License 1.1).
