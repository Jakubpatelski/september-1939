# September 1939

A first-person shooter for the browser, set in the Second World War. Play as Poland or Germany at Mokra, Westerplatte, Wizna or Warsaw. Nine story missions, Ankenes (Norway), Tobruk, the Ghetto Uprising, Monte Cassino, Mont Ormel (Normandy), the Warsaw Uprising, Kołobrzeg, Berlin and an invented last mission in the bunker, are played on the Polish side.

**Play:** https://jakubpatelski.github.io/september-1939/

![Screenshot](screenshot.jpg)

- `index.html` and `parts/` are the finished game. GitHub Pages serves them.
- The game opens with a short film about September 1939, one soldier's story and the victims of Nazi Germany, told with historical photographs and film footage. It can be skipped. Sources are in `source/src/intro/README.md`.
- `source/` holds the code of an earlier version.

Voices: the soldiers' and civilians' voices are computer-generated with ElevenLabs (https://elevenlabs.io), recorded on the free plan, so they may not be used commercially. They include strong swearing in Polish and German. Bunker conversation: computer-generated voices, Supertonic 3 by Supertone.

Uses [three.js](https://threejs.org) (MIT licence, see `source/vendor/LICENSE`), surfaces, plants and sky from [Poly Haven](https://polyhaven.com) (CC0), leaves from [ambientCG](https://ambientcg.com) (CC0), heads from the [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars (MIT licence, see `source/tools/models/ROCKETBOX-LICENSE.txt`), hands from [Blender Studio's Human Base Meshes](https://www.blender.org/download/demo-files/) and [MakeHuman](http://www.makehumancommunity.org) (both CC0), map data from [Natural Earth](https://www.naturalearthdata.com) (public domain), and the fonts Poltawski Nowy and Sofia Sans Semi Condensed (SIL Open Font License 1.1).

The mountains on the horizon are drawn from public height data, changed into pictures for this game:

- Ankenes: terrain data © [Kartverket](https://www.kartverket.no), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Monte Cassino: SRTM, U.S. Geological Survey (public domain), and EU-DEM, produced using Copernicus data and information funded by the European Union.
