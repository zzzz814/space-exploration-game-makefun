// Sector generation: fourteen named worlds, their hidden discoveries, drifting rocks, caches and
// the parallax starfield. Everything here comes from the seed; nothing is placed by hand at runtime.
import { CFG } from './config.js';
import { makeRng, range, pick, shuffle, clamp } from './random.js';

const ROCK_TYPES = ['ember', 'ocean', 'verdant', 'crystal', 'barren'];

// Each scannable world hides exactly one entry from its type's table; the seed chooses which one.
export const DISCOVERIES = {
  ember: [
    { title: 'GLASS DESERT', detail: 'A black glass plain carries a buried signal northward.', value: 2 },
    { title: 'CINDER ARCHES', detail: 'Stone arcs still warm from a rain of magnetic dust.', value: 1 },
    { title: 'THE SLOW FIRE', detail: 'A fault line burns without consuming anything it touches.', value: 3, rare: true },
    { title: 'ASH GARDENS', detail: "Ordered rows of basalt bloom once every forty years.", value: 1 },
  ],
  ocean: [
    { title: 'THE SINGING REEF', detail: 'A reef that sings at dawn in converging voices.', value: 2 },
    { title: 'TIDAL LIBRARY', detail: 'Tide pools hold memory in their salt crystals.', value: 3, rare: true },
    { title: 'BLUE MONSOON', detail: 'A storm circle has remained perfectly still for centuries.', value: 1 },
    { title: 'THE DROWNED BELL', detail: 'Something enormous rings beneath the thermocline.', value: 2 },
  ],
  verdant: [
    { title: 'SILVER FERNS', detail: 'A canopy of silver ferns mirrors the local stars.', value: 1 },
    { title: 'FLOATING ORCHARDS', detail: 'Rootless groves drift above a permanent mist.', value: 2 },
    { title: 'THE ROOT NET', detail: 'Every tree is one organism with a remembered map.', value: 3, rare: true },
  ],
  crystal: [
    { title: 'TUNED QUARTZ', detail: 'A forest of tuned quartz answers the ship engine.', value: 2 },
    { title: 'RESONANT SPIRES', detail: 'The spires hum a chord that shifts with the orbit.', value: 1 },
    { title: 'PRISM MIGRATION', detail: 'Transparent herd-animals cross the plain at dusk.', value: 3, rare: true },
    { title: 'THE HOLLOW GEode', detail: 'Inside, a whole small sky is caught in amber.', value: 2 },
  ],
  barren: [
    { title: 'FOSSIL SHADOW', detail: 'A shadow-shaped fossil lies in the dust, unnamed.', value: 2 },
    { title: 'COLD LIGHTS', detail: 'A valley flickers with lights no instrument can trace.', value: 1 },
    { title: 'THE LAST DRY SEA', detail: 'Ripple marks survive on a shoreline long gone.', value: 3, rare: true },
  ],
};

export const PLANET_COLORS = {
  ember: ['#5a1d19', '#a84424', '#f08b43'],
  ocean: ['#0b3559', '#176f9c', '#63d4d8'],
  verdant: ['#17422e', '#2b7a4b', '#93d975'],
  crystal: ['#34205f', '#6c49b0', '#c8a7ff'],
  barren: ['#3b3733', '#71685e', '#bfb2a0'],
  gas: ['#4d335e', '#9a6d85', '#e8c6a0'],
};

function radiusFor(type, rng) {
  if (type === 'gas') return range(rng, 68, 92);
  return range(rng, 26, 48);
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const { width, height, margin } = CFG.world;
  const cx = width / 2;
  const cy = height / 2;
  const names = shuffle(CFG.planetNames, rng);
  const typeBag = shuffle(
    Array.from({ length: CFG.planetCount }, (_, i) => (CFG.gasSlots.includes(i) ? 'gas' : ROCK_TYPES[i % ROCK_TYPES.length])),
    rng,
  );
  // Reassign types to slots, but keep three well-spaced gas giants by using the fixed slot list.
  const planets = [];
  for (let i = 0; i < CFG.planetCount; i += 1) {
    const gas = CFG.gasSlots.includes(i);
    const type = gas ? 'gas' : typeBag.filter((t) => t !== 'gas')[i % (CFG.planetCount - CFG.gasSlots.length)];
    const angle = i * 2.399963 + range(rng, -0.18, 0.18);
    const dist = 195 + 990 * Math.sqrt((i + 0.55) / CFG.planetCount);
    let x = clamp(cx + Math.cos(angle) * dist * 1.12, margin, width - margin);
    let y = clamp(cy + Math.sin(angle) * dist * 0.9, margin, height - margin);
    // Nudge apart any pair that the golden-angle spacing squeezed too close.
    for (let pass = 0; pass < 6; pass += 1) {
      for (const other of planets) {
        const dx = x - other.x;
        const dy = y - other.y;
        const d = Math.hypot(dx, dy) || 1;
        const need = 150 + radiusFor(type, rng) + other.radius;
        if (d < need) {
          x = clamp(other.x + (dx / d) * need, margin, width - margin);
          y = clamp(other.y + (dy / d) * need, margin, height - margin);
        }
      }
    }
    const radius = radiusFor(type, rng);
    const planet = {
      id: i,
      name: names[i],
      type,
      x,
      y,
      radius,
      seed: Math.floor(rng() * 1e9),
      spin: range(rng, -0.25, 0.25),
      scanned: false,
      discovery: gas ? null : pick(rng, DISCOVERIES[type]),
    };
    planets.push(planet);
  }

  const asteroids = [];
  for (let i = 0; i < CFG.asteroidCount; i += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 30; tries += 1) {
      x = range(rng, 80, width - 80);
      y = range(rng, 80, height - 80);
      if (Math.hypot(x - cx, y - cy) > 230 && planets.every((p) => Math.hypot(x - p.x, y - p.y) > p.radius + 90)) break;
    }
    asteroids.push({
      x, y,
      vx: range(rng, -28, 28),
      vy: range(rng, -28, 28),
      radius: range(rng, 8, 19),
      angle: range(rng, 0, Math.PI * 2),
      spin: range(rng, -0.7, 0.7),
      seed: Math.floor(rng() * 1e9),
    });
  }

  const caches = [];
  for (let i = 0; i < CFG.fuelCacheCount + CFG.repairCacheCount; i += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 30; tries += 1) {
      x = range(rng, margin, width - margin);
      y = range(rng, margin, height - margin);
      if (planets.every((p) => Math.hypot(x - p.x, y - p.y) > p.radius + 110)) break;
    }
    caches.push({
      x, y,
      kind: i < CFG.fuelCacheCount ? 'fuel' : 'repair',
      taken: false,
      phase: range(rng, 0, Math.PI * 2),
    });
  }

  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [110, 90, 70][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        layer,
        x: range(rng, 0, 1400),
        y: range(rng, 0, 900),
        r: range(rng, 0.5, 1.5) * (layer + 1) * 0.7,
        a: range(rng, 0.25, 0.95),
        twinkle: range(rng, 0, 6.28),
      });
    }
  }
  const nebulae = [];
  for (let i = 0; i < 5; i += 1) {
    nebulae.push({
      x: range(rng, 300, width - 300),
      y: range(rng, 200, height - 200),
      r: range(rng, 260, 520),
      hue: pick(rng, [190, 225, 265, 310, 165]),
    });
  }

  return { seed, width, height, planets, asteroids, caches, stars, nebulae, rng };
}

export function stepWorld(world, dt) {
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.angle += a.spin * dt;
    if (a.x < 40) { a.x = 40; a.vx = Math.abs(a.vx); }
    if (a.x > world.width - 40) { a.x = world.width - 40; a.vx = -Math.abs(a.vx); }
    if (a.y < 40) { a.y = 40; a.vy = Math.abs(a.vy); }
    if (a.y > world.height - 40) { a.y = world.height - 40; a.vy = -Math.abs(a.vy); }
  }
}

export function planetById(world, id) {
  return world.planets[id] ?? null;
}
