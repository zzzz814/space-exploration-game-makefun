// Every pixel of the game is drawn here with canvas code: parallax stars, six distinct world types,
// rocks, caches, the Lantern and its flame, the scan effect and selection reticle.
import { CFG } from './config.js';
import { PLANET_COLORS } from './world.js';
import { clampCamera } from './ship.js';

const TAU = Math.PI * 2;

function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  g.addColorStop(0, color.replace('ALPHA', String(alpha)));
  g.addColorStop(1, color.replace('ALPHA', '0'));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function rgba(hex, alpha) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function wavy(ctx, p, y, amp, color, width, phase) {
  ctx.beginPath();
  for (let x = -p.radius; x <= p.radius; x += 3) {
    const yy = y + Math.sin(x * 0.09 + phase) * amp + Math.sin(x * 0.21 - phase) * amp * 0.35;
    if (x === -p.radius) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawPlanet(ctx, p, time) {
  const c = PLANET_COLORS[p.type];
  const r = p.radius;
  ctx.save();
  ctx.translate(p.x, p.y);
  glow(ctx, 0, 0, r * 2.5, rgba(c[1], 'ALPHA'), p.type === 'gas' ? 0.16 : 0.22);

  if (p.type === 'gas') {
    ctx.save();
    ctx.rotate(-0.38);
    ctx.strokeStyle = rgba(c[2], 0.28);
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.44, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(c[2], 0.16);
    ctx.lineWidth = 13;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 2.05, r * 0.55, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  const base = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r * 1.15);
  base.addColorStop(0, c[2]);
  base.addColorStop(0.55, c[1]);
  base.addColorStop(1, c[0]);
  ctx.fillStyle = base;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, TAU); ctx.clip();
  const spin = p.spin * time;
  if (p.type === 'gas') {
    for (let i = -5; i <= 5; i += 1) {
      const y = i * (r / 5.5) + Math.sin(spin + i) * 2;
      wavy(ctx, p, y, r * 0.06, i % 2 ? rgba(c[0], 0.55) : rgba(c[2], 0.32), r * 0.22, spin + i);
    }
    ctx.fillStyle = rgba(c[2], 0.35);
    ctx.beginPath(); ctx.ellipse(r * 0.25, -r * 0.25, r * 0.18, r * 0.1, 0, 0, TAU); ctx.fill();
  } else if (p.type === 'ember') {
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU + spin;
      ctx.strokeStyle = rgba(c[2], 0.55);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.15, Math.sin(a) * r * 0.15);
      ctx.quadraticCurveTo(Math.cos(a + 0.5) * r * 0.6, Math.sin(a + 0.5) * r * 0.6, Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.fillStyle = rgba('#ffcb7a', 0.18 + Math.sin(time * 2 + p.seed) * 0.05);
    ctx.beginPath(); ctx.arc(-r * 0.25, r * 0.2, r * 0.35, 0, TAU); ctx.fill();
  } else if (p.type === 'ocean') {
    for (let i = -3; i <= 3; i += 1) wavy(ctx, p, i * r * 0.3, r * 0.11, rgba(c[2], 0.55), 5, spin + i);
    ctx.fillStyle = rgba('#f4ffff', 0.35);
    for (let i = 0; i < 4; i += 1) {
      const a = i * 1.7 + spin * 0.5;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.28, r * 0.08, a, 0, TAU); ctx.fill();
    }
  } else if (p.type === 'verdant') {
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU + spin;
      const rr = r * (0.28 + ((p.seed >> i) & 7) / 30);
      ctx.fillStyle = rgba(i % 2 ? '#4ea86a' : '#1e5c40', 0.85);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, rr, rr * 0.6, a, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = rgba('#d8ffe0', 0.3); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-r * 0.1, r * 0.05, r * 0.72, 0.4, 3.6); ctx.stroke();
  } else if (p.type === 'crystal') {
    for (let i = 0; i < 10; i += 1) {
      const a1 = (i / 10) * TAU + spin;
      const a2 = ((i + 1) / 10) * TAU + spin;
      ctx.fillStyle = rgba(i % 2 ? c[2] : c[0], i % 2 ? 0.55 : 0.7);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
      ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = rgba('#ffffff', 0.55); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, TAU); ctx.stroke();
  } else {
    for (let i = 0; i < 9; i += 1) {
      const a = i * 2.4 + p.seed * 0.001;
      const d = r * (0.2 + ((i * 37 + p.seed) % 60) / 100);
      const cr = r * (0.07 + ((i * 13) % 12) / 100);
      ctx.fillStyle = rgba(c[0], 0.75);
      ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, cr, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(c[2], 0.35); ctx.lineWidth = 1.5; ctx.stroke();
    }
  }
  ctx.restore();

  ctx.strokeStyle = rgba(c[2], 0.65);
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  // Night-side shade gives every world volume.
  const shade = ctx.createLinearGradient(-r, -r, r, r);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(3,6,20,0.58)');
  ctx.fillStyle = shade;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawAsteroid(ctx, a) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.angle);
  ctx.beginPath();
  for (let i = 0; i < 9; i += 1) {
    const ang = (i / 9) * TAU;
    const rr = a.radius * (0.7 + ((a.seed >> (i % 8)) & 7) / 20);
    const x = Math.cos(ang) * rr;
    const y = Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#6c6a71';
  ctx.fill();
  ctx.strokeStyle = 'rgba(210,214,230,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(20,22,32,0.5)';
  ctx.beginPath(); ctx.arc(-a.radius * 0.2, a.radius * 0.15, a.radius * 0.25, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawCache(ctx, c, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3 + c.phase);
  const color = c.kind === 'fuel' ? '#ffc857' : '#6ff2b0';
  ctx.save();
  ctx.translate(c.x, c.y);
  glow(ctx, 0, 0, 26 + pulse * 8, rgba(color, 'ALPHA'), 0.45);
  ctx.rotate(time * 0.8 + c.phase);
  ctx.strokeStyle = rgba(color, 0.85);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    const x = Math.cos(a) * 11;
    const y = Math.sin(a) * 11;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.stroke();
  ctx.rotate(-time * 0.8 - c.phase);
  ctx.fillStyle = color;
  if (c.kind === 'fuel') {
    ctx.beginPath();
    ctx.moveTo(2, -7); ctx.lineTo(-4, 1); ctx.lineTo(0, 1); ctx.lineTo(-2, 7); ctx.lineTo(5, -2); ctx.lineTo(1, -2);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillRect(-6, -2, 12, 4);
    ctx.fillRect(-2, -6, 4, 12);
  }
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  glow(ctx, 0, 0, 42, 'rgba(110,220,255,ALPHA)', 0.25);
  if (ship.flame > 0.02) {
    const f = ship.flame * (0.8 + Math.sin(time * 32) * 0.2);
    const flame = ctx.createLinearGradient(-11, 0, -30 - f * 18, 0);
    flame.addColorStop(0, 'rgba(255,245,190,0.95)');
    flame.addColorStop(0.4, 'rgba(255,150,60,0.8)');
    flame.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -5); ctx.lineTo(-30 - f * 22, 0); ctx.lineTo(-10, 5); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#d7e9f5';
  ctx.strokeStyle = '#6cd8ff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(-10, -10); ctx.lineTo(-6, 0); ctx.lineTo(-10, 10); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0c3b5c';
  ctx.beginPath(); ctx.ellipse(4, 0, 6, 3.6, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-14, 0); ctx.stroke();
  ctx.restore();
  if (ship.bumpFlash > 0) {
    ctx.strokeStyle = `rgba(255,90,90,${ship.bumpFlash})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 20 + (0.5 - ship.bumpFlash) * 30, 0, TAU); ctx.stroke();
  }
}

function drawScan(ctx, run, time) {
  const scan = run.scan;
  if (!scan) return;
  const p = scan.planet;
  const progress = scan.done ? 1 : Math.min(1, scan.t / scan.duration);
  const fade = scan.done ? Math.max(0, 1 - scan.trail / CFG.scanTrailSeconds) : 1;
  const maxR = p.radius + CFG.scanRange;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = 'rgba(110,240,255,0.28)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 7]);
  ctx.beginPath(); ctx.arc(p.x, p.y, maxR, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  const ringR = p.radius + (maxR - p.radius) * (scan.done ? 1 : progress);
  ctx.strokeStyle = 'rgba(150,255,245,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, ringR, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + 14, -Math.PI / 2, -Math.PI / 2 + TAU * progress); ctx.stroke();
  if (!scan.done) {
    for (let i = 0; i < 3; i += 1) {
      const a = time * 3 + (i / 3) * TAU;
      const rr = p.radius + 20 + progress * (maxR - p.radius - 20);
      ctx.fillStyle = 'rgba(190,255,255,0.8)';
      ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr, 2.5, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

function drawSelection(ctx, run, time) {
  const p = run.selected;
  if (!p) return;
  const r = p.radius + 18;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(time * 0.35);
  ctx.strokeStyle = p.scanned ? 'rgba(120,250,190,0.75)' : 'rgba(255,214,120,0.9)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(r, r * 0.55); ctx.lineTo(r, r); ctx.lineTo(r * 0.55, r);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLabel(ctx, p, camera, viewW, viewH, scanned) {
  const sx = p.x - camera.x + viewW / 2;
  const sy = p.y - camera.y + viewH / 2;
  if (sx < -80 || sx > viewW + 80 || sy < -80 || sy > viewH + 80) return;
  ctx.save();
  ctx.font = '11px ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = scanned ? 'rgba(150,245,200,0.85)' : 'rgba(220,235,255,0.78)';
  ctx.fillText(p.name.toUpperCase(), sx, sy + p.radius + 20);
  ctx.fillStyle = 'rgba(170,190,220,0.55)';
  ctx.font = '9px ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.fillText(scanned ? 'CATALOGUED' : p.type === 'gas' ? 'REFUEL BAND' : 'UNSURVEYED', sx, sy + p.radius + 32);
  ctx.restore();
}

export function render(ctx, run, viewW, viewH, time) {
  const cam = run.camera;
  clampCamera(cam, run.ship, viewW, viewH, run.world);
  const bg = ctx.createLinearGradient(0, 0, viewW, viewH);
  bg.addColorStop(0, '#050a18');
  bg.addColorStop(0.55, '#081126');
  bg.addColorStop(1, '#0b0b1e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, viewW, viewH);

  // Nebulae and stars move more slowly than the world: cheap, convincing depth.
  for (const n of run.world.nebulae) {
    const sx = n.x - cam.x * 0.16 + viewW / 2;
    const sy = n.y - cam.y * 0.16 + viewH / 2;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `hsla(${n.hue},70%,55%,0.075)`);
    g.addColorStop(1, `hsla(${n.hue},70%,55%,0)`);
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }
  const factors = [0.12, 0.28, 0.5];
  for (const s of run.world.stars) {
    const f = factors[s.layer];
    const ox = -((cam.x * f) % 1400);
    const oy = -((cam.y * f) % 900);
    for (let kx = -1; kx <= 1; kx += 1) {
      for (let ky = -1; ky <= 1; ky += 1) {
        const x = ox + s.x + kx * 1400;
        const y = oy + s.y + ky * 900;
        if (x < 0 || x > viewW || y < 0 || y > viewH) continue;
        ctx.fillStyle = `rgba(205,224,255,${s.a * (0.75 + 0.25 * Math.sin(time * 1.6 + s.twinkle))})`;
        ctx.fillRect(x, y, s.r, s.r);
      }
    }
  }

  ctx.save();
  ctx.translate(-cam.x + viewW / 2, -cam.y + viewH / 2);

  ctx.strokeStyle = 'rgba(110,160,220,0.055)';
  ctx.lineWidth = 1;
  const grid = 200;
  const x0 = Math.floor((cam.x - viewW / 2) / grid) * grid;
  const y0 = Math.floor((cam.y - viewH / 2) / grid) * grid;
  for (let x = x0; x < cam.x + viewW / 2 + grid; x += grid) {
    ctx.beginPath(); ctx.moveTo(x, cam.y - viewH / 2); ctx.lineTo(x, cam.y + viewH / 2); ctx.stroke();
  }
  for (let y = y0; y < cam.y + viewH / 2 + grid; y += grid) {
    ctx.beginPath(); ctx.moveTo(cam.x - viewW / 2, y); ctx.lineTo(cam.x + viewW / 2, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,190,255,0.18)';
  ctx.strokeRect(0, 0, run.world.width, run.world.height);

  for (const p of run.world.planets) drawPlanet(ctx, p, time);
  for (const c of run.world.caches) if (!c.taken) drawCache(ctx, c, time);
  for (const a of run.world.asteroids) drawAsteroid(ctx, a);
  drawScan(ctx, run, time);
  drawSelection(ctx, run, time);
  drawShip(ctx, run.ship, time);
  ctx.restore();

  for (const p of run.world.planets) drawLabel(ctx, p, cam, viewW, viewH, p.scanned);

  const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.35, viewW / 2, viewH / 2, viewH * 0.85);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);
}
