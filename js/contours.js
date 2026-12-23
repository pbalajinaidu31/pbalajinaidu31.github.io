(() => {
  const canvas = document.getElementById('contours');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const CELL = 14;        // grid size: smaller is smoother but slower
  const GAP = 0.42;       // height between lines: smaller means more lines
  const LINE = 0.1;       // how dark the lines are
  const GLOW = 0.5;       // how orange they get near the cursor

  const mouse = { x: 0, y: 0, tx: 0, ty: 0, power: 0, active: false };
  let ripples = [];
  let w = 0, h = 0, cols = 0, rows = 0, field = null, time = 0, last = 0;

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(w / CELL) + 1;
    rows = Math.ceil(h / CELL) + 1;
    field = new Float32Array(cols * rows);
    draw();
  }

  // Height of the land at a point on screen
  function height(x, y) {
    const my = y + scrollY * 0.3; // the map drifts gently as you scroll
    let v = Math.sin(x * 0.0052 + time)
      + Math.sin(my * 0.0063 - time * 0.8)
      + Math.sin((x + my) * 0.0037 + time * 0.6)
      + Math.sin((x - my * 1.4) * 0.0044 - time * 0.5);
    const dx = x - mouse.x, dy = y - mouse.y;
    v += 1.5 * mouse.power * Math.exp(-(dx * dx + dy * dy) / 26000);
    for (const r of ripples) {
      const off = Math.hypot(x - r.x, y - r.y) - r.age * 260;
      v += 0.7 * (1 - r.age / 2) * Math.exp(-(off * off) / 2500);
    }
    return v;
  }

  function draw() {
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++)
        field[j * cols + i] = height(i * CELL, j * CELL);

    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const a = field[j * cols + i], b = field[j * cols + i + 1];
        const d = field[(j + 1) * cols + i], c = field[(j + 1) * cols + i + 1];
        const low = Math.min(a, b, c, d), high = Math.max(a, b, c, d);
        const x = i * CELL, y = j * CELL;

        for (let n = Math.ceil(low / GAP); n * GAP < high; n++) {
          const v = n * GAP, p = [];
          // Find where this line crosses each side of the square
          if ((a < v) !== (b < v)) p.push(x + CELL * (v - a) / (b - a), y);
          if ((b < v) !== (c < v)) p.push(x + CELL, y + CELL * (v - b) / (c - b));
          if ((d < v) !== (c < v)) p.push(x + CELL * (v - d) / (c - d), y + CELL);
          if ((a < v) !== (d < v)) p.push(x, y + CELL * (v - a) / (d - a));
          for (let q = 0; q + 3 < p.length; q += 4) {
            ctx.moveTo(p[q], p[q + 1]);
            ctx.lineTo(p[q + 2], p[q + 3]);
          }
        }
      }
    }

    // Orange near the cursor, fading to a faint grey
    const ink = `rgba(32,44,50,${LINE})`;
    const glow = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 260);
    glow.addColorStop(0, `rgba(217,109,72,${LINE + (GLOW - LINE) * mouse.power})`);
    glow.addColorStop(1, ink);
    ctx.strokeStyle = mouse.power > 0.01 ? glow : ink;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (now - last < 30) return; // about 30 frames a second is plenty here
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    time += dt * 0.12;
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 5);
    mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 5);
    mouse.power += ((mouse.active ? 1 : 0) - mouse.power) * Math.min(1, dt * 3);
    for (const r of ripples) r.age += dt;
    ripples = ripples.filter(r => r.age < 2);
    draw();
  }

  addEventListener('resize', resize);
  resize();
  if (still) return; // reduced motion: keep a still map

  addEventListener('pointermove', e => {
    mouse.tx = e.clientX; mouse.ty = e.clientY;
    if (mouse.power < 0.05) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
    mouse.active = true;
  });
  const release = () => { mouse.active = false; };
  document.documentElement.addEventListener('pointerleave', release);
  addEventListener('pointercancel', release);
  addEventListener('pointerdown', e => {
    ripples = [...ripples.slice(-2), { x: e.clientX, y: e.clientY, age: 0 }];
  });
  requestAnimationFrame(loop);
})();