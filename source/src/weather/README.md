# weather: rain, snow and night

A battle asks for them in the `MOOD` of its layout. Without these keys nothing is drawn and nobody sees less.

- `weather: { rain, snow, wind, line, falling }`: `rain` and `snow` from 0 to 1, `wind` [x, z] in metres a second. `line`: snow lies only above this height. `falling`: how hard it snows now, if not the same as `snow`. For rain also set the ground's own `wet`, for snow a grey sky: `{ photo: 'skyMist', tint: [.6, .63, .68], haze: 0xaab2ba, sunLight: 2 }`.
- `night: { flares, fires, until, ... }`: the battle begins at night. `flares: { every: [7, 18] }` seconds between two flares, `false` for none; `guns` in it: direction of the gun flashes in radians. `fires: [[x, z, size]]`. `until: 2`: it gets light within 75 seconds once two places are taken. Any key of the light can be given its own night value here, see `NIGHT` in `core/environment.js`. The moon stands where the sun of the day is, so the light is measured once for both.

How it works
- `falling.js`: drops, splashes and flakes, one instanced mesh each, moved on the graphics card. `top.js` draws the map once from above, so they stop at roofs. Fewer on Medium and Low.
- Wet and snowy surfaces, rings in puddles and the light of the flare are in `gfx/air.js`. They use the measured sky (`gfx/skylight.js`), so it stays dry under a roof.
- `flares.js`: one flare burns at a time and takes over the sun light and its shadows (`environment.setFlare`), so it costs nothing extra. `lamps.js` draws the bright points and the gun flashes on the horizon.
- `environment.turn(k)`: 1 night, 0 day.
- `ctx.weather.seen(actor)`: how far away someone can be made out, as a share of a clear day. Darkness, rain and snow lower it; a flare (not in the shade), a fire nearby or the own shots raise it. `ai/brain.js` uses it for everybody. It does not depend on what is drawn.
