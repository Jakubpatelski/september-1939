// The battlefield in use. Every map file imports its data from here; useLayout() swaps it for another battle's.
// These are live bindings: read them inside functions, not into module constants (HALF, half the side of the map, differs between maps).
import * as mokra from './layouts/mokra.js';
import * as westerplatte from './layouts/westerplatte.js';
import * as warsaw from './layouts/warsaw.js';
import * as wizna from './layouts/wizna.js';

export const LAYOUTS = { mokra, westerplatte, warsaw, wizna };
export let NAME, SIGNS, HALF, OBJECTIVES, ROADS, EMBANKMENT, TRENCH_SLOPE, TRENCHES, CRATERS, BUILDINGS, WALLS, PROPS, VEHICLES, TRAIN, TREES, ORCHARD, WOODS, WINDMILL, SPAWNS, PHASE_SPAWNS;
// LAND is the ground's shape and cover. Optional: extra scenery, closed-off strips, and a water level.
// CITY = streets instead of fields and woods, SURFACES = extra materials, MOOD = own light and sky, CIVILIANS = where people hide, SIGNPOST = place of the village name board,
// FRINGE(x, z, random) = which tree stands at a place beyond the edge, or null for none (otherwise mostly pines all round),
// STREAM = its middle line and half width (for the small map), PLANTS = areas of standing plants [{ kind, r, density }], FOREST = fields and forest all the way to the horizon.
export let LAND, DRESS, BLOCKS, WATER, NORTH, SCENE, CITY, SURFACES, MOOD, CIVILIANS, SIGNPOST, STREAM, PLANTS, FOREST, FRINGE;

export function useLayout(id) {
  ({ NAME, SIGNS, HALF, OBJECTIVES, ROADS, EMBANKMENT, TRENCH_SLOPE, TRENCHES, CRATERS, BUILDINGS, WALLS, PROPS, VEHICLES, TRAIN, TREES, ORCHARD, WOODS, WINDMILL, SPAWNS, PHASE_SPAWNS,
    LAND, DRESS = null, BLOCKS = [], WATER = null, NORTH = [0, -1], SCENE = null, CITY = false, SURFACES = null, MOOD = null, CIVILIANS = null, SIGNPOST = null, STREAM = null, PLANTS = [], FOREST = false, FRINGE = null } = LAYOUTS[id]);
}
useLayout('mokra');
