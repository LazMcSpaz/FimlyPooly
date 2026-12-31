/* townplan.js: town plans (Laz, Dec 2026): where everything in a town stands. The history decides WHAT is there (ledger.js); this decides WHERE.
   plan(town) takes one town's record and gives back a plan in metres, centre (0,0), y down. Games draw it; a small game draws only the
   lowest ranks. SECOND DRAFT, not wired in. It grows a town in the order old towns grew (Laz: study very old European cities):
     1 paths: people walk in from every road and between the places they need; walked ground gets easier, so paths bend and merge
     2 a market where the ways meet: the street itself widens, it is not a drawn square
     3 lanes: wherever a spot is far from any path, someone walks one in; blocks come out in every size
     4 houses: narrow fronts, shoulder to shoulder along the street, oldest nearest the market; gardens behind; later ones fill the backs
     5 the wall last, round what is there; houses strung along the roads stay outside it
     6 the fields round it, and the scars the record holds
   Each step is a file, plan_<step>.js, whose header says what it reads and writes. Runs in a browser.
   Dice: one set, started in plan_ground.js from the town's name. Every step draws from it, so moving a step or a draw changes every town.

   THE PLAN OBJECT P, handed from step to step. Points are [x, y] in metres; a "square" is a number in the walking grid.
     the town    T its record; R the dice; want homes wanted; RAD the town's radius; FAR how far the land is drawn; YEAR now; listed what stands
     ground      waves, rough(x, y) unevenness 0 to 1; seaD(x, y) metres out from the shore, below 0 on land; DEEP how far out stilts go;
                 shallow(p); river its line or null; riverWidth
     grid        N squares on a side; at(square) its middle; idx(p) its square or -1; cost to cross; wet; used 1 path, 2 main road; edge(bearing)
     walking     walk(from, goal, soft, own) finds a way; lay(squares, kind) treads it in; streets { kind, line, w }; bridges
     paths       home the square roads make for; inbound the roads; great the great landmark, greatAt where it stands;
                 kept ground nobody builds a lane on; heart home in metres; market rounds [x, y, radius]
     plots       fronts places a house could face a street; edgeOf(front); shape(...); fits(shape, by) takes the ground; middleOf(shape)
     buildings   buildings; rank the next one to give; homes how many; unplaced no room for them; hideouts syndicates; onSquare in the market
     wall        wall its line; outside(p); noLanding(p) too near a shore outside the wall for a dock; riverGap(p) metres to the water; gates; posterns; towers; inner the smaller wall
     last        fields; scars; patched the stretch of wall mended after a siege; piers;
                 rocks the low stone platforms beside halls over the water */
const { dist } = require('./plan_tools.js');
const { ground } = require('./plan_ground.js');
const { walker } = require('./plan_walk.js');
const { paths } = require('./plan_paths.js');
const { lanes, marketPlace } = require('./plan_lanes.js');
const { plots } = require('./plan_plots.js');
const { places } = require('./plan_places.js');
const { homes } = require('./plan_homes.js');
const { wallAndGates } = require('./plan_gates.js');
const { fieldsAndScars } = require('./plan_fields.js');
const { rocks } = require('./plan_rocks.js');
const ONE_BRIDGE = 16; /* metres: two crossings nearer than this share a bridge */

const STILTS = { from: 0.08, most: 0.85 }; /* the Horaro share of a coastal town that builds stilts, and the most of a town that can stand on them */

function plan(town) {
  const horaro = (town.mix || {}).Horaro || 0;
  const T = { ...town, stilts: town.sea != null && horaro > STILTS.from ? Math.min(STILTS.most, horaro) : 0 };
  const P = ground(T);
  walker(P);
  paths(P);
  lanes(P);
  marketPlace(P);
  plots(P);
  places(P);
  homes(P);
  wallAndGates(P);
  fieldsAndScars(P);
  rocks(P);
  return result(P);
}

/* what the games get */
function result(P) {
  const { T, inner, bridges } = P;
  return {
    name: T.name,
    people: T.people,
    size: T.size,
    radius: P.RAD,
    far: P.FAR,
    river: P.river,
    riverWidth: P.riverWidth,
    walls: T.walls,
    inner: inner && { made: inner.made, ring: inner.ring, runs: inner.runs, gates: inner.gates, guards: inner.guards },
    wall: P.wall,
    wallRuns: P.wallRuns,
    gates: P.inner ? [] : P.gates, /* only a town with an outer wall has these; the inner wall lists its own */
    posterns: P.posterns,
    towers: P.inner ? [] : P.towers,
    patched: P.patched,
    scars: P.scars,
    piers: P.piers,
    rocks: P.rocks, /* low shelves of grown stone against the public buildings of a stilt town */
    stilts: !!T.stilts,
    sea: T.sea ?? null,
    seaD: P.seaD,
    deep: P.DEEP,
    streets: P.streets,
    market: P.market,
    stalls: P.listed.some(x => x.kind === 'market'),
    onSquare: P.onSquare,
    heart: P.heart,
    bridges: bridges.filter((b, i) => bridges.findIndex(c => dist(b, c) < ONE_BRIDGE) === i),
    buildings: P.buildings,
    fields: P.fields,
    homes: P.homes,
    unplaced: P.unplaced,
  };
}
module.exports = { plan };
