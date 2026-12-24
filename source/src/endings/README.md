# endings: the scenes after a battle
`ui` calls `ctx.endings.play(result, done)` on `game:end`; the result card opens in `done`. Space, Enter, Esc or a click skips.
- `scripts.js`: who stands where, the camera and the timing. Change the scenes here.
- `stage.js`: picks an open, level place near where the battle ended. A map can offer `endingSpots: [Vector3]`, tried first.
- `overlay.js`: film bars, eyelids, subtitles, skip.
- Won: the player's side celebrates. Lost: the player lies on the ground and the other side celebrates. No scene when the player is relieved for killing civilians.
- While a scene is up, core does not update the parts in `HELD` (index.js). `reset()` ends it at once.
- Rule: no straight-armed raised hands, and no party slogans.
- Before a scene, `ctx.fx.tidy()` clears lumps of earth and boards, and in a loss the grass round the fallen player is flattened, so nothing hides them.
