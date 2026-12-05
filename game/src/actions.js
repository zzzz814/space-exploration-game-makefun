// The rules that change resources: scanning discoveries, gas-giant refuelling, caches and damage.
import { CFG, RATING_TIERS } from './config.js';
import { distanceTo, inRingBand } from './ship.js';

export function createResources() {
  return {
    fuel: CFG.fuelMax,
    hull: CFG.hullMax,
    samples: 0,
    discoveries: 0,
    log: [],
  };
}

export function addLog(run, title, detail, planetName) {
  run.log.unshift({ title, detail, planetName, day: run.day });
  if (run.log.length > 30) run.log.length = 30;
}

export function selectPlanet(run, planet) {
  run.selected = planet;
  if (planet) run.events.push({ type: 'select' });
}

export function startScan(run, planet) {
  if (!planet || planet.type === 'gas') return { ok: false, reason: 'Gas giants have no survey sample.' };
  if (planet.scanned) return { ok: false, reason: 'Already catalogued.' };
  const d = distanceTo(run.ship, planet);
  if (d > CFG.scanRange) return { ok: false, reason: 'Move closer to scan.' };
  if (run.fuel < CFG.scanFuel) return { ok: false, reason: 'Not enough fuel to scan.' };
  run.fuel = Math.max(0, run.fuel - CFG.scanFuel);
  run.scan = { planet, t: 0, duration: CFG.scanDuration, done: false, trail: 0 };
  selectPlanet(run, planet);
  run.events.push({ type: 'scan-start' });
  return { ok: true };
}

export function stepScan(run, dt) {
  const scan = run.scan;
  if (!scan) return null;
  if (scan.done) {
    scan.trail += dt;
    if (scan.trail > CFG.scanTrailSeconds) run.scan = null;
    return null;
  }
  scan.t += dt;
  if (scan.t < scan.duration) return null;

  const planet = scan.planet;
  if (distanceTo(run.ship, planet) > CFG.scanRange * 1.35) {
    run.scan = null;
    run.events.push({ type: 'scan-lost' });
    return null;
  }

  planet.scanned = true;
  const d = planet.discovery;
  run.discoveries += 1;
  run.samples += d.value;
  run.banner = { title: d.title, detail: d.detail, planet: planet.name, value: d.value, rare: !!d.rare, t: CFG.bannerSeconds };
  addLog(run, d.title, d.detail, planet.name);
  scan.done = true;
  scan.trail = 0;
  run.events.push({ type: 'discovery', rare: !!d.rare });
  return d;
}

export function stepRefuel(run, dt) {
  let best = null;
  let bestD = Infinity;
  for (const p of run.world.planets) {
    if (p.type !== 'gas') continue;
    if (!inRingBand(run.ship, p)) continue;
    const d = Math.abs(Math.hypot(run.ship.x - p.x, run.ship.y - p.y) - p.radius * 1.75);
    if (d < bestD) { best = p; bestD = d; }
  }
  run.refuelPlanet = best;
  if (!best) {
    run.refuelTimer = Math.max(0, run.refuelTimer - dt * 2);
    return null;
  }
  const wasCharging = run.refuelTimer >= CFG.refuelHold;
  run.refuelTimer += dt;
  if (run.refuelTimer < CFG.refuelHold) return null;
  const before = run.fuel;
  run.fuel = Math.min(CFG.fuelMax, run.fuel + CFG.refuelRate * dt);
  if (!wasCharging) run.events.push({ type: 'refuel-start' });
  if (before < CFG.fuelMax && run.fuel >= CFG.fuelMax) run.events.push({ type: 'refuel-full' });
  return { planet: best, amount: run.fuel - before, charging: true, progress: run.refuelTimer };
}

export function stepCaches(run) {
  const out = [];
  for (const c of run.world.caches) {
    if (c.taken) continue;
    if (Math.hypot(run.ship.x - c.x, run.ship.y - c.y) > 30) continue;
    c.taken = true;
    if (c.kind === 'fuel') {
      run.fuel = Math.min(CFG.fuelMax, run.fuel + CFG.fuelCacheAmount);
      out.push({ type: 'cache-fuel' });
    } else {
      run.hull = Math.min(CFG.hullMax, run.hull + CFG.repairCacheAmount);
      out.push({ type: 'cache-repair' });
    }
  }
  return out;
}

export function applyDamage(run, amount) {
  if (amount <= 0) return;
  run.hull = Math.max(0, run.hull - amount);
}

export function advanceBanner(run, dt) {
  if (!run.banner) return;
  run.banner.t -= dt;
  if (run.banner.t <= 0) run.banner = null;
}

export function computeRating(run) {
  const score = Math.round(100 + run.fuel * 1.2 + run.hull * 0.8 - run.day * 3 + run.samples * 2);
  const tier = RATING_TIERS.find((t) => score >= t.min) ?? RATING_TIERS[RATING_TIERS.length - 1];
  return { score, label: tier.label };
}
