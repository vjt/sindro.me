// Snow, while <html> has the `xmas` class (set by layouts/partials/xmas.html).
// A canvas over everything, clicks go through it. Sparse on purpose: it falls
// over the text. Nothing for readers who asked for reduced motion; stops
// with the tab hidden (requestAnimationFrame does that by itself).
(function () {
  var root = document.documentElement;
  if (!root.classList.contains('xmas')) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var canvas = document.createElement('canvas');
  canvas.className = 'xmas-snow';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var w = 0, h = 0, flakes = [];

  function flake(anywhere) {
    var r = 0.8 + Math.random() * 2.2;
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -2 * r,
      r: r,
      vy: 0.25 + r * 0.22,         // bigger = closer = faster
      phase: Math.random() * 6.283,
      sway: 0.004 + Math.random() * 0.01,
      alpha: 0.35 + Math.random() * 0.45
    };
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.min(80, (w * h) / 18000));
    while (flakes.length < n) flakes.push(flake(true));
    flakes.length = n;
  }

  // White on a dark page (and on the black boot splash), pale blue on a light one.
  function colour() {
    var dark = root.classList.contains('dark-theme') || document.getElementById('boot-splash');
    return dark ? '255,255,255' : '120,160,205';
  }

  var rgb = colour(), frames = 0;
  function frame() {
    if (++frames % 30 === 0) rgb = colour();
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.phase += f.sway;
      f.y += f.vy;
      f.x += Math.sin(f.phase) * 0.4;
      if (f.y - f.r > h || f.x < -10 || f.x > w + 10) { flakes[i] = flake(false); continue; }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, 6.283);
      ctx.fillStyle = 'rgba(' + rgb + ',' + f.alpha + ')';
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);
})();
