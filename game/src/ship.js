// The Lantern: state plus one fixed-step physics update, including collisions with worlds and rocks.
import { CFG } from './config.js';
import { clamp } from './random.js';

export function createShip(world) {
  return {
    x: world.width / 2,
    y: world.height / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    flame: 0,
    bumpFlash: 0,
  };
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

function bounce(ship, targetX, targetY, radius, damage, speed, events) {
  const dx = ship.x - targetX;
  const dy = ship.y - targetY;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;
  ship.x = targetX + nx * radius;
  ship.y = targetY + ny * radius;
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= 1.55 * into * nx;
    ship.vy -= 1.55 * into * ny;
  }
  if (damage > 0) {
    ship.bumpFlash = 0.5;
    events.push({ type: 'bump', damage, x: ship.x, y: ship.y });
  }
  return speed;
}

export function stepShip(ship, controls, dt, world) {
  const events = [];
  const s = CFG.ship;
  ship.angle += (controls.turn || 0) * s.turnRate * dt;

  if (controls.thrust) {
    ship.vx += Math.cos(ship.angle) * s.accel * dt;
    ship.vy += Math.sin(ship.angle) * s.accel * dt;
    ship.flame = Math.min(1, ship.flame + dt * 6);
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 5);
  }
  if (controls.brake) {
    const f = Math.exp(-s.brakeRate * dt);
    ship.vx *= f;
    ship.vy *= f;
  }
  const drag = Math.exp(-s.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  const speed = shipSpeed(ship);
  if (speed > s.maxSpeed) {
    ship.vx = (ship.vx / speed) * s.maxSpeed;
    ship.vy = (ship.vy / speed) * s.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  const hitRadius = s.radius;
  for (const p of world.planets) {
    const dx = ship.x - p.x;
    const dy = ship.y - p.y;
    const d = Math.hypot(dx, dy);
    const rr = p.radius + hitRadius;
    if (d < rr) {
      const impact = Math.max(0, speed - 70);
      const mult = p.type === 'gas' ? 0.35 : 1;
      bounce(ship, p.x, p.y, rr, d > 0 ? Math.min(18, impact * 0.1 * mult) : 0, speed, events);
    }
  }
  for (const a of world.asteroids) {
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const d = Math.hypot(dx, dy);
    const rr = a.radius + hitRadius;
    if (d < rr) {
      const impact = Math.max(0, speed - 35);
      bounce(ship, a.x, a.y, rr, d > 0 ? Math.min(14, impact * 0.11) : 0, speed, events);
    }
  }

  const m = 30;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > world.width - m) { ship.x = world.width - m; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > world.height - m) { ship.y = world.height - m; ship.vy = -Math.abs(ship.vy) * 0.4; }

  ship.bumpFlash = Math.max(0, ship.bumpFlash - dt * 2);
  return events;
}

export function distanceTo(ship, p) {
  return Math.max(0, Math.hypot(ship.x - p.x, ship.y - p.y) - p.radius);
}

export function nearestPlanet(world, ship, filter = () => true) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    if (!filter(p)) continue;
    const d = distanceTo(ship, p);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

export function inRingBand(ship, p) {
  const d = Math.hypot(ship.x - p.x, ship.y - p.y);
  return d >= p.radius * CFG.refuelBandInner && d <= p.radius * CFG.refuelBandOuter;
}

export function clampCamera(camera, ship, viewWidth, viewHeight, world) {
  const targetX = clamp(ship.x, viewWidth / 2, world.width - viewWidth / 2);
  const targetY = clamp(ship.y, viewHeight / 2, world.height - viewHeight / 2);
  camera.x += (targetX - camera.x) * 0.12;
  camera.y += (targetY - camera.y) * 0.12;
}
