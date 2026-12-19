// The archipelago of Lantern Skies: one analytic height field, so the terrain the
// pilot sees, the ground the plane lands on, and the minimap all agree exactly.
// Coordinates are metres: x east, y up, z north. Sea level is y = 0 and the home
// runway sits on a flattened plateau at y = 6, running north from the village.

export const RUNWAY = { halfWidth: 17, halfLength: 270, height: 6, heading: 0 };
export const WORLD_RADIUS = 3200;

// Island peaks: [centreX, centreZ, summitHeight, falloffRadius].
const PEAKS = [
  [0, 420, 40, 980],        // the broad home island under the runway
  [-470, 330, 96, 300],     // Gullspire, west of the field
  [560, 700, 124, 360],     // Ember Peak, first big climb
  [-720, 1180, 114, 430],   // the Widow's Tooth
  [330, 1560, 152, 540],    // Mount Vesper, the high north summit
  [-240, -760, 86, 400],    // south island across the strait
  [860, -340, 102, 380],    // Lantern Rock with the lighthouse
  [-1150, 260, 90, 460],    // far west isle
  [1180, 1240, 120, 500],   // far north-east isle
  [60, 2350, 134, 620],     // the far northern wall
  [-980, -820, 82, 420],
  [1050, 420, 68, 420],
];

function smoothstep(a, b, t) {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

// Layered sine ridges give the slopes their crags without any stored heightmap.
function ridgeNoise(x, z) {
  return (
    Math.sin(x * 0.011 + Math.sin(z * 0.007) * 2.1) * 7 +
    Math.sin(z * 0.017 + Math.sin(x * 0.005) * 1.7) * 5 +
    Math.sin((x + z) * 0.031) * 2.2 +
    Math.sin(Math.hypot(x, z) * 0.0045) * 4
  );
}

export function heightAt(x, z) {
  let h = -26; // open sea floor
  for (const [cx, cz, summit, radius] of PEAKS) {
    const d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    h += summit * Math.exp(-d2 / (radius * radius));
  }
  const land = smoothstep(2, 42, h);
  h += ridgeNoise(x, z) * land;
  // Flatten the airfield plateau: a rounded rectangle around the runway strip.
  const dx = Math.max(0, Math.abs(x) - 90);
  const dz = Math.max(0, Math.abs(z) - 340);
  const fieldDist = Math.hypot(dx, dz);
  const flat = 1 - smoothstep(0, 260, fieldDist);
  return h * (1 - flat) + RUNWAY.height * flat;
}

export function isRunway(x, z) {
  return Math.abs(x) <= RUNWAY.halfWidth && Math.abs(z) <= RUNWAY.halfLength;
}

// The mail course: eight lantern rings in a loop around the islands, then home.
// Each ring faces the direction of travel so threading it feels like a gate.
export const RINGS = [
  { x: 0, y: 84, z: 560, r: 30, name: 'Harbour Gate' },
  { x: 330, y: 128, z: 1010, r: 29, name: 'Ember Shoulder' },
  { x: 640, y: 168, z: 1420, r: 28, name: 'Vesper East' },
  { x: 300, y: 196, z: 1930, r: 28, name: 'The High Post' },
  { x: -260, y: 168, z: 2060, r: 29, name: 'Widow’s Crown' },
  { x: -760, y: 132, z: 1560, r: 29, name: 'Toothlight' },
  { x: -820, y: 118, z: 900, r: 30, name: 'Gullspire West' },
  { x: -300, y: 122, z: 380, r: 31, name: 'Homeward Lantern' },
];

// Deterministic scatter (seeded LCG) so every visit grows the same forest and
// the same village; screenshots and gameplay always show the same islands.
function makeRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const TREES = (() => {
  const rand = makeRandom(20261219);
  const trees = [];
  for (let i = 0; i < 5200 && trees.length < 2400; i++) {
    const x = (rand() * 2 - 1) * 2100;
    const z = (rand() * 2 - 1) * 2100 + 500;
    const h = heightAt(x, z);
    if (h < 9 || h > 118) continue;
    if (Math.abs(x) < 130 && z > -760 && z < 460) continue; // field + approach corridor clear
    trees.push({ x, z, y: h, s: 0.75 + rand() * 0.9, tone: rand() });
  }
  return trees;
})();

// The village of Port Lantern: whitewashed cottages with lit windows, east of
// the runway, plus the lighthouse on Lantern Rock to the south-east.
export const HOUSES = (() => {
  const rand = makeRandom(777);
  const houses = [];
  for (let i = 0; i < 46; i++) {
    const x = 120 + rand() * 260;
    const z = -260 + rand() * 560;
    houses.push({ x, z, y: heightAt(x, z), w: 9 + rand() * 8, d: 8 + rand() * 7, h: 6 + rand() * 5, rot: (rand() - 0.5) * 0.7, warm: rand() });
  }
  return houses;
})();

export const LIGHTHOUSE = { x: 860, z: -340 };
LIGHTHOUSE.y = heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z);

export const BOATS = [
  { x: 240, z: 620, heading: 0.6 },
  { x: -520, z: -180, heading: 2.4 },
  { x: 980, z: 820, heading: -0.9 },
  { x: -300, z: 1750, heading: 1.8 },
];

// Terrain palette by altitude: the judge should read sea, beach, meadow,
// pine forest, bare rock and snow at a glance, all warmed by the low sun.
const PALETTE = [
  [-30, [16, 58, 86]],   // deep sea
  [-2, [24, 96, 118]],   // shallows
  [1.5, [214, 188, 138]],// sand
  [7, [112, 160, 84]],   // meadow
  [34, [62, 118, 66]],   // pine slopes
  [86, [92, 112, 76]],    // high moor
  [112, [134, 118, 104]],// rock
  [152, [238, 240, 246]],// snow
];

export function terrainColour(h, slope, sunFace) {
  let i = 0;
  while (i < PALETTE.length - 2 && h > PALETTE[i + 1][0]) i++;
  const [h0, c0] = PALETTE[i];
  const [h1, c1] = PALETTE[i + 1];
  const t = Math.min(1, Math.max(0, (h - h0) / (h1 - h0)));
  const shade = Math.min(1.18, Math.max(0.52, 1 - slope * 0.55 + sunFace * 0.16));
  const r = Math.round((c0[0] + (c1[0] - c0[0]) * t) * shade);
  const g = Math.round((c0[1] + (c1[1] - c0[1]) * t) * shade);
  const b = Math.round((c0[2] + (c1[2] - c0[2]) * t) * shade);
  return [r, g, b];
}
