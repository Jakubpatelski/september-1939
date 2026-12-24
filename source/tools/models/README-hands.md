# Making the hands again
1. `MH=<makehuman checkout> python3 hands.py <folder>` with kit.json (kit.js as JSON) in the folder: hands.json and hands.webp.
2. Add `frame: { wr: J.wr, fing }` from kit.json to hands.json, then `node thin-hands.mjs hands.json <meshoptimizer/index.js>`: the soldiers' lighter hand.
3. `node pack-hands.mjs kit.js hands.json hands.webp`. Always use the shared kit.js as it is now; the heads are in it too.
4. New or changed gun: write its corners, triangles, draw range, surface kinds and the two hand bones in gun space to guns.json (see the top of grips.py), run `python3 grips.py hands.json guns.json out.json <gun>` and put the numbers into src/models/grips.js.
