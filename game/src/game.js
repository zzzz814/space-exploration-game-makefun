// Shared fixed-step run state. The live game and the screenshot autopilot drive this exact same
// simulation, so a staged frame is a real moment from a real playthrough.
import { CFG } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { createShip, stepShip } from './ship.js';
import {
  createResources, startScan, stepScan, stepRefuel, stepCaches,
  applyDamage, advanceBanner, computeRating,
} from './actions.js';

export function createRun(seed = 1) {
  const world = createWorld(seed);
  return {
    seed,
    world,
    ship: createShip(world),
    ...createResources(),
    screen: 'title',
    status: null,
    result: null,
    elapsed: 0,
    day: 1,
    scan: null,
    selected: null,
    banner: null,
    refuelPlanet: null,
    refuelTimer: 0,
    adriftTimer: 0,
    events: [],
    camera: { x: world.width / 2, y: world.height / 2 },
    toast: null,
    toastTimer: 0,
  };
}

export function say(run, text) {
  run.toast = text;
  run.toastTimer = 2.4;
}

function endRun(run, status) {
  run.status = status;
  run.screen = 'end';
  run.result = computeRating(run);
  // The mission report replaces the transient discovery banner; the log itself stays.
  run.banner = null;
  run.scan = null;
  run.toast = null;
  run.events.push({ type: status === 'charted' ? 'win' : 'lose' });
}

export function stepRun(run, controls, dt) {
  if (run.screen !== 'play') return;
  run.elapsed += dt;
  run.day = 1 + Math.floor(run.elapsed / CFG.daySeconds);
  run.toastTimer = Math.max(0, run.toastTimer - dt);
  if (run.toastTimer === 0) run.toast = null;

  stepWorld(run.world, dt);

  const thrusting = !!controls.thrust && run.fuel > 0;
  if (thrusting) run.fuel = Math.max(0, run.fuel - CFG.thrustFuelPerSecond * dt);
  const collisions = stepShip(
    run.ship,
    { thrust: thrusting, brake: !!controls.brake, turn: controls.turn || 0 },
    dt,
    run.world,
  );
  for (const c of collisions) applyDamage(run, c.damage);

  if (!run.scan && controls.scan) {
    const chosen = run.selected && !run.selected.scanned ? run.selected : null;
    let result = chosen ? startScan(run, chosen) : null;
    if (!result || !result.ok) {
      // E always scans the nearest world in range, even if the info card shows a distant one.
      let nearest = null;
      let best = Infinity;
      for (const p of run.world.planets) {
        if (p.type === 'gas' || p.scanned) continue;
        const d = Math.hypot(run.ship.x - p.x, run.ship.y - p.y) - p.radius;
        if (d <= CFG.scanRange && d < best) { best = d; nearest = p; }
      }
      if (nearest) result = startScan(run, nearest);
      else if (run.toastTimer <= 0 && result) say(run, result.reason);
    }
  }
  const completed = stepScan(run, dt);
  const refuel = stepRefuel(run, dt);
  for (const c of stepCaches(run)) run.events.push(c);
  advanceBanner(run, dt);

  if (run.fuel <= 0) {
    run.adriftTimer += dt;
    const nearGas = run.world.planets.some(
      (p) => p.type === 'gas' && Math.hypot(run.ship.x - p.x, run.ship.y - p.y) < p.radius * 2.8,
    );
    if (nearGas || refuel) run.adriftTimer = 0;
    if (run.adriftTimer > 4) { endRun(run, 'adrift'); return; }
  } else {
    run.adriftTimer = 0;
  }

  if (run.hull <= 0) { endRun(run, 'adrift'); return; }
  if (run.discoveries >= CFG.winTarget) endRun(run, 'charted');

  return completed;
}

export function launch(run) {
  if (run.screen === 'title') {
    run.screen = 'play';
    run.events.push({ type: 'launch' });
    return true;
  }
  return false;
}
