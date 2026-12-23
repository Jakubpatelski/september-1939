// The battlefield in use. Every map file imports its data from here; useLayout() swaps it for another battle's.
// These are live bindings: read them inside functions, not into module constants (HALF is the same for every map).
import * as mokra from './layouts/mokra.js';
import * as westerplatte from './layouts/westerplatte.js';
import * as warsaw from './layouts/warsaw.js';

export const LAYOUTS = { mokra, westerplatte, warsaw };
export let NAME, SIGNS, HALF, OBJECTIVES, ROADS, EMBANKMENT, TRENCH_SLOPE, TRENCHES, CRATERS, BUILDINGS, WALLS, PROPS, VEHICLES, TRAIN, TREES, ORCHARD, WOODS, WINDMILL, SPAWNS, PHASE_SPAWNS;
// Optional: own ground shape and cover, extra scenery, closed-off strips, and a water level.
// CITY = streets instead of fields and woods, SURFACES = extra materials, MOOD = own light and sky, CIVILIANS = where people hide.
export let LAND, DRESS, BLOCKS, WATER, NORTH, SCENE, CITY, SURFACES, MOOD, CIVILIANS;

export function useLayout(id) {
  ({ NAME, SIGNS, HALF, OBJECTIVES, ROADS, EMBANKMENT, TRENCH_SLOPE, TRENCHES, CRATERS, BUILDINGS, WALLS, PROPS, VEHICLES, TRAIN, TREES, ORCHARD, WOODS, WINDMILL, SPAWNS, PHASE_SPAWNS,
    LAND = null, DRESS = null, BLOCKS = [], WATER = null, NORTH = [0, -1], SCENE = null, CITY = false, SURFACES = null, MOOD = null, CIVILIANS = null } = LAYOUTS[id]);
}
useLayout('mokra');
