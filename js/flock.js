(() => {
  const canvas = document.getElementById('flock');
  if (!canvas) return;
  const hero = canvas.closest('.hero');
  const spot = hero.querySelector('.hero-art');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sun = { x: 0, y: 0, r: 0, dx: 0, dy: 0 };
  let birds = [];
  let w = 0, h = 0, time = 0, last = 0, frame = 0, pointer = null;

  const newBird = () => ({
    x: Math.random() * w, y: Math.random() * h,
    vx: Math.random() * 2 - 1, vy: Math.random() * 2 - 1,
    size: 5 + Math.random() * 4, flap: Math.random() * 6.28
  });

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Centre the sun on the empty right-hand column
    const c = canvas.getBoundingClientRect(), s = spot.getBoundingClientRect();
    sun.x = s.left - c.left + s.width / 2;
    sun.y = s.top - c.top + s.height / 2;
    sun.r = Math.min(s.width, s.height) * 0.29;

    // Change 160 for a bigger or smaller flock (small screens get fewer)
    const count = Math.min(160, Math.round(w * h / 5500));
    while (birds.length < count) birds.push(newBird());
    birds.length = count;
    draw();
  }

  function step(k) {
    time += k * 0.005;
    // Follow the cursor, or roam the whole area when there isn't one
    const tx = pointer ? pointer.x : w * (0.5 + 0.42 * Math.sin(time));
    const ty = pointer ? pointer.y : h * (0.5 + 0.36 * Math.sin(time * 1.7));
    sun.dx += ((tx - sun.x) * 0.03 - sun.dx) * 0.04 * k;
    sun.dy += ((ty - sun.y) * 0.03 - sun.dy) * 0.04 * k;

    for (const b of birds) {
      // Stay near neighbours, match their direction, avoid collisions
      let n = 0, cx = 0, cy = 0, ax = 0, ay = 0, sx = 0, sy = 0;
      for (const o of birds) {
        if (o === b) continue;
        const dx = o.x - b.x, dy = o.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 > 2500) continue;
        n++; cx += dx; cy += dy; ax += o.vx; ay += o.vy;
        if (d2 < 400) { sx -= dx / (d2 + 1); sy -= dy / (d2 + 1); }
      }
      if (n) {
        b.vx += ((cx / n) * 0.001 + (ax / n - b.vx) * 0.045 + sx * 0.4) * k;
        b.vy += ((cy / n) * 0.001 + (ay / n - b.vy) * 0.045 + sy * 0.4) * k;
      }
      const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1;
      b.vx += (dx / d) * 0.06 * k;
      b.vy += (dy / d) * 0.06 * k;

      const speed = Math.hypot(b.vx, b.vy) || 1;
      const fix = speed > 3.4 ? Math.pow(0.95, k) : speed < 1.4 ? 1.4 / speed : 1;
      b.vx *= fix; b.vy *= fix;
      b.x += b.vx * k; b.y += b.vy * k;
      b.flap += (0.12 + speed * 0.04) * k;
    }
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#d96d48';
    ctx.beginPath(); ctx.arc(sun.x + sun.dx, sun.y + sun.dy, sun.r, 0, 7); ctx.fill();

    ctx.fillStyle = '#202c32';
    for (const b of birds) {
      const s = b.size, wing = s * (0.45 + 0.75 * Math.abs(Math.sin(b.flap)));
      ctx.save();
      ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.beginPath();
      ctx.moveTo(s, 0); ctx.lineTo(-s * 0.5, wing); ctx.lineTo(-s * 0.1, 0); ctx.lineTo(-s * 0.5, -wing);
      ctx.fill(); ctx.restore();
    }
  }

  function loop(now) {
    step(Math.min((now - last) / 16.7, 2.5));
    last = now; draw();
    frame = requestAnimationFrame(loop);
  }

  // Listen on the whole hero, so it reacts even over the text
  const locate = e => {
    const box = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const release = () => { pointer = null; };
  hero.addEventListener('pointermove', locate);
  hero.addEventListener('pointerleave', release);
  hero.addEventListener('pointercancel', release);
  hero.addEventListener('pointerdown', e => {
    locate(e);
    for (const b of birds) {
      const dx = b.x - pointer.x, dy = b.y - pointer.y, d = Math.hypot(dx, dy) || 1;
      const push = 10 * Math.max(0.25, 1 - d / 300);
      b.vx += (dx / d) * push; b.vy += (dy / d) * push;
    }
  });

  new ResizeObserver(resize).observe(canvas);
  resize();
  for (let i = 0; i < 200; i++) step(1);
  draw();

  // Only animate while the hero is on screen
  if (!still) new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(loop); }
  }).observe(canvas);
})();