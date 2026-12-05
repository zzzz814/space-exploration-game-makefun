// Keyboard and mouse state. The rest of the game only asks what is held and what was clicked.
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const clicks = [];
  let scanClick = false;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!held.has(e.code)) pressed.add(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => { held.clear(); pressed.clear(); });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  });

  return {
    held,
    down(code) { return held.has(code); },
    consumePress(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    consumeClick() { return clicks.length ? clicks.shift() : null; },
    consumeScanClick() { const v = scanClick; scanClick = false; return v; },
    requestScan() { scanClick = true; },
    clearClicks() { clicks.length = 0; },
  };
}
