/* ميدان ٢ — باتل رويال على الموبايل. three.js r149 */
(function () {
  'use strict';
  var T = THREE;

  var CFG = {
    mapR: 74, maxHp: 100, bots: 99,
    moveSpeed: 5.6, runSpeed: 8.4,
    dropY: 62, dropSpeed: 13,
    zoneDmg: [1, 2, 4, 7, 11, 16]
  };

  var AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function ar(n) {
    n = Math.max(0, Math.round(n));
    return String(n).split('').map(function (c) { return AR[+c] || c; }).join('');
  }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ------------------------------------------------------------------ renderer */
  var cv = document.getElementById('cv');
  var renderer = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x9fc6e8, 1);
  var scene = new T.Scene();
  scene.background = new T.Color(0xa8cbe6);
  scene.fog = new T.Fog(0xa8cbe6, 70, 165);
  var camera = new T.PerspectiveCamera(68, 1, 0.1, 400);
  camera.position.set(0, 1.65, 0);

  (function sky() {
    var c = document.createElement('canvas'); c.width = 8; c.height = 160;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 160);
    grad.addColorStop(0, '#4f96d6');
    grad.addColorStop(0.55, '#a8cbe6');
    grad.addColorStop(1, '#eee2c9');
    g.fillStyle = grad; g.fillRect(0, 0, 8, 160);
    var tex = new T.CanvasTexture(c);
    var dome = new T.Mesh(new T.SphereGeometry(300, 16, 12),
      new T.MeshBasicMaterial({ map: tex, side: T.BackSide, depthWrite: false, fog: false }));
    scene.add(dome);
  })();

  var hemi = new T.HemisphereLight(0xd6ecff, 0x9a8862, 0.72);
  scene.add(hemi);
  var sun = new T.DirectionalLight(0xfff0d2, 1.26);
  sun.position.set(72, 58, 34);
  scene.add(sun);
  var fill = new T.DirectionalLight(0xa8c8ec, 0.26);
  fill.position.set(-60, 30, -50);
  scene.add(fill);
  var bounce = new T.DirectionalLight(0xffe0b0, 0.16);
  bounce.position.set(-20, -30, 40);
  scene.add(bounce);

  /* ------------------------------------------------------------------ ground */
  function groundTex(rep) {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = '#5f7a4b'; g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 2600; i++) {
      var s = Math.random();
      g.fillStyle = s > .6 ? 'rgba(120,150,90,.5)' : s > .3 ? 'rgba(74,96,58,.5)' : 'rgba(140,130,90,.35)';
      var r = 1 + Math.random() * 5;
      g.fillRect(Math.random() * 256, Math.random() * 256, r, r);
    }
    for (var j = 0; j < 22; j++) {
      g.fillStyle = 'rgba(96,110,72,.35)';
      g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 26, 0, 6.3); g.fill();
    }
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep || 9, rep || 9);
    return t;
  }
  var gSize = CFG.mapR * 2 + 340;
  var ground = new T.Mesh(
    new T.PlaneGeometry(gSize, gSize),
    new T.MeshLambertMaterial({ map: groundTex(Math.round(gSize / 21)) })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  /* ------------------------------------------------------------------ world */
  var blockers = [];          // {x,z,hw,hd} for collision + line of sight
  var places = [];
  var interiors = [];
  var STATIC = [];
  var GEO = {
    box: new T.BoxGeometry(1, 1, 1),
    cyl: new T.CylinderGeometry(1, 1, 1, 8),
    cone: new T.ConeGeometry(1, 1, 7),
    ico: new T.IcosahedronGeometry(1, 0),
    circle: new T.CircleGeometry(1, 18)
  };
  var geoBox = GEO.box, geoCyl = GEO.cyl;
  var geoSphere = new T.SphereGeometry(1, 8, 6);
  var MAT_CACHE = {};
  function mat(c, o) {
    var key = c + (o ? JSON.stringify(o) : '');
    if (MAT_CACHE[key]) return MAT_CACHE[key];
    var m = new T.MeshLambertMaterial({ color: c });
    if (o) Object.keys(o).forEach(function (k) { m[k] = o[k]; });
    MAT_CACHE[key] = m;
    return m;
  }
  function add(g, c, x, y, z, sx, sy, sz, rx, ry) {
    STATIC.push({ g: g, c: c, x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, rx: rx || 0, ry: ry || 0 });
  }
  function addBlock(x, z, w, h, d, color, ry) {
    add('box', color, x, h / 2, z, w, h, d, 0, ry || 0);
    if (h > 1.1) blockers.push({ x: x, z: z, hw: w / 2, hd: d / 2 });
  }
  function shade(c, f) {
    var r = ((c >> 16) & 255) * f | 0, g = ((c >> 8) & 255) * f | 0, b = (c & 255) * f | 0;
    return (r << 16) | (g << 8) | b;
  }
  function addRoof(x, z, w, d, color) {
    add('box', color, x, 0.12, z, w, 0.25, d);
  }
  function addTree(x, z, s) {
    s = s || rand(0.85, 1.5);
    add('cyl', 0x4a3a2a, x, 1.1 * s, z, 0.22 * s, 2.2 * s, 0.22 * s);
    add('cone', 0x2f6b3a, x, 3.4 * s, z, 1.5 * s, 3.6 * s, 1.5 * s);
    blockers.push({ x: x, z: z, hw: 0.5 * s, hd: 0.5 * s });
  }
  function addRock(x, z, s) {
    s = s || rand(0.8, 2);
    add('ico', 0x7d7f80, x, s * 0.55, z, s, s, s, rand(0, 3), rand(0, 3));
    blockers.push({ x: x, z: z, hw: s * 0.8, hd: s * 0.8 });
  }

  function addTuft(x, z) {
    var s = rand(0.6, 1.3);
    add('box', pick([0x3f6b33, 0x4a7a3a, 0x5b7f42]), x, 0.2 * s, z, 0.1 * s, 0.4 * s, 0.1 * s, 0, rand(0, 3));
  }
  function addBush(x, z, sz) {
    sz = sz || rand(0.7, 1.6);
    add('ico', pick([0x2f5c33, 0x376a3a, 0x2a5230]), x, sz * 0.45, z, sz, sz * 0.75, sz, rand(0, 3), rand(0, 3));
  }
  function addFence(x, z, len, ry) {
    add('box', 0x8a7455, x, 0.5, z, len, 0.09, 0.07, 0, ry);
    add('box', 0x8a7455, x, 0.9, z, len, 0.09, 0.07, 0, ry);
    for (var i = -len / 2; i <= len / 2; i += 1.7) {
      add('box', 0x7a6448, x + Math.cos(ry) * i, 0.48, z - Math.sin(ry) * i, 0.11, 0.96, 0.11);
    }
  }
  function addCar(x, z, ry, c) {
    add('box', c, x, 0.55, z, 3.6, 0.62, 1.7, 0, ry);
    add('box', 0x2b3138, x - Math.sin(ry) * 0.1, 1.0, z - Math.cos(ry) * 0.1, 1.9, 0.5, 1.5, 0, ry);
    add('box', 0x15181c, x + Math.cos(ry) * 1.2, 0.28, z - Math.sin(ry) * 1.2, 0.5, 0.56, 1.8, 0, ry);
    add('box', 0x15181c, x - Math.cos(ry) * 1.2, 0.28, z + Math.sin(ry) * 1.2, 0.5, 0.56, 1.8, 0, ry);
    blockers.push({ x: x, z: z, hw: 1.8, hd: 1.1 });
  }
  function addRoad(x1, z1, x2, z2) {
    var dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), ang = Math.atan2(-dz, dx);
    add('box', 0x6f6a5c, (x1 + x2) / 2, 0.025, (z1 + z2) / 2, len, 0.04, 4.4, 0, ang);
    add('box', 0x8a8574, (x1 + x2) / 2, 0.045, (z1 + z2) / 2, len, 0.03, 0.45, 0, ang);
  }
  function addHills() {
    for (var i = 0; i < 64; i++) {
      var a = i / 64 * 6.283 + rand(-0.04, 0.04);
      var r = rand(108, 168), h = rand(6, 15);
      add('cone', pick([0x63735f, 0x6d7a6a, 0x59685a]), Math.cos(a) * r, h * 0.4, Math.sin(a) * r, h * 2.2, h, h * 2.2);
    }
  }

  /* buildings: a simple square with a doorway gap on one side */
  function house(cx, cz, w, d, h, wallC, roofC) {
    interiors.push({ x: cx, z: cz, w: w - 1.8, d: d - 1.8 });
    addRoof(cx, cz, w + 0.4, d + 0.4, roofC);
    var hw = w * 0.34, hd = d * 0.34;
    add('box', roofC, cx, h + 0.08, cz - (d + hd) / 4, w + 0.3, 0.16, (d - hd) / 2);
    add('box', roofC, cx, h + 0.08, cz + (d + hd) / 4, w + 0.3, 0.16, (d - hd) / 2);
    add('box', roofC, cx - (w + hw) / 4, h + 0.08, cz, (w - hw) / 2, 0.16, hd);
    add('box', roofC, cx + (w + hw) / 4, h + 0.08, cz, (w - hw) / 2, 0.16, hd);
    add('box', 0x2a2723, cx, 0.11, cz, w + 0.42, 0.22, d + 0.42);
    var t = 0.42;
    addBlock(cx - (w - w * 0.34) / 4, cz - d / 2, (w - w * 0.34) / 2, h, t, wallC);
    addBlock(cx + (w - w * 0.34) / 4, cz - d / 2, (w - w * 0.34) / 2, h, t, wallC);
    addBlock(cx, cz + d / 2, w, h, t, wallC);
    addBlock(cx - w / 2, cz, t, h, d, wallC);
    addBlock(cx + w / 2, cz, t, h, d, wallC);
    // the inside faces of the walls are in the roof's shade
    var lin = shade(wallC, 0.66), lt = 0.06, ly = h * 0.5;
    add('box', lin, cx, ly, cz + d / 2 - t / 2 - lt, w - 0.2, h - 0.1, lt);
    add('box', lin, cx - w / 2 + t / 2 + lt, ly, cz, lt, h - 0.1, d - 0.2);
    add('box', lin, cx + w / 2 - t / 2 - lt, ly, cz, lt, h - 0.1, d - 0.2);
    var dg = w * 0.34;
    add('box', lin, cx - (dg + (w - dg) / 2) / 2, ly, cz - d / 2 + t / 2 + lt, (w - dg) / 2 - 0.1, h - 0.1, lt);
    add('box', lin, cx + (dg + (w - dg) / 2) / 2, ly, cz - d / 2 + t / 2 + lt, (w - dg) / 2 - 0.1, h - 0.1, lt);
    // roofline trim so the silhouette reads as a building
    add('box', 0x4c453c, cx, h - 0.08, cz - d / 2, w + 0.14, 0.26, t + 0.14);
    add('box', 0x4c453c, cx, h - 0.08, cz + d / 2, w + 0.14, 0.26, t + 0.14);
    add('box', 0x4c453c, cx - w / 2, h - 0.08, cz, t + 0.14, 0.26, d + 0.14);
    add('box', 0x4c453c, cx + w / 2, h - 0.08, cz, t + 0.14, 0.26, d + 0.14);
    // door frame around the gap
    var gw = w * 0.34;
    add('box', 0xd9cfb8, cx - gw / 2, h * 0.5, cz - d / 2, 0.24, h, t + 0.1);
    add('box', 0xd9cfb8, cx + gw / 2, h * 0.5, cz - d / 2, 0.24, h, t + 0.1);
    add('box', 0xd9cfb8, cx, h - 0.3, cz - d / 2, gw + 0.24, 0.32, t + 0.1);
    // window openings on the long walls
    add('box', 0xffe3ae, cx - w / 2 - 0.02, h * 0.62, cz - d * 0.18, 0.06, 0.95, 1.1);
    add('box', 0x2b3138, cx + w / 2 + 0.02, h * 0.62, cz + d * 0.18, 0.06, 0.95, 1.1);
    add('box', 0xd9cfb8, cx - w / 2 - 0.05, h * 0.62 + 0.55, cz - d * 0.18, 0.1, 0.12, 1.25);
    add('box', 0xd9cfb8, cx + w / 2 + 0.05, h * 0.62 + 0.55, cz + d * 0.18, 0.1, 0.12, 1.25);

    // inside: a partition with a doorway, and things on the floor
    if (w > 5.6 && d > 5.6) {
      var pw = 0.28;
      addBlock(cx + (Math.random() < 0.5 ? -1 : 1) * w * 0.16, cz + d * 0.2, pw, h * 0.88, d * 0.36, 0xb6a992);
      addBlock(cx + (Math.random() < 0.5 ? -1 : 1) * w * 0.16, cz - d * 0.3, pw, h * 0.88, d * 0.24, 0xb6a992);
    }
    // floor inside is in the roof's shade, so it reads darker than the grass
    add('box', 0x585045, cx, 0.04, cz, w - 0.9, 0.03, d - 0.9);
    // ceiling lamp and the warm pool it throws on the floor
    add('box', 0xfff2cc, cx, h - 0.42, cz, 0.46, 0.1, 0.46);
    add('box', 0x5b5348, cx, h - 0.24, cz, 0.05, 0.26, 0.05);
    add('circle', 0xf3d9a6, cx, 0.07, cz, Math.min(2.6, w * 0.42), Math.min(2.6, w * 0.42), 1, -Math.PI / 2, 0);
    // rug
    add('box', 0x7d5a4a, cx, 0.03, cz, Math.min(2.4, w * 0.45), 0.02, Math.min(1.8, d * 0.35));
    // table with legs
    var tx = cx + rand(-w * 0.18, w * 0.18), tz = cz + rand(-d * 0.18, d * 0.18);
    add('box', 0x9c7b52, tx, 0.74, tz, 1.5, 0.1, 0.95);
    add('box', 0x6b5335, tx - 0.62, 0.37, tz - 0.36, 0.1, 0.74, 0.1);
    add('box', 0x6b5335, tx + 0.62, 0.37, tz - 0.36, 0.1, 0.74, 0.1);
    add('box', 0x6b5335, tx - 0.62, 0.37, tz + 0.36, 0.1, 0.74, 0.1);
    add('box', 0x6b5335, tx + 0.62, 0.37, tz + 0.36, 0.1, 0.74, 0.1);
    // bed with a pillow
    var bx = cx - w * 0.24, bz = cz + d * 0.22;
    add('box', 0x3f4650, bx, 0.26, bz, 1.15, 0.3, 2.0);
    add('box', 0xe6dfd0, bx, 0.44, bz - 0.72, 1.0, 0.14, 0.42);
    // chairs by the table
    add('box', 0x5f4a34, tx + 0.95, 0.42, tz, 0.42, 0.06, 0.42);
    add('box', 0x5f4a34, tx + 1.12, 0.68, tz, 0.06, 0.6, 0.42);
    add('box', 0x5f4a34, tx - 0.95, 0.42, tz, 0.42, 0.06, 0.42);
    add('box', 0x5f4a34, tx - 1.12, 0.68, tz, 0.06, 0.6, 0.42);
    // tv on the back wall
    add('box', 0x22262c, cx, 1.45, cz + d / 2 - 0.5, 1.15, 0.7, 0.09);
    add('box', 0x3a4a5c, cx, 1.45, cz + d / 2 - 0.56, 1.02, 0.58, 0.02);
    // sofa against the long wall
    var sfx = cx - w * 0.3, sfz = cz - d * 0.16;
    add('box', 0x46586a, sfx, 0.34, sfz, 0.95, 0.5, 1.95);
    add('box', 0x52667a, sfx - 0.42, 0.62, sfz, 0.16, 0.8, 1.95);
    add('box', 0x3a4754, sfx, 0.12, sfz, 0.9, 0.22, 1.85);
    add('box', 0x5d7288, sfx + 0.1, 0.6, sfz - 0.5, 0.6, 0.28, 0.5);
    // kitchen counter, sink and a fridge
    add('box', 0xbcb6a6, cx + w * 0.28, 0.45, cz + d * 0.3, 2.2, 0.9, 0.6);
    add('box', 0x8f9aa6, cx + w * 0.28 - 0.3, 0.93, cz + d * 0.3, 0.6, 0.06, 0.36);
    add('box', 0xdfe3e8, cx + w * 0.28 + 1.35, 1.0, cz + d * 0.3, 0.68, 2.0, 0.66);
    add('box', 0xb0b6bd, cx + w * 0.28 + 1.35, 1.35, cz + d * 0.3 - 0.34, 0.6, 0.03, 0.03);
    // wardrobe
    add('box', 0x6b5335, cx - w * 0.28, 1.1, cz + d * 0.3, 1.4, 2.2, 0.5);
    // pictures on the wall
    add('box', 0xe6dfd0, cx - w * 0.18, h * 0.6, cz + d / 2 - 0.58, 0.72, 0.52, 0.04);
    add('box', 0x9a8464, cx + w * 0.08, h * 0.56, cz + d / 2 - 0.58, 0.5, 0.4, 0.04);
    // water tank and antenna on the roof, so the skyline is not just boxes
    add('cyl', 0x9aa2ab, cx + w * 0.3, h + 0.95, cz + d * 0.22, 0.58, 1.1, 0.58);
    add('box', 0x6b7078, cx + w * 0.3, h + 1.55, cz + d * 0.22, 1.24, 0.12, 1.24);
    add('box', 0x5b5348, cx - w * 0.24, h + 1.35, cz - d * 0.22, 0.05, 2.5, 0.05);
    add('box', 0x5b5348, cx - w * 0.24, h + 2.15, cz - d * 0.22, 0.95, 0.04, 0.04);
    add('box', 0x5b5348, cx - w * 0.24, h + 1.85, cz - d * 0.22, 0.6, 0.04, 0.04);
    // shelf
    add('box', 0x7a5f43, cx + w * 0.26, 0.9, cz - d * 0.24, 1.4, 1.8, 0.36);
    add('box', 0x5f4a34, cx + w * 0.26, 1.42, cz - d * 0.24, 1.44, 0.08, 0.4);
    // crate or two for cover
    if (Math.random() < 0.8) {
      addBlock(cx + rand(-w * 0.22, w * 0.22), cz + rand(-d * 0.22, d * 0.22), 1.1, 0.9, 1.1, 0x8a6f4a);
    }
  }

  var PLACES = [
    { n: 'المدينة القديمة', x: -34, z: -30, k: 'city' },
    { n: 'المصنع', x: 34, z: -34, k: 'factory' },
    { n: 'المزرعة', x: -38, z: 30, k: 'farm' },
    { n: 'المستشفى', x: 12, z: 6, k: 'city' },
    { n: 'الميناء', x: 44, z: 34, k: 'port' },
    { n: 'السوق', x: -6, z: -52, k: 'town' },
    { n: 'القرية', x: 40, z: -2, k: 'town' },
    { n: 'المحطة', x: -50, z: -2, k: 'town' },
    { n: 'الجبل', x: 6, z: 48, k: 'hill' },
    { n: 'الجامع', x: -20, z: 52, k: 'mosque' },
    { n: 'الملعب', x: -62, z: 40, k: 'stadium' },
    { n: 'محطة البنزين', x: 62, z: 14, k: 'gas' },
    { n: 'البرج', x: -30, z: -64, k: 'tower' },
    { n: 'المدرسة', x: 58, z: 58, k: 'school' },
    { n: 'الكوبري', x: -58, z: -50, k: 'bridge' }
  ];

  function buildPlace(p) {
    add('circle', p.k === 'hill' ? 0x8a8468 : 0x9a9276, p.x, 0.02, p.z, p.k === 'city' ? 15 : 11, p.k === 'city' ? 15 : 11, 1, -Math.PI / 2, 0);
    places.push(p);
    var i, a, r;
    if (p.k === 'city') {
      for (i = 0; i < 5; i++) {
        a = i / 5 * 6.28 + rand(-.4, .4); r = rand(4, 11);
        house(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, rand(5, 8), rand(5, 8), rand(3, 6), 0x9c8f7d, 0x6d6257);
      }
      addBlock(p.x + rand(-4, 4), p.z + rand(-4, 4), 4, 11, 4, 0x8d8272);
    } else if (p.k === 'factory') {
      addBlock(p.x, p.z, 20, 7, 13, 0x8d9298);
      addBlock(p.x - 12, p.z + 4, 3, 16, 3, 0x7c8288);
      for (i = 0; i < 6; i++) addBlock(p.x + rand(-12, 12), p.z + rand(-9, 9), 1.4, rand(0.8, 1.4), 1.4, 0xb0a06a);
      interiors.push({ x: p.x, z: p.z - 9, w: 8, d: 3 });
    } else if (p.k === 'farm') {
      for (i = 0; i < 3; i++) house(p.x + (i - 1) * 9, p.z + rand(-4, 4), 6, 6, 3.2, 0xa8865f, 0x7a5f43);
      for (i = 0; i < 14; i++) {
        add('box', 0xc9b06b, p.x + rand(-16, 16), 0.55, p.z + rand(-12, 12), 1.6, 1.1, 1.6);
      }
    } else if (p.k === 'port') {
      for (i = 0; i < 4; i++) addBlock(p.x + rand(-12, 12), p.z + rand(-10, 10), rand(3, 5), rand(2, 3), rand(3, 5), pick([0xb04a3a, 0x3a6bb0, 0xc9a13a]));
      for (i = 0; i < 3; i++) addBlock(p.x + rand(-14, 14), p.z + rand(-12, 12), 8, 1.2, 3, 0x6b6f73);
    } else if (p.k === 'mosque') {
      house(p.x, p.z, 15, 11, 5.2, 0xc7bda2, 0x8f8468);
      add('ico', 0x6f8f7a, p.x, 5.2 + 1.5, p.z, 4.6, 2.8, 4.6, 0, 0);
      add('cyl', 0x6f8f7a, p.x, 5.2 + 3.0, p.z, 0.55, 1.2, 0.55);
      // minaret
      var mx = p.x + 8.5, mz = p.z + 3.5;
      add('cyl', 0xd6cdb2, mx, 7, mz, 1.15, 14, 1.15);
      add('cyl', 0xb9ad94, mx, 9.4, mz, 1.7, 0.4, 1.7);
      add('cyl', 0xd6cdb2, mx, 11.6, mz, 0.95, 4, 0.95);
      add('cone', 0x5f7f6b, mx, 14.4, mz, 1.4, 2.2, 1.4);
      addBlock(mx, mz, 2.2, 1.2, 2.2, 0xb9ad94);
      // courtyard wall with an opening
      addBlock(p.x - 9.5, p.z + 7.5, 12, 1.6, 0.5, 0xbfb397);
      addBlock(p.x + 9.5, p.z + 7.5, 6, 1.6, 0.5, 0xbfb397);
      addBlock(p.x - 15.2, p.z + 2, 0.5, 1.6, 11, 0xbfb397);
      addBlock(p.x + 15.2, p.z + 2, 0.5, 1.6, 11, 0xbfb397);
      for (i = 0; i < 4; i++) addTree(p.x - 12 + i * 8, p.z + 10.5, rand(0.9, 1.2));
      add('box', 0x8a7f66, p.x, 0.05, p.z + 9.5, 20, 0.06, 7);
      interiors.push({ x: p.x, z: p.z, w: 12, d: 8 });
    } else if (p.k === 'stadium') {
      // field, then stands around it with gaps at the corners
      add('circle', 0x4f7a44, p.x, 0.03, p.z, 15, 15, 1, -Math.PI / 2, 0);
      add('box', 0xd8d3c4, p.x, 0.045, p.z, 18, 0.05, 0.35);
      add('circle', 0xd8d3c4, p.x, 0.05, p.z, 4.5, 4.5, 1, -Math.PI / 2, 0);
      addBlock(p.x, p.z - 17.6, 34, 5.0, 4.4, 0x9a9384);
      addBlock(p.x, p.z + 17.6, 34, 5.0, 4.4, 0x9a9384);
      addBlock(p.x - 17.6, p.z, 4.4, 5.0, 30, 0x9a9384);
      addBlock(p.x + 17.6, p.z, 4.4, 5.0, 30, 0x9a9384);
      // stepped rows in front of each stand
      for (i = 0; i < 3; i++) {
        var st = 1.0 + i * 1.5;
        add('box', 0x8b8478, p.x, st, p.z - 15.2 + i * 0.9, 32, st * 2, 0.85);
        add('box', 0x8b8478, p.x, st, p.z + 15.2 - i * 0.9, 32, st * 2, 0.85);
      }
      // roof over the two long sides
      add('box', 0xd8d3c4, p.x, 6.1, p.z - 17.6, 35, 0.35, 6.5);
      add('box', 0xd8d3c4, p.x, 6.1, p.z + 17.6, 35, 0.35, 6.5);
      for (i = 0; i < 5; i++) {
        add('box', 0x3d5f8a, p.x - 14 + i * 7, 3.5, p.z - 16.4, 5, 0.5, 0.6);
        add('box', 0x3d5f8a, p.x - 14 + i * 7, 3.5, p.z + 16.4, 5, 0.5, 0.6);
      }
      // floodlight masts
      for (i = 0; i < 4; i++) {
        var fa = i / 4 * 6.283 + 0.78;
        var fx = p.x + Math.cos(fa) * 20, fz = p.z + Math.sin(fa) * 20;
        add('cyl', 0x8f9aa6, fx, 8, fz, 0.28, 16, 0.28);
        add('box', 0xfff3d0, fx, 16.2, fz, 2.4, 0.9, 0.35, 0, Math.atan2(fz, fx));
        blockers.push({ x: fx, z: fz, hw: 0.5, hd: 0.5 });
      }
    } else if (p.k === 'gas') {
      // canopy on four pillars, pumps under it, a small shop and a truck
      for (i = 0; i < 4; i++) {
        var gx2 = p.x + (i % 2 ? 4.6 : -4.6), gz2 = p.z + (i < 2 ? -3.4 : 3.4);
        add('cyl', 0x9aa2ab, gx2, 2.6, gz2, 0.32, 5.2, 0.32);
        blockers.push({ x: gx2, z: gz2, hw: 0.4, hd: 0.4 });
      }
      add('box', 0xd8dde3, p.x, 5.35, p.z, 13, 0.35, 9.6);
      add('box', 0xc94a3a, p.x, 5.6, p.z, 13.2, 0.18, 9.8);
      for (i = 0; i < 2; i++) {
        var px2 = p.x - 2.2 + i * 4.4;
        addBlock(px2, p.z, 1.1, 1.7, 1.1, 0xe4e0d6);
        add('box', 0x2b3138, px2, 1.9, p.z, 1.2, 0.5, 1.2);
      }
      house(p.x + 11, p.z - 6, 8, 7, 3.4, 0xb9b3a4, 0x7d7466);
      addCar(p.x - 9, p.z + 7.5, 0.2, 0xb0a08a);
      add('box', 0x2f6b3a, p.x, 0.02, p.z - 0.2, 16, 0.04, 12);
    } else if (p.k === 'tower') {
      // three floors with ledges you can fight around, and a stair block outside
      addBlock(p.x, p.z, 13, 12, 13, 0x9aa0a8);
      add('box', 0x7d838b, p.x, 4.1, p.z, 14, 0.3, 14);
      add('box', 0x7d838b, p.x, 8.1, p.z, 14, 0.3, 14);
      add('box', 0x6f757d, p.x, 12.2, p.z, 13.6, 0.4, 13.6);
      for (i = 0; i < 3; i++) {
        add('box', 0x2b3138, p.x - 3.2 + i * 3.2, 2.4 + (i % 2) * 4, p.z - 6.55, 1.9, 1.5, 0.12);
        add('box', 0x2b3138, p.x + 6.55, 2.4 + i * 3.4, p.z - 3.2 + i * 3.2, 0.12, 1.5, 1.9);
      }
      addBlock(p.x + 8.6, p.z + 8.6, 4, 3, 4, 0x8d9298);
      addBlock(p.x - 8.6, p.z + 8.6, 4, 3, 4, 0x8d9298);
      addCar(p.x - 9, p.z - 8, 1.6, 0x556070);
      interiors.push({ x: p.x, z: p.z - 0.5, w: 9, d: 9 });
    } else if (p.k === 'school') {
      // long classroom block, a yard with a small pitch and a fence
      house(p.x, p.z - 4, 17, 9, 4.4, 0xd6cba8, 0x8a7f66);
      house(p.x - 10, p.z + 6, 7, 6, 3.4, 0xcfc4a2, 0x847a62);
      addBlock(p.x + 2, p.z + 13, 30, 1.7, 0.45, 0xbfb79c);
      addBlock(p.x - 13, p.z + 4, 0.45, 1.7, 18, 0xbfb79c);
      addBlock(p.x + 17, p.z + 4, 0.45, 1.7, 18, 0xbfb79c);
      add('box', 0x5f8f4a, p.x + 2, 0.03, p.z + 5, 22, 0.04, 13);
      add('box', 0xe4e0d6, p.x + 2, 0.06, p.z + 5, 22, 0.02, 0.3);
      add('box', 0xe4e0d6, p.x + 2, 0.06, p.z + 5, 0.3, 0.02, 13);
      add('cyl', 0xdfe3e8, p.x - 12, 4.5, p.z + 12, 0.1, 9, 0.1);
      add('box', 0xc94a3a, p.x - 11.2, 8.2, p.z + 12, 1.6, 1.0, 0.05);
      addCar(p.x + 12, p.z + 11, 0.15, 0xd8b23a);
      interiors.push({ x: p.x, z: p.z + 2, w: 12, d: 8 });
    } else if (p.k === 'bridge') {
      // a viaduct you can walk under: pillars are solid, the deck is above your head
      for (i = 0; i < 6; i++) {
        var bx2 = p.x - 20 + i * 8;
        add('box', 0x9a9488, bx2, 2.6, p.z - 4.2, 1.5, 5.2, 1.5);
        add('box', 0x9a9488, bx2, 2.6, p.z + 4.2, 1.5, 5.2, 1.5);
        blockers.push({ x: bx2, z: p.z - 4.2, hw: 0.8, hd: 0.8 });
        blockers.push({ x: bx2, z: p.z + 4.2, hw: 0.8, hd: 0.8 });
      }
      add('box', 0xa8a296, p.x, 5.5, p.z, 44, 0.7, 10.5);
      add('box', 0x8f897d, p.x, 6.0, p.z - 5.1, 44, 0.9, 0.35);
      add('box', 0x8f897d, p.x, 6.0, p.z + 5.1, 44, 0.9, 0.35);
      add('box', 0x6f6a5c, p.x, 0.03, p.z, 46, 0.05, 8);
      for (i = 0; i < 5; i++) addBlock(p.x - 16 + i * 8, p.z + rand(-2, 2), 1.2, 1.0, 1.2, 0x8a6f4a);
      addCar(p.x - 6, p.z, 1.57, 0x5a6070);
      interiors.push({ x: p.x, z: p.z, w: 10, d: 6 });
    } else if (p.k === 'hill') {
      for (i = 0; i < 9; i++) addRock(p.x + rand(-14, 14), p.z + rand(-14, 14), rand(1.4, 3.4));
      addBlock(p.x, p.z, 6, 2.2, 6, 0x8f8b76);
    } else {
      for (i = 0; i < 4; i++) house(p.x + rand(-13, 13), p.z + rand(-13, 13), rand(4.5, 6.5), rand(4.5, 6.5), rand(2.6, 4), pick([0xa89a86, 0x9d8f7c]), 0x6f6459);
    }
  }
  PLACES.forEach(buildPlace);

  // roads between a few places, fences round the farm, a couple of wrecked cars
  addRoad(-34, -30, 12, 6);
  addRoad(12, 6, 44, 34);
  addRoad(-6, -52, -34, -30);
  addRoad(34, -34, 40, -2);
  addRoad(-50, -2, -38, 30);
  for (var fi = 0; fi < 5; fi++) addFence(-38 + (fi - 2) * 4.2, 40, 4.0, 0);
  addFence(-46, 30, 8, Math.PI / 2);
  addCar(-22, -14, 0.4, 0x8a4a3a);
  addCar(20, 20, 1.1, 0x3f5566);
  addCar(-4, -36, 2.2, 0x5a5f52);
  addHills();

  // ground detail so the map does not read as empty grass
  for (var gi = 0; gi < 520; gi++) {
    var ga = rand(0, 6.283), gr = rand(6, CFG.mapR - 3);
    var gx = Math.cos(ga) * gr, gz = Math.sin(ga) * gr;
    var gNear = false;
    for (var gpi = 0; gpi < places.length; gpi++) {
      if (Math.hypot(gx - places[gpi].x, gz - places[gpi].z) < 9) { gNear = true; break; }
    }
    if (gNear) continue;
    if (Math.random() < 0.72) addTuft(gx, gz); else addBush(gx, gz);
  }

  // scattered cover between places
  for (var i = 0; i < 90; i++) {
    var a = rand(0, 6.283), r = rand(12, CFG.mapR - 6);
    var x = Math.cos(a) * r, z = Math.sin(a) * r;
    var near = false;
    for (var pi = 0; pi < places.length; pi++) {
      if (Math.hypot(x - places[pi].x, z - places[pi].z) < 16) { near = true; break; }
    }
    if (near) continue;
    if (Math.random() < 0.55) addTree(x, z); else addRock(x, z);
  }

  /* merge every static prop into one mesh per shape+colour: a handful of draw calls instead of hundreds */
  function flushStatic() {
    var groups = {};
    for (var i = 0; i < STATIC.length; i++) {
      var m = STATIC[i];
      var key = m.g + '|' + m.c;
      if (!groups[key]) groups[key] = { g: m.g, c: m.c, list: [] };
      groups[key].list.push(m);
    }
    var mtx = new T.Matrix4(), quat = new T.Quaternion(), eul = new T.Euler(), vec = new T.Vector3(), scl = new T.Vector3();
    Object.keys(groups).forEach(function (key) {
      var grp = groups[key], base = GEO[grp.g];
      var pos = [], nor = [], uv = [];
      for (var j = 0; j < grp.list.length; j++) {
        var it = grp.list[j];
        var g2 = base.clone().toNonIndexed();
        eul.set(it.rx, it.ry, 0);
        quat.setFromEuler(eul);
        mtx.compose(vec.set(it.x, it.y, it.z), quat, scl.set(it.sx, it.sy, it.sz));
        g2.applyMatrix4(mtx);
        var pa = g2.attributes.position.array, na = g2.attributes.normal.array;
        var ua = g2.attributes.uv ? g2.attributes.uv.array : null;
        for (var k = 0; k < pa.length; k++) pos.push(pa[k]);
        for (var k2 = 0; k2 < na.length; k2++) nor.push(na[k2]);
        if (ua) for (var k3 = 0; k3 < ua.length; k3++) uv.push(ua[k3]);
        g2.dispose();
      }
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      if (uv.length) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      var mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ color: grp.c }));
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
    });
    STATIC.length = 0;
  }
  flushStatic();

  /* ---------------------------------------------------------- cover map */
  var coverPts = [];
  (function () {
    for (var i = 0; i < blockers.length; i++) {
      var b = blockers[i];
      if (b.hw < 0.34 && b.hd < 0.34) continue;
      var ox = b.hw + 0.95, oz = b.hd + 0.95;
      var cands = [[b.x, b.z - oz], [b.x, b.z + oz], [b.x - ox, b.z], [b.x + ox, b.z]];
      for (var c = 0; c < 4; c++) {
        var p = cands[c];
        if (p[0] < -CFG.mapR + 3 || p[0] > CFG.mapR - 3 || p[1] < -CFG.mapR + 3 || p[1] > CFG.mapR - 3) continue;
        if (!freeSpot(p[0], p[1], 0.55)) continue;
        coverPts.push({ x: p[0], z: p[1], bx: b.x, bz: b.z });
      }
    }
  })();
  function coverNear(x, z, tx, tz, maxD) {
    var best = null, bestScore = 1e9;
    for (var i = 0; i < coverPts.length; i++) {
      var c = coverPts[i];
      var d = Math.hypot(c.x - x, c.z - z);
      if (d > maxD || d < 0.6) continue;
      if (los(c.x, c.z, tx, tz)) continue;
      var dt2 = Math.hypot(c.x - tx, c.z - tz);
      if (dt2 < 6) continue;
      var score = d + dt2 * 0.4;
      if (score < bestScore) { bestScore = score; best = c; }
    }
    return best;
  }

  /* ------------------------------------------------------------------ zone */
  var zone = { cx: 0, cz: 0, r: CFG.mapR + 6, phase: 0, t: 0, state: 'wait', target: null };
  var ZONE = [
    { r: 56, wait: 22, shrink: 26, dmg: 1 },
    { r: 40, wait: 18, shrink: 22, dmg: 2 },
    { r: 26, wait: 15, shrink: 20, dmg: 4 },
    { r: 15, wait: 12, shrink: 16, dmg: 7 },
    { r: 7, wait: 10, shrink: 14, dmg: 11 },
    { r: 2.5, wait: 8, shrink: 12, dmg: 16 }
  ];
  function zoneTex() {
    var c = document.createElement('canvas'); c.width = 16; c.height = 128;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 128, 0, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    grad.addColorStop(1, 'rgba(255,255,255,0.02)');
    g.fillStyle = grad; g.fillRect(0, 0, 16, 128);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    for (var y = 0; y < 128; y += 10) g.fillRect(0, y, 16, 1.5);
    return new T.CanvasTexture(c);
  }
  var zoneWall = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 64, 1, true),
    new T.MeshBasicMaterial({ color: 0xff74b4, map: zoneTex(), transparent: true, opacity: 0.4, side: T.DoubleSide, depthWrite: false, fog: true })
  );
  zoneWall.position.y = 7; scene.add(zoneWall);
  var zoneRing = new T.Mesh(new T.RingGeometry(0.985, 1, 96), new T.MeshBasicMaterial({ color: 0xff8fc6, transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false }));
  zoneRing.rotation.x = -Math.PI / 2; zoneRing.position.y = 0.06; scene.add(zoneRing);

  function setZoneRadius(r) {
    zone.r = r;
    zoneWall.scale.set(r, 9, r);
    zoneRing.scale.set(r, r, 1);
    zoneWall.position.set(zone.cx, 4.5, zone.cz);
    zoneRing.position.set(zone.cx, 0.06, zone.cz);
  }
  setZoneRadius(zone.r);

  /* ------------------------------------------------------------------ plane + parachute */
  var plane = new T.Group();
  (function () {
    var fus = new T.Mesh(geoBox, mat(0xb9c2cc)); fus.scale.set(1.3, 1.2, 9); plane.add(fus);
    var wing = new T.Mesh(geoBox, mat(0xd8dee6)); wing.scale.set(11, 0.22, 1.8); wing.position.y = 0.2; plane.add(wing);
    var tail = new T.Mesh(geoBox, mat(0xd8dee6)); tail.scale.set(4, 0.2, 1.1); tail.position.set(0, 0.35, 4.1); plane.add(tail);
    var fin = new T.Mesh(geoBox, mat(0xd8dee6)); fin.scale.set(0.22, 1.5, 1.2); fin.position.set(0, 0.9, 4.1); plane.add(fin);
    var nose = new T.Mesh(geoBox, mat(0x8f9aa6)); nose.scale.set(1.0, 1.0, 1.4); nose.position.z = -4.6; plane.add(nose);
    plane.visible = false; scene.add(plane);
  })();
  var chute = new T.Group();
  (function () {
    var canopy = new T.Mesh(new T.ConeGeometry(2.4, 1.4, 14, 1, true),
      new T.MeshLambertMaterial({ color: 0xff8a3d, side: T.DoubleSide }));
    canopy.position.y = 6.2; chute.add(canopy);
    for (var i = 0; i < 4; i++) {
      var cord = new T.Mesh(geoBox, mat(0x33383f));
      cord.scale.set(0.06, 3.2, 0.06);
      var a = i / 4 * 6.283;
      cord.position.set(Math.cos(a) * 1.5, 4.4, Math.sin(a) * 1.5);
      chute.add(cord);
    }
    chute.visible = false; scene.add(chute);
  })();
  var planeSpeed = 26;
  function jumpFromPlane() {
    if (player.dphase !== 'plane') return;
    player.dphase = 'fall';
    plane.visible = false;
    player.y = plane.position.y;
    player.pos.set(clamp(plane.position.x, -CFG.mapR + 5, CFG.mapR - 5), 0,
                   clamp(plane.position.z, -CFG.mapR + 5, CFG.mapR - 5));
    if (el.fireBtn) el.fireBtn.textContent = 'اطلق';
    banner('انزل بالباراشوت', 1300);
    SFX.land();
  }

  /* ------------------------------------------------------------------ player */
  var W = {
    pistol: { id: 'pistol', n: 'مسدس', dmg: 17, rof: 0.28, mag: 12, spread: 2.4, range: 55, res: 999, reload: 0.95, kick: 0.6, tracer: 0xffe6a0, model: 'pistol', zoom: 50 },
    smg: { id: 'smg', n: 'رشاش', dmg: 12, rof: 0.075, mag: 36, spread: 3.6, range: 60, res: 180, reload: 1.1, kick: 0.5, tracer: 0xffe6a0, model: 'smg', zoom: 44 },
    rifle: { id: 'rifle', n: 'بندقية', dmg: 24, rof: 0.15, mag: 30, spread: 1.9, range: 110, res: 150, reload: 1.5, kick: 0.95, tracer: 0xffe6a0, model: 'rifle', zoom: 33 },
    sniper: { id: 'sniper', n: 'قناصة', dmg: 82, rof: 1.15, mag: 5, spread: 0.45, range: 220, res: 30, reload: 2.2, kick: 1.7, tracer: 0xd8f4ff, model: 'sniper', zoom: 23 },
    shotgun: { id: 'shotgun', n: 'شوزن', dmg: 15, rof: 0.8, mag: 6, spread: 9, range: 34, res: 36, reload: 2.4, kick: 1.6, pellets: 8, falloff: [7, 26, 0.22], tracer: 0xffd08a, model: 'shotgun', zoom: 47 },
    lmg: { id: 'lmg', n: 'رشاش تقيل', dmg: 16, rof: 0.075, mag: 80, spread: 4.6, range: 85, res: 240, reload: 3.3, kick: 1.15, tracer: 0xffcf6a, model: 'lmg', zoom: 38 }
  };

  var player = {
    pos: new T.Vector3(0, 0, 0), yaw: 0, pitch: 0, hp: CFG.maxHp, armor: 0,
    weapon: W.pistol, mag: W.pistol.mag, res: W.pistol.res,
    alive: true, y: 0, vy: 0, lastShot: 0, reloadEnd: 0, kick: 0, bob: 0, hurtT: 0, kills: 0,
    punch: 0, punchV: 0, drawUntil: 0
  };

  var G = { state: 'menu', time: 0, botsAlive: 0, place: 0, best: 0 };
  try { G.best = +(localStorage.getItem('maydan2-best') || 0); } catch (e) { }

  /* ------------------------------------------------------------------ gun view model */
  var gunRoot = new T.Group();
  gunRoot.position.set(0.255, -0.215, -0.54);
  gunRoot.rotation.set(0.05, -0.15, 0.02);
  gunRoot.scale.setScalar(0.64);
  camera.add(gunRoot);
  var matGun = new T.MeshBasicMaterial({ color: 0x424d5b });
  var matGun2 = new T.MeshBasicMaterial({ color: 0x252d38 });
  var matGun3 = new T.MeshBasicMaterial({ color: 0x353f4d });
  var matHand = new T.MeshBasicMaterial({ color: 0x7d5f4c });
  var matWood = new T.MeshBasicMaterial({ color: 0x6b4a2f });
  var GUNS = {}, MUZZLE_Z = {};
  function buildGun(id) {
    var g = new T.Group();
    function pp(m, w, h, d, x, y, z, rx) {
      var o = new T.Mesh(geoBox, m);
      o.scale.set(w, h, d); o.position.set(x, y, z);
      if (rx) o.rotation.x = rx;
      g.add(o); return o;
    }
    if (id === 'pistol') {
      pp(matGun, 0.085, 0.105, 0.34, 0, 0, -0.05);
      pp(matGun2, 0.045, 0.045, 0.32, 0, 0.012, -0.36);
      pp(matGun2, 0.062, 0.15, 0.075, 0, -0.1, 0.09, -0.28);
      pp(matGun3, 0.07, 0.085, 0.16, 0, -0.005, 0.15);
      pp(matHand, 0.075, 0.075, 0.1, 0, -0.115, 0.075);
      pp(matHand, 0.07, 0.07, 0.11, 0, -0.085, -0.28);
      MUZZLE_Z[id] = -0.5;
    } else if (id === 'smg') {
      pp(matGun2, 0.075, 0.1, 0.42, 0, 0, -0.08);
      pp(matGun, 0.05, 0.05, 0.26, 0, 0.015, -0.42);
      pp(matGun3, 0.055, 0.22, 0.1, 0, -0.16, -0.1);
      pp(matGun3, 0.05, 0.16, 0.08, 0, -0.12, 0.1, -0.22);
      pp(matGun, 0.045, 0.05, 0.22, 0, 0.02, 0.2);
      pp(matHand, 0.075, 0.075, 0.1, 0, -0.11, 0.09);
      pp(matHand, 0.07, 0.07, 0.11, 0, -0.11, -0.32);
      MUZZLE_Z[id] = -0.56;
    } else if (id === 'rifle') {
      pp(matGun, 0.08, 0.1, 0.5, 0, 0, -0.1);
      pp(matGun2, 0.042, 0.042, 0.6, 0, 0.014, -0.62);
      pp(matGun3, 0.05, 0.2, 0.1, 0, -0.14, -0.06);
      pp(matGun3, 0.05, 0.15, 0.075, 0, -0.1, 0.12, -0.25);
      pp(matWood, 0.06, 0.11, 0.34, 0, -0.01, 0.3);
      pp(matGun2, 0.03, 0.035, 0.16, 0, 0.075, -0.14);
      pp(matHand, 0.075, 0.075, 0.1, 0, -0.11, 0.1);
      pp(matHand, 0.07, 0.07, 0.11, 0, -0.11, -0.34);
      MUZZLE_Z[id] = -0.92;
    } else if (id === 'sniper') {
      pp(matGun, 0.075, 0.095, 0.55, 0, 0, -0.12);
      pp(matGun2, 0.036, 0.036, 0.95, 0, 0.014, -0.85);
      pp(matGun3, 0.06, 0.06, 0.3, 0, 0.105, -0.16);
      pp(matGun3, 0.075, 0.075, 0.05, 0, 0.105, -0.32);
      pp(matGun3, 0.075, 0.075, 0.05, 0, 0.105, 0.0);
      pp(matWood, 0.065, 0.13, 0.4, 0, -0.015, 0.34);
      pp(matGun3, 0.05, 0.2, 0.09, 0, -0.14, -0.02);
      pp(matGun2, 0.02, 0.16, 0.02, -0.05, -0.18, -0.55);
      pp(matGun2, 0.02, 0.16, 0.02, 0.05, -0.18, -0.55);
      pp(matHand, 0.075, 0.075, 0.1, 0, -0.11, 0.1);
      MUZZLE_Z[id] = -1.32;
    } else if (id === 'shotgun') {
      pp(matGun, 0.09, 0.11, 0.5, 0, 0, -0.1);
      pp(matGun2, 0.062, 0.062, 0.78, 0, 0.02, -0.62);
      pp(matGun3, 0.05, 0.05, 0.5, 0, -0.06, -0.56);
      pp(matGun3, 0.06, 0.07, 0.16, 0, -0.06, -0.4);
      pp(matWood, 0.07, 0.14, 0.4, 0, -0.02, 0.32);
      pp(matGun3, 0.05, 0.15, 0.08, 0, -0.11, 0.1, -0.25);
      pp(matHand, 0.075, 0.075, 0.1, 0, -0.12, 0.08);
      pp(matHand, 0.07, 0.07, 0.11, 0, -0.12, -0.42);
      MUZZLE_Z[id] = -1.02;
    } else {
      pp(matGun, 0.1, 0.12, 0.58, 0, 0, -0.12);
      pp(matGun2, 0.055, 0.055, 0.72, 0, 0.02, -0.7);
      pp(matGun3, 0.11, 0.24, 0.26, 0, -0.16, -0.06);
      pp(matGun3, 0.05, 0.16, 0.08, 0, -0.12, 0.14, -0.25);
      pp(matWood, 0.065, 0.12, 0.34, 0, -0.01, 0.34);
      pp(matGun2, 0.02, 0.18, 0.02, -0.06, -0.2, -0.66);
      pp(matGun2, 0.02, 0.18, 0.02, 0.06, -0.2, -0.66);
      pp(matHand, 0.075, 0.075, 0.1, 0, -0.12, 0.1);
      MUZZLE_Z[id] = -1.06;
    }
    g.visible = false;
    gunRoot.add(g);
    GUNS[id] = g;
    return g;
  }
  ['pistol', 'smg', 'rifle', 'sniper', 'shotgun', 'lmg'].forEach(buildGun);
  var muzzle = new T.Mesh(new T.PlaneGeometry(0.3, 0.3), new T.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
  gunRoot.add(muzzle);
  function syncGun() {
    var id = player.weapon.model;
    for (var k in GUNS) GUNS[k].visible = (k === id);
    muzzle.position.set(0, 0.014, MUZZLE_Z[id] || -0.6);
  }
  scene.add(camera);


  /* ------------------------------------------------------------------ bots */
  var bots = [];
  var BOT_NAMES = ['سيف', 'كريم', 'يوسف', 'مصطفى', 'زياد', 'حمزة', 'عمر', 'ادهم', 'فارس', 'بلال', 'رامي', 'شادي', 'نور', 'طه', 'حسن', 'علي', 'مروان', 'خالد', 'طارق', 'سمير', 'جابر', 'وليد', 'نبيل', 'عماد'];
  var BOT_COLORS = [0x3b6ea5, 0x7a4b8c, 0x2f7d6b, 0x9a5a3a, 0x5a5f6b, 0x8c6b2f];

  var SKINS = [0xd8b48c, 0xc79a6b, 0xa97c50, 0x8a5f3c];
  var PANTS = [0x33383f, 0x2c3138, 0x4a4438, 0x39404a];
  var HELMETS = [0x3d4650, 0x5a5340, 0x33402f];
  var VC_MAT = new T.MeshLambertMaterial({ vertexColors: true });
  function mergeColored(specs) {
    var pos = [], nor = [], col = [];
    var mtx = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3();
    for (var i = 0; i < specs.length; i++) {
      var sp = specs[i];
      var base = sp[7] === 'sphere' ? geoSphere : geoBox;
      var g = base.clone().toNonIndexed();
      mtx.compose(v.set(sp[3], sp[4], sp[5]), q, sc.set(sp[0], sp[1], sp[2]));
      g.applyMatrix4(mtx);
      var pa = g.attributes.position.array, na = g.attributes.normal.array;
      var c = new T.Color(sp[6]);
      for (var k = 0; k < pa.length; k += 3) { pos.push(pa[k], pa[k + 1], pa[k + 2]); col.push(c.r, c.g, c.b); }
      for (var k2 = 0; k2 < na.length; k2++) nor.push(na[k2]);
      g.dispose();
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    return geo;
  }
  var BOT_CACHE = {};
  function botParts(c) {
    var skin = pick(SKINS), pants = pick(PANTS);
    var helmC = Math.random() < 0.65 ? pick(HELMETS) : 0;
    var key = c + '|' + skin + '|' + pants + '|' + helmC;
    if (BOT_CACHE[key]) return BOT_CACHE[key];
    var torso = [
      [0.5, 0.26, 0.3, 0, 0.9, 0, pants],
      [0.58, 0.56, 0.34, 0, 1.26, 0, c],
      [0.62, 0.38, 0.4, 0, 1.3, 0, 0x2b3138],
      [0.15, 0.1, 0.15, 0, 1.58, 0, skin],
      [0.29, 0.3, 0.29, 0, 1.75, 0, skin],
      [0.42, 0.46, 0.22, 0, 1.28, 0.26, 0x2b2f36]
    ];
    if (helmC) torso.push([0.21, 0.16, 0.21, 0, 1.87, 0, helmC, 'sphere']);
    var leg = [
      [0.19, 0.44, 0.22, 0, -0.22, 0, pants],
      [0.17, 0.4, 0.2, 0, -0.62, 0, pants],
      [0.19, 0.13, 0.28, 0, -0.84, -0.03, 0x1d2229]
    ];
    var arm = [
      [0.15, 0.34, 0.16, 0, -0.16, 0, c],
      [0.14, 0.3, 0.15, 0, -0.46, 0, skin]
    ];
    var out = { torso: mergeColored(torso), leg: mergeColored(leg), arm: mergeColored(arm) };
    BOT_CACHE[key] = out;
    return out;
  }
  function makeBot(c) {
    var g = new T.Group();
    var parts = botParts(c);

    g.add(new T.Mesh(parts.torso, VC_MAT));

    function limb(geo, x, y) {
      var pivot = new T.Group();
      pivot.position.set(x, y, 0);
      pivot.add(new T.Mesh(geo, VC_MAT));
      g.add(pivot);
      return pivot;
    }
    var legL = limb(parts.leg, -0.14, 0.82), legR = limb(parts.leg, 0.14, 0.82);
    var armL = limb(parts.arm, -0.34, 1.46), armR = limb(parts.arm, 0.34, 1.46);

    var rg = new T.Mesh(geoBox, mat(0x1d2229));
    rg.scale.set(0.08, 0.08, 0.62); rg.position.set(0.2, 1.12, -0.34); g.add(rg);

    var fl = new T.Mesh(new T.PlaneGeometry(0.55, 0.55), new T.MeshBasicMaterial({
      color: 0xffd08a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false
    }));
    fl.position.set(0.2, 1.12, -0.68); fl.visible = false; g.add(fl);
    var alertM = new T.Mesh(new T.SphereGeometry(0.12, 6, 5), new T.MeshBasicMaterial({ color: 0xff3b30 }));
    alertM.position.set(0, 2.05, 0); alertM.visible = false; g.add(alertM);

    g.userData.legs = [legL, legR];
    g.userData.arms = [armL, armR];
    g.userData.flash = fl;
    g.userData.alert = alertM;
    g.userData.small = [armL, armR, rg];
    g.scale.setScalar(rand(0.94, 1.07));
    return g;
  }

  var pbody = new T.Group();
  (function () {
    var parts = botParts(0x2f6f9f);
    pbody.add(new T.Mesh(parts.torso, VC_MAT));
    function limb(geo, x, y) {
      var pv = new T.Group(); pv.position.set(x, y, 0);
      pv.add(new T.Mesh(geo, VC_MAT)); pbody.add(pv); return pv;
    }
    pbody.userData.legs = [limb(parts.leg, -0.14, 0.82), limb(parts.leg, 0.14, 0.82)];
    pbody.userData.arms = [limb(parts.arm, -0.34, 1.46), limb(parts.arm, 0.34, 1.46)];
    pbody.visible = false;
    scene.add(pbody);
  })();

  function spawnBot(i) {
    var p = (i % 4 === 3)
      ? { x: rand(-CFG.mapR + 26, CFG.mapR - 26), z: rand(-CFG.mapR + 26, CFG.mapR - 26) }
      : places[i % places.length];
    var a = rand(0, 6.283), r = rand(4, 30);
    var x = clamp(p.x + Math.cos(a) * r, -CFG.mapR + 4, CFG.mapR - 4);
    var z = clamp(p.z + Math.sin(a) * r, -CFG.mapR + 4, CFG.mapR - 4);
    var guard = 0;
    while (!freeSpot(x, z, 1) && guard++ < 60) {
      x = clamp(p.x + Math.cos(rand(0, 6.283)) * rand(2, 13), -CFG.mapR + 4, CFG.mapR - 4);
      z = clamp(p.z + Math.sin(rand(0, 6.283)) * rand(2, 13), -CFG.mapR + 4, CFG.mapR - 4);
    }
    var m = makeBot(pick(BOT_COLORS));
    m.position.set(x, 0, z);
    scene.add(m);
    var b = {
      id: i, name: BOT_NAMES[i % BOT_NAMES.length], mesh: m, pos: new T.Vector3(x, 0, z),
      hp: 100, alive: true, yaw: 0, target: null, cd: rand(0.6, 2.2),
      dest: new T.Vector3(x + rand(-10, 10), 0, z + rand(-10, 10)), repath: 0, kills: 0,
      phase: rand(0, 6.3), side: (i % 2) ? 1 : -1,
      mag: 22 + (i % 5) * 3, magSize: 22 + (i % 5) * 3, reloadT: 0, cov: null, covT: 0, peekT: 0, hitT: 0
    };
    bots.push(b);
    return b;
  }
  for (var bi = 0; bi < CFG.bots; bi++) spawnBot(bi);

  /* ------------------------------------------------------------------ contact shadows */
  var shadowTex = (function () {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d');
    var rad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    rad.addColorStop(0, 'rgba(0,0,0,0.5)');
    rad.addColorStop(0.6, 'rgba(0,0,0,0.22)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad; g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  var shadowGeo = new T.PlaneGeometry(1.7, 1.7);
  var shadowMat = new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.85 });
  var shadows = new T.InstancedMesh(shadowGeo, shadowMat, CFG.bots + 1);
  shadows.frustumCulled = false;
  shadows.renderOrder = 1;
  scene.add(shadows);
  var shadowMtx = new T.Matrix4(), shadowQ = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0));
  var shadowV = new T.Vector3(), shadowS = new T.Vector3(1, 1, 1);
  function updateShadows() {
    var n = 0;
    for (var i = 0; i < bots.length; i++) {
      var b = bots[i];
      if (!b.alive) continue;
      var dd = Math.hypot(b.pos.x - player.pos.x, b.pos.z - player.pos.z);
      if (dd > 45) continue;
      shadowMtx.compose(shadowV.set(b.pos.x, 0.035, b.pos.z), shadowQ, shadowS);
      shadows.setMatrixAt(n++, shadowMtx);
    }
    shadowMtx.compose(shadowV.set(player.pos.x, 0.035, player.pos.z), shadowQ, shadowS);
    shadows.setMatrixAt(n++, shadowMtx);
    shadows.count = n;
    shadows.instanceMatrix.needsUpdate = true;
  }

  /* ------------------------------------------------------------------ loot */
  var loot = [];
  var LOOT_DEF = [
    { k: 'rifle', c: 0x38e0ff, t: 'بندقية' },
    { k: 'smg', c: 0x9cff6a, t: 'رشاش' },
    { k: 'sniper', c: 0xffd166, t: 'قناصة' },
    { k: 'shotgun', c: 0xff9a3c, t: 'شوزن' },
    { k: 'lmg', c: 0xc77dff, t: 'رشاش تقيل' },
    { k: 'medkit', c: 0xff5a6e, t: 'شنطة إسعاف' },
    { k: 'armor', c: 0x7ea6ff, t: 'درع' },
    { k: 'ammo', c: 0xd9c48a, t: 'ذخيرة' }
  ];
  var LM = {
    dark: mat(0x23282f),
    metal: mat(0x8f9aa6),
    wood: mat(0x6b5335),
    white: mat(0xf1efe8),
    red: mat(0xd8443a),
    brass: mat(0xc9a13a)
  };
  var LOOT_GEO = {};
  function mergeSpecs(list) {
    var pos = [], nor = [], mtx = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3();
    for (var i = 0; i < list.length; i++) {
      var sp = list[i];
      var g = geoBox.clone().toNonIndexed();
      mtx.compose(v.set(sp[3], sp[4], sp[5]), q, sc.set(sp[0], sp[1], sp[2]));
      g.applyMatrix4(mtx);
      var pa = g.attributes.position.array, na = g.attributes.normal.array;
      for (var k = 0; k < pa.length; k++) pos.push(pa[k]);
      for (var k2 = 0; k2 < na.length; k2++) nor.push(na[k2]);
      g.dispose();
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    return geo;
  }
  function lootGeo(kind) {
    if (LOOT_GEO[kind]) return LOOT_GEO[kind];
    var B = [], D = [], dmat = LM.dark;
    function b(sx, sy, sz, x, y, z) { B.push([sx, sy, sz, x, y, z]); }
    function d(sx, sy, sz, x, y, z) { D.push([sx, sy, sz, x, y, z]); }
    if (kind === 'rifle' || kind === 'smg' || kind === 'sniper' || kind === 'shotgun' || kind === 'lmg') {
      var L = kind === 'sniper' ? 0.95 : kind === 'lmg' ? 0.86 : kind === 'shotgun' ? 0.8 : kind === 'rifle' ? 0.74 : 0.52;
      d(0.07, 0.07, L, 0, 0.02, 0);
      b(0.1, 0.14, L * 0.32, 0, -0.01, L * 0.16);
      d(0.07, 0.19, 0.1, 0, -0.14, L * 0.1);
      d(0.06, 0.11, 0.09, 0, -0.1, L * 0.32);
      d(0.08, 0.1, 0.22, 0, -0.02, L * 0.44);
      if (kind !== 'smg') d(0.05, 0.05, kind === 'sniper' ? 0.32 : 0.15, 0, 0.1, 0.02);
    } else if (kind === 'medkit') {
      b(0.4, 0.26, 0.28, 0, 0, 0);
      dmat = LM.red;
      d(0.09, 0.19, 0.3, 0, 0, 0);
      d(0.24, 0.09, 0.3, 0, 0, 0);
    } else if (kind === 'armor') {
      b(0.36, 0.34, 0.15, 0, 0, 0);
      b(0.15, 0.11, 0.17, -0.2, 0.15, 0);
      b(0.15, 0.11, 0.17, 0.2, 0.15, 0);
      d(0.3, 0.06, 0.16, 0, -0.14, 0);
    } else {
      b(0.36, 0.22, 0.26, 0, 0, 0);
      d(0.38, 0.05, 0.28, 0, 0.12, 0);
      dmat = LM.brass;
      d(0.08, 0.07, 0.03, 0, 0.02, 0.14);
    }
    LOOT_GEO[kind] = { body: mergeSpecs(B), detail: mergeSpecs(D), dmat: dmat };
    return LOOT_GEO[kind];
  }
  function spawnLoot(kind, x, z) {
    var d = LOOT_DEF.filter(function (l) { return l.k === kind; })[0];
    var g = new T.Group();
    var shape = lootGeo(kind);
    var holder = new T.Group();
    holder.add(new T.Mesh(shape.body, mat(d.c)));
    var detailMesh = new T.Mesh(shape.detail, shape.dmat);
    holder.add(detailMesh);
    holder.position.y = 0.52;
    holder.rotation.x = kind === 'medkit' || kind === 'armor' || kind === 'ammo' ? 0 : 0.12;
    holder.scale.setScalar(0.95);
    g.add(holder);
    var ring = new T.Mesh(new T.RingGeometry(0.34, 0.46, 18),
      new T.MeshBasicMaterial({ color: d.c, transparent: true, opacity: 0.32, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
    g.position.set(x, 0, z);
    scene.add(g);
    loot.push({ kind: kind, def: d, mesh: g, box: holder, detail: detailMesh, ring: ring, pos: new T.Vector3(x, 0, z), t: 0 });
  }
  // loot around places + a few in the open
  function spawnAllLoot() {
    // never drop loot inside a crate, wall or rock
    function put(kind, x, z) {
      var sp = { x: x, z: z };
      for (var t = 0; t < 12; t++) {
        if (freeSpot(sp.x, sp.z, 0.8)) break;
        sp.x = x + rand(-2.2, 2.2); sp.z = z + rand(-2.2, 2.2);
      }
      if (!freeSpot(sp.x, sp.z, 0.8)) pushOut(sp, 0.8);
      spawnLoot(kind, sp.x, sp.z);
    }
    places.forEach(function (pl) {
      var n = pl.k === 'city' ? 8 : pl.k === 'mosque' || pl.k === 'stadium' || pl.k === 'tower' || pl.k === 'gas' || pl.k === 'school' ? 7 : 5;
      for (var i = 0; i < n; i++) {
        var a = rand(0, 6.283), r = rand(1.5, 12);
        put(pick(['rifle', 'smg', 'sniper', 'shotgun', 'lmg', 'medkit', 'armor', 'ammo', 'ammo']), pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r);
      }
    });
    interiors.forEach(function (b) {
      var k = Math.random() < 0.45 ? 2 : 1;
      for (var i = 0; i < k; i++) {
        put(pick(['rifle', 'smg', 'shotgun', 'lmg', 'medkit', 'armor', 'ammo', 'sniper']),
          b.x + rand(-b.w / 2, b.w / 2), b.z + rand(-b.d / 2, b.d / 2));
      }
    });
    for (var j = 0; j < 26; j++) {
      var la = rand(0, 6.283), lr = rand(10, CFG.mapR - 6);
      put(pick(['medkit', 'ammo', 'armor', 'smg', 'shotgun']), Math.cos(la) * lr, Math.sin(la) * lr);
    }
  }
  spawnAllLoot();

  /* ------------------------------------------------------------------ fx */
  var tracers = [];
  function tracer(from, to, color) {
    var g = new T.BufferGeometry().setFromPoints([from, to]);
    var l = new T.Line(g, new T.LineBasicMaterial({ color: color || 0xffe6a0, transparent: true, opacity: 0.85 }));
    scene.add(l);
    tracers.push({ line: l, t: 0 });
  }
  var hitT = 0, flashT = 0, vigT = 0;
  function hitMark() { hitT = 0.16; el.hitmark.style.opacity = 1; }
  function damageFlash(a) { flashT = Math.max(flashT, a); }

  /* ------------------------------------------------------------------ audio */
  var AC = null, master = null;
  function initAudio() {
    if (AC) return;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = 0.3; master.connect(AC.destination);
    } catch (e) { AC = null; }
  }
  function blip(freq, dur, type, vol, slide) {
    if (!AC) return;
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'square'; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), AC.currentTime + dur);
    g.gain.value = vol == null ? 0.12 : vol;
    g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
    o.connect(g); g.connect(master);
    o.start(); o.stop(AC.currentTime + dur);
  }
  function noise(dur, vol, freq) {
    if (!AC) return;
    var n = AC.sampleRate * dur, buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = AC.createBufferSource(); s.buffer = buf;
    var f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 1800;
    var g = AC.createGain(); g.gain.value = vol || 0.2;
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  var amb = null;
  function ambient(on) {
    if (!AC) return;
    if (on && !amb) {
      var dur = 4, n = AC.sampleRate * dur, buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0), last = 0;
      for (var i = 0; i < n; i++) { last = last * 0.985 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 5; }
      var src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
      var flt = AC.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 420;
      var g = AC.createGain(); g.gain.value = 0.05;
      src.connect(flt); flt.connect(g); g.connect(master); src.start();
      amb = { src: src };
    } else if (!on && amb) {
      try { amb.src.stop(); } catch (e) { }
      amb = null;
    }
  }
  var SFX = {
    shot: function (w) {
      if (w === 'shotgun') { blip(96, 0.16, 'sawtooth', 0.16, 42); noise(0.2, 0.26, 1500); }
      else if (w === 'sniper') { blip(150, 0.1, 'square', 0.15, 55); noise(0.12, 0.2, 2200); }
      else if (w === 'lmg') { blip(120, 0.08, 'square', 0.13, 50); noise(0.1, 0.16, 2000); }
      else if (w === 'smg') { blip(300, 0.05, 'square', 0.085, 90); noise(0.05, 0.09, 3000); }
      else { blip(240, 0.07, 'square', 0.1, 60); noise(0.07, 0.12, 2600); }
    },
    hit: function () { blip(900, 0.05, 'triangle', 0.08, 1300); },
    kill: function () { blip(520, 0.09, 'triangle', 0.1, 880); },
    pickup: function (kind) {
      if (kind === 'medkit') {
        blip(560, 0.09, 'sine', 0.09, 840);
        setTimeout(function () { blip(840, 0.11, 'sine', 0.07, 1120); }, 70);
      } else if (kind === 'armor') {
        blip(430, 0.1, 'triangle', 0.09, 300); noise(0.07, 0.1, 3400);
      } else if (kind === 'ammo') {
        blip(760, 0.045, 'square', 0.06, 620);
      } else {
        blip(620, 0.08, 'sawtooth', 0.07, 1080);
        setTimeout(function () { blip(1080, 0.09, 'square', 0.06, 1400); }, 80);
      }
    },
    win: function () {
      blip(523, 0.15, 'triangle', 0.11, 523);
      setTimeout(function () { blip(659, 0.15, 'triangle', 0.11, 659); }, 150);
      setTimeout(function () { blip(784, 0.32, 'triangle', 0.12, 784); }, 300);
    },
    lose: function () {
      blip(330, 0.18, 'sawtooth', 0.09, 300);
      setTimeout(function () { blip(247, 0.2, 'sawtooth', 0.08, 200); }, 180);
      setTimeout(function () { blip(165, 0.5, 'sine', 0.09, 110); }, 380);
    },
    reload: function () { blip(320, 0.06, 'square', 0.06, 200); },
    hurt: function () { noise(0.16, 0.18, 700); blip(120, 0.14, 'sawtooth', 0.08, 60); },
    land: function () { noise(0.25, 0.2, 500); },
    zone: function () { blip(300, 0.5, 'sine', 0.09, 160); }
  };

  /* ------------------------------------------------------------------ input */
  var keys = {};
  var stick = { active: false, id: -1, x: 0, y: 0 };
  var look = { active: false, id: -1, x: 0, y: 0, moved: 0 };
  var firing = false;
  var aiming = false;
  var thirdPerson = false;

  var el = {
    hud: document.getElementById('hud'), rotate: document.getElementById('rotate'),
    ovStart: document.getElementById('ovStart'), ovEnd: document.getElementById('ovEnd'),
    killV: document.getElementById('killV'), aliveV: document.getElementById('aliveV'),
    zoneV: document.getElementById('zoneV'), hpfill: document.getElementById('hpfill'),
    hpv: document.getElementById('hpv'), armorV: document.getElementById('armorV'),
    ammoV: document.getElementById('ammoV'), ammoSub: document.getElementById('ammoSub'),
    banner: document.getElementById('banner'), pickup: document.getElementById('pickup'),
    hitmark: document.getElementById('hitmark'), vig: document.getElementById('vig'),
    flash: document.getElementById('flash'), fireBtn: document.getElementById('fireBtn'),
    scopeBtn: document.getElementById('scopeBtn'),
    reloadBtn: document.getElementById('reloadBtn'), viewBtn: document.getElementById('viewBtn'),
    stick: document.getElementById('stick'), stickKnob: document.getElementById('stickKnob'),
    perf: document.getElementById('perf'), mini: document.getElementById('mini'),
    endKicker: document.getElementById('endKicker'), endTitle: document.getElementById('endTitle'),
    endScore: document.getElementById('endScore'), endSub: document.getElementById('endSub'),
    playBtn: document.getElementById('playBtn'), againBtn: document.getElementById('againBtn')
  };
  var miniCtx = el.mini.getContext('2d');

  function banner(text, ms) {
    el.banner.textContent = text;
    el.banner.style.opacity = 1;
    el.banner.style.transform = 'scale(1)';
    clearTimeout(banner._t);
    banner._t = setTimeout(function () {
      el.banner.style.opacity = 0; el.banner.style.transform = 'scale(.94)';
    }, ms || 1600);
  }
  function pickupToast(text) {
    el.pickup.textContent = text;
    el.pickup.style.opacity = 1;
    clearTimeout(pickupToast._t);
    pickupToast._t = setTimeout(function () { el.pickup.style.opacity = 0; }, 1300);
  }

  // floating joystick: a thumb can land anywhere on the left half and drag
  function stickStart(e) {
    stick.active = true; stick.id = e.pointerId;
    stick.cx = e.clientX; stick.cy = e.clientY;
    var s = el.stick, w = s.offsetWidth || 112, h = s.offsetHeight || 112;
    s.style.left = (e.clientX - w / 2) + 'px';
    s.style.top = (e.clientY - h / 2) + 'px';
    s.style.right = 'auto'; s.style.bottom = 'auto';
    s.classList.add('on');
    stick.x = stick.y = 0;
    el.stickKnob.style.transform = 'translate(0,0)';
  }
  function stickMove(e) {
    if (!stick.active || e.pointerId !== stick.id) return;
    var dx = e.clientX - stick.cx, dy = e.clientY - stick.cy;
    var max = (el.stick.offsetWidth || 112) * 0.42;
    var d = Math.hypot(dx, dy) || 1;
    var k = Math.min(1, d / max);
    stick.x = dx / d * k; stick.y = dy / d * k;
    el.stickKnob.style.transform = 'translate(' + (stick.x * max) + 'px,' + (stick.y * max) + 'px)';
  }
  function stickEnd(e) {
    if (!stick.active || e.pointerId !== stick.id) return;
    stick.active = false; stick.x = stick.y = 0; stick.id = -1;
    el.stickKnob.style.transform = 'translate(0,0)';
    el.stick.classList.remove('on');
  }

  function isUiTarget(t) {
    return !!(t && t.closest && t.closest('button, .overlay, .ov, #ovStart, #ovEnd, .rotate'));
  }

  function onDown(e) {
    if (isUiTarget(e.target)) return;
    if (G.state !== 'play' && G.state !== 'drop') return;
    initAudio();
    var leftHalf = e.clientX < window.innerWidth * 0.52;
    if (leftHalf) {
      if (e.pointerType === 'mouse' && !stick.active) {
        // mouse: left half walks, right half looks
        e.preventDefault();
        stickStart(e);
        return;
      }
      e.preventDefault();
      stickStart(e);
      return;
    }
    if (!look.active) {
      look.active = true; look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; look.moved = 0;
    }
  }
  function onMove(e) {
    if (stick.active && e.pointerId === stick.id) { e.preventDefault(); stickMove(e); return; }
    if (!look.active || e.pointerId !== look.id) return;
    var dx = e.clientX - look.x, dy = e.clientY - look.y;
    look.x = e.clientX; look.y = e.clientY;
    look.moved += Math.abs(dx) + Math.abs(dy);
    var sens = aiming ? 0.55 : 1;
    player.yaw -= dx * 0.0042 * sens;
    player.pitch = clamp(player.pitch - dy * 0.0034 * sens, -0.85, 0.8);
  }
  function onUp(e) {
    firing = false;
    stickEnd(e);
    if (look.active && e.pointerId === look.id) { look.active = false; look.id = -1; }
  }

  window.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('blur', function () { stick.x = stick.y = 0; stick.active = false; stick.id = -1; look.active = false; firing = false; el.stick.classList.remove('on'); });
  // keep the page from scrolling or zooming under a thumb
  document.addEventListener('touchmove', function (e) { if (!isUiTarget(e.target)) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  el.fireBtn.addEventListener('pointerdown', function (e) {
    e.preventDefault(); initAudio();
    if (G.state === 'drop' && player.dphase === 'plane') { jumpFromPlane(); return; }
    firing = true;
  });
  el.fireBtn.addEventListener('pointerup', function () { firing = false; });
  el.fireBtn.addEventListener('pointercancel', function () { firing = false; });
  el.fireBtn.addEventListener('pointerleave', function () { firing = false; });
  el.reloadBtn.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation(); initAudio(); startReload(false);
  });
  el.viewBtn.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    thirdPerson = !thirdPerson;
    el.viewBtn.classList.toggle('on', thirdPerson);
  });
  el.scopeBtn.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    aiming = !aiming;
    el.scopeBtn.classList.toggle('on', aiming);
  });

  window.addEventListener('keydown', function (e) { keys[e.key.toLowerCase()] = true; });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });

  /* ------------------------------------------------------------------ fullscreen */
  function portrait() { return window.innerHeight > window.innerWidth * 1.05; }
  function goFullscreen() {
    var d = document.documentElement;
    var rq = d.requestFullscreen || d.webkitRequestFullscreen;
    if (rq && !document.fullscreenElement) {
      try { rq.call(d, { navigationUI: 'hide' }); } catch (e) { }
    }
    if (screen.orientation && screen.orientation.lock) {
      try { screen.orientation.lock('landscape').catch(function () { }); } catch (e) { }
    }
  }
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = portrait() ? 74 : 64;
    camera.updateProjectionMatrix();
    el.rotate.hidden = !portrait();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 220); });
  resize();

  /* ------------------------------------------------------------------ helpers */
  function blocked(x, z) {
    for (var i = 0; i < blockers.length; i++) {
      var b = blockers[i];
      if (Math.abs(x - b.x) < b.hw && Math.abs(z - b.z) < b.hd) return b;
    }
    return null;
  }
  function moveEnt(p, dx, dz, rad) {
    rad = rad || 0.4;
    var nx = p.x + dx;
    if (!blocked(nx, p.z)) p.x = nx;
    var nz = p.z + dz;
    if (!blocked(p.x, nz)) p.z = nz;
    p.x = clamp(p.x, -CFG.mapR + 2, CFG.mapR - 2);
    p.z = clamp(p.z, -CFG.mapR + 2, CFG.mapR - 2);
  }
  function freeSpot(x, z, rad) {
    rad = rad || 0.9;
    for (var i = 0; i < blockers.length; i++) {
      var b = blockers[i];
      if (Math.abs(x - b.x) < b.hw + rad && Math.abs(z - b.z) < b.hd + rad) return false;
    }
    return true;
  }
  function pushOut(p, rad) {
    if (freeSpot(p.x, p.z, rad)) return;
    for (var r = 1.2; r < 34; r += 1.2) {
      for (var a = 0; a < 12; a++) {
        var ang = a / 12 * 6.283;
        var nx = clamp(p.x + Math.cos(ang) * r, -CFG.mapR + 4, CFG.mapR - 4);
        var nz = clamp(p.z + Math.sin(ang) * r, -CFG.mapR + 4, CFG.mapR - 4);
        if (freeSpot(nx, nz, rad)) { p.x = nx; p.z = nz; return; }
      }
    }
  }
  function los(ax, az, bx, bz) {
    var dx = bx - ax, dz = bz - az;
    var len = Math.hypot(dx, dz);
    var steps = Math.min(26, Math.ceil(len / 2.4));
    for (var i = 1; i < steps; i++) {
      var t = i / steps;
      if (blocked(ax + dx * t, az + dz * t)) return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------ combat */
  function aimDir() {
    var v = new T.Vector3(0, 0, -1);
    v.applyEuler(new T.Euler(player.pitch, player.yaw, 0, 'YXZ'));
    return v;
  }
  function shoot() {
    var w = player.weapon;
    var now = performance.now() / 1000;
    if (player.reloadEnd > now) return;
    if (now - player.lastShot < w.rof) return;
    if (player.mag <= 0) { startReload(); return; }
    if (now < player.drawUntil) return;
    player.lastShot = now;
    player.mag--;
    player.kick = Math.min(1.7, player.kick + (w.kick || 0.9));
    player.punchV += (w.kick || 0.9) * 0.011;
    SFX.shot(w.id);
    muzzle.material.opacity = 0.9;

    var base = aimDir();
    var sp = w.spread * (aiming ? 0.45 : 1);
    var pellets = w.pellets || 1;
    var eye = new T.Vector3(player.pos.x, 1.6, player.pos.z);
    for (var pi = 0; pi < pellets; pi++) {
      var dir = base.clone();
      var wide = pellets > 1 ? 1.7 : 1;
      dir.applyAxisAngle(new T.Vector3(0, 1, 0), (Math.random() - 0.5) * sp * 0.017 * wide);
      dir.y += (Math.random() - 0.5) * sp * 0.012 * wide;
      var best = null, bestT = 1e9;
      for (var i = 0; i < bots.length; i++) {
        var b = bots[i];
        if (!b.alive) continue;
        var to = new T.Vector3(b.pos.x - eye.x, 1.2 - eye.y, b.pos.z - eye.z);
        var d = to.length();
        if (d > w.range) continue;
        to.normalize();
        var ang = Math.acos(clamp(to.dot(dir), -1, 1));
        var allow = Math.atan2(0.78, d) + 0.035;
        if (ang > allow) continue;
        if (!los(eye.x, eye.z, b.pos.x, b.pos.z)) continue;
        if (d < bestT) { bestT = d; best = b; }
      }
      var end = eye.clone().add(dir.clone().multiplyScalar(best ? bestT : Math.min(w.range, 60)));
      if (pellets === 1 || pi < 4) tracer(eye.clone().add(new T.Vector3(0.2, -0.1, 0)), end, w.tracer);
      if (best) {
        var fall = 1;
        if (w.falloff) fall = clamp(1 - (bestT - w.falloff[0]) / (w.falloff[1] - w.falloff[0]), w.falloff[2], 1);
        hurtBot(best, w.dmg * fall, true);
        hitMark();
        SFX.hit();
      }
    }
  }
  function startReload(fast) {
    if (player.reloadEnd) return;
    if (player.res <= 0) return;
    if (player.mag >= player.weapon.mag) return;
    var rt = player.weapon.reload || 1.15;
    player.reloadEnd = performance.now() / 1000 + (fast ? Math.min(0.85, rt * 0.65) : rt);
    SFX.reload();
    if (el.reloadBtn) el.reloadBtn.classList.add('on');
  }
  function finishReload() {
    if (el.reloadBtn) el.reloadBtn.classList.remove('on');
    var need = player.weapon.mag - player.mag;
    var give = Math.min(need, player.res);
    player.mag += give;
    if (player.weapon.id !== 'pistol') player.res -= give;
  }

  function hurtBot(b, dmg, byPlayer) {
    if (!b.alive) return;
    b.hp -= dmg;
    b.hitT = 1.1;
    b.covT = 0;
    if (b.hp <= 0) {
      b.alive = false;
      b.mesh.visible = false;
      G.botsAlive--;
      if (byPlayer) {
        player.kills++;
        SFX.kill();
        spawnLoot(pick(['medkit', 'ammo', 'armor']), b.pos.x + rand(-1, 1), b.pos.z + rand(-1, 1));
      } else {
        b.killedBy = true;
      }
      if (G.state === 'play' && aliveCount() <= 1) win();
    }
  }
  function aliveCount() {
    var n = player.alive ? 1 : 0;
    for (var i = 0; i < bots.length; i++) if (bots[i].alive) n++;
    return n;
  }
  function hurtPlayer(dmg, fromX, fromZ) {
    if (!player.alive) return;
    var d = dmg;
    if (player.armor > 0) {
      var abs = Math.min(player.armor, d * 0.55);
      player.armor -= abs; d -= abs;
    }
    player.hp -= d;
    player.hurtT = 0.35;
    damageFlash(0.5);
    SFX.hurt();
    if (player.hp <= 0) {
      player.hp = 0; player.alive = false;
      die();
    }
  }

  /* ------------------------------------------------------------------ bot brain */
  function botThink(b, dt) {
    if (!b.alive) return;
    b.repath -= dt;
    if (b.reloadT > 0) b.reloadT -= dt;
    if (b.hitT > 0) b.hitT -= dt;
    if (b.covT > 0) b.covT -= dt;
    // pick target: re-scan a few times a second, not every frame (99 bots)
    if (b.target && b.target !== 'player' && !b.target.alive) b.target = null;
    if (b.target === 'player' && !player.alive) b.target = null;
    b.scan = (b.scan || 0) - dt;
    if (b.scan <= 0 || !b.target) {
      b.scan = 0.2 + (b.id % 9) * 0.035;
      var bestT = null, bestD = 30;
      if (player.alive) {
        var dp = b.pos.distanceTo(player.pos);
        if (dp < bestD && los(b.pos.x, b.pos.z, player.pos.x, player.pos.z)) { bestD = dp; bestT = 'player'; }
      }
      for (var i = 0; i < bots.length; i++) {
        var o = bots[i];
        if (o === b || !o.alive) continue;
        var d = b.pos.distanceTo(o.pos);
        if (d < bestD && los(b.pos.x, b.pos.z, o.pos.x, o.pos.z)) { bestD = d; bestT = o; }
      }
      var prevTarget = b.target;
      b.target = bestT;
      if (bestT && prevTarget !== bestT) { b.alert = 1.1; b.cd = Math.max(b.cd, 0.3); }
    }
    var bestT = b.target;
    var bestD = !bestT ? 999 : bestT === 'player' ? b.pos.distanceTo(player.pos) : b.pos.distanceTo(bestT.pos);
    if (b.alert > 0) b.alert -= dt;
    var am = b.mesh.userData.alert;
    if (b.target) {
      am.visible = true;
      var pulse = 1 + Math.max(0, b.alert) * 0.5;
      am.scale.setScalar(pulse);
      am.position.y = 2.0 + Math.sin(performance.now() / 110) * 0.07;
    } else {
      am.visible = false;
    }

    var tx, tz;
    if (bestT) {
      tx = bestT === 'player' ? player.pos.x : bestT.pos.x;
      tz = bestT === 'player' ? player.pos.z : bestT.pos.z;
      // come at him on a curve, from both sides, instead of in a straight line
      if (bestD > 6 && bestD < 34) {
        var ffx = tx - b.pos.x, ffz = tz - b.pos.z;
        var ffl = Math.hypot(ffx, ffz) || 1;
        var off = Math.min(11, bestD * 0.5) * (b.side || 1);
        tx += (-ffz / ffl) * off;
        tz += (ffx / ffl) * off;
      }
    } else {
      // move toward zone centre if outside, else wander
      var dz = Math.hypot(b.pos.x - zone.cx, b.pos.z - zone.cz);
      if (dz > zone.r * 0.82) { tx = zone.cx; tz = zone.cz; }
      else {
        if (b.repath <= 0 || b.pos.distanceTo(b.dest) < 2) {
          var pa = rand(0, 6.283), pr = rand(0, zone.r * 0.85);
          b.dest.set(zone.cx + Math.cos(pa) * pr, 0, zone.cz + Math.sin(pa) * pr);
          b.repath = rand(3, 7);
        }
        tx = b.dest.x; tz = b.dest.z;
      }
    }

    /* ---- cover: reloading, hurt or shot at, get behind something solid ---- */
    var hiding = false, toCover = false;
    if (bestT) {
      var needCover = b.reloadT > 0 || b.hp < 62 || b.hitT > 0;
      if (needCover && b.covT <= 0) {
        b.covT = 1.1;
        b.cov = coverNear(b.pos.x, b.pos.z, tx, tz, b.reloadT > 0 ? 15 : 10);
        b.peekT = rand(0.5, 1.3);
      }
      if (!needCover) b.cov = null;
      if (b.cov) {
        var cdx = b.cov.x - b.pos.x, cdz = b.cov.z - b.pos.z;
        var cdist = Math.hypot(cdx, cdz);
        if (cdist > 1.05) { tx = b.cov.x; tz = b.cov.z; toCover = true; }
        else {
          tx = b.pos.x; tz = b.pos.z;
          b.peekT -= dt;
          if (b.peekT < -1.4) b.peekT = rand(1.2, 2.2);
          hiding = b.peekT > 0;
        }
      }
    } else b.cov = null;

    var dx = tx - b.pos.x, dzz = tz - b.pos.z;
    var dd = Math.hypot(dx, dzz) || 1;
    var wantYaw = Math.atan2(dx, dzz);
    if (hiding && bestT) wantYaw = Math.atan2((bestT === 'player' ? player.pos.x : bestT.pos.x) - b.pos.x,
                                             (bestT === 'player' ? player.pos.z : bestT.pos.z) - b.pos.z);
    var dy = ((wantYaw - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    b.yaw += clamp(dy, -3.6 * dt, 3.6 * dt);
    b.mesh.rotation.y = b.yaw;

    var spd;
    if (toCover) spd = 5.9;
    else if (b.cov) spd = 0;
    else spd = bestT ? (bestD > 16 ? 1.0 : bestD < 7 ? -0.6 : 0) * 3.6 : 4.4;
    if (spd && dd > 0.35) {
      moveEnt(b.pos, (dx / dd) * spd * dt, (dzz / dd) * spd * dt);
      var sw = Math.sin(performance.now() / 160 + b.phase) * 0.45;
      b.mesh.userData.legs[0].rotation.x = sw;
      b.mesh.userData.legs[1].rotation.x = -sw;
      var ar = b.mesh.userData.arms;
      if (ar) { ar[0].rotation.x = -sw * 0.7; ar[1].rotation.x = sw * 0.7; }
    }
    b.mesh.position.set(b.pos.x, hiding ? -0.36 : 0, b.pos.z);

    // shoot
    b.cd -= dt;
    if (bestT && b.cd <= 0 && bestD < 40 && !hiding && b.reloadT <= 0) {
      b.cd = rand(0.45, 1.1);
      b.mag--;
      if (b.mag <= 0) { b.reloadT = 1.7; b.mag = b.magSize; b.covT = 0; }
      var eyeB = new T.Vector3(b.pos.x, 1.5, b.pos.z);
      var tp = bestT === 'player' ? new T.Vector3(player.pos.x, 1.2, player.pos.z) : new T.Vector3(bestT.pos.x, 1.2, bestT.pos.z);
      tracer(eyeB, tp, 0xffa040);
      b.mesh.userData.flash.material.opacity = 0.95;
      b.mesh.userData.flash.visible = true;
      var dp2 = Math.hypot(b.pos.x - player.pos.x, b.pos.z - player.pos.z);
      blip(200, 0.05, 'square', clamp(0.13 - dp2 * 0.0022, 0.008, 0.13), 90);
      var acc = clamp(1 - bestD / 50, 0.14, 0.55);
      if (Math.abs(stick.x) + Math.abs(stick.y) > 0.25) acc *= 0.75;
      if (Math.random() < acc) {
        if (bestT === 'player') hurtPlayer(rand(5, 11), b.pos.x, b.pos.z);
        else hurtBot(bestT, rand(4, 9), false);
      }
    }
    // zone damage
    if (Math.hypot(b.pos.x - zone.cx, b.pos.z - zone.cz) > zone.r) {
      b.hp -= ZONE[Math.min(zone.phase, ZONE.length - 1)].dmg * dt * 2.2;
      if (b.hp <= 0) hurtBot(b, 999, false);
    }
  }

  /* ------------------------------------------------------------------ zone logic */
  function zoneStep(dt) {
    var z = ZONE[Math.min(zone.phase, ZONE.length - 1)];
    zone.t += dt;
    if (zone.state === 'wait') {
      if (zone.t >= z.wait) {
        zone.state = 'shrink';
        zone.t = 0;
        var na = rand(0, 6.283), nr = Math.max(0, zone.r - z.r);
        zone.from = { cx: zone.cx, cz: zone.cz, r: zone.r };
        zone.to = {
          cx: clamp(zone.cx + Math.cos(na) * nr * 0.5, -CFG.mapR + 12, CFG.mapR - 12),
          cz: clamp(zone.cz + Math.sin(na) * nr * 0.5, -CFG.mapR + 12, CFG.mapR - 12),
          r: z.r
        };
        SFX.zone();
        banner('المنطقة بتقفل · فاضل ' + ar(aliveCount()), 1800);
      }
    } else if (zone.state === 'shrink') {
      var k = Math.min(1, zone.t / z.shrink);
      zone.cx = zone.from.cx + (zone.to.cx - zone.from.cx) * k;
      zone.cz = zone.from.cz + (zone.to.cz - zone.from.cz) * k;
      setZoneRadius(zone.from.r + (zone.to.r - zone.from.r) * k);
      if (k >= 1) {
        zone.state = 'wait'; zone.t = 0; zone.phase++;
        if (zone.phase >= ZONE.length) { zone.phase = ZONE.length - 1; zone.state = 'hold'; }
      }
    }
    // player outside
    if (player.alive && Math.hypot(player.pos.x - zone.cx, player.pos.z - zone.cz) > zone.r) {
      hurtPlayer(ZONE[Math.min(zone.phase, ZONE.length - 1)].dmg * dt, 0, 0);
      vigT = 0.5;
    }
  }

  /* ------------------------------------------------------------------ flow */
  function resetGame() {
    bots.forEach(function (b) { scene.remove(b.mesh); });
    bots.length = 0;
    loot.forEach(function (l) { scene.remove(l.mesh); });
    loot.length = 0;
    tracers.forEach(function (t) { scene.remove(t.line); });
    tracers.length = 0;

    var sx = rand(-46, 46), sz = rand(-46, 46), guard = 0;
    while (!freeSpot(sx, sz, 2) && guard++ < 200) { sx = rand(-46, 46); sz = rand(-46, 46); }
    player.pos.set(sx, 0, sz);
    player.y = CFG.dropY;
    player.hp = CFG.maxHp; player.armor = 0;
    player.weapon = W.pistol; player.mag = W.pistol.mag; player.res = W.pistol.res;
    player.alive = true; player.kills = 0; player.yaw = rand(0, 6.28); player.pitch = -0.35;
    player.lastShot = 0; player.reloadEnd = 0; player.kick = 0;

    zone.cx = 0; zone.cz = 0; zone.phase = 0; zone.t = 0; zone.state = 'wait';
    setZoneRadius(CFG.mapR + 6);

    for (var i = 0; i < CFG.bots; i++) spawnBot(i);
    G.botsAlive = CFG.bots;
    spawnAllLoot();
    // start in the plane, flying across the map
    var pa = rand(0, 6.283);
    plane.userData.dir = pa;
    plane.position.set(-Math.cos(pa) * (CFG.mapR + 26), 56, -Math.sin(pa) * (CFG.mapR + 26));
    plane.rotation.y = Math.atan2(-Math.cos(pa), -Math.sin(pa)) + Math.PI;
    plane.visible = true;
    chute.visible = false;
    player.dphase = 'plane';
    player.pos.set(plane.position.x, 0, plane.position.z);
    player.y = plane.position.y;
    if (el.fireBtn) el.fireBtn.textContent = 'انزل';

    G.state = 'drop';
    el.ovStart.hidden = true;
    el.ovEnd.hidden = true;
    banner('اقفز وقت ما تحب', 1800);
  }
  function play() {
    initAudio();
    goFullscreen();
    aiming = false;
    if (el.scopeBtn) el.scopeBtn.classList.remove('on');
    ambient(true);
    resetGame();
  }
  function die() {
    G.state = 'dead';
    ambient(false);
    SFX.lose();
    el.endKicker.textContent = 'خلصت';
    el.endTitle.textContent = 'مت';
    el.endScore.textContent = ar(player.kills);
    el.endSub.innerHTML = 'قتلت ' + ar(player.kills) + ' · فضلت رقم ' + ar(aliveCount() + 1) + ' من ' + ar(CFG.bots + 1);
    el.ovEnd.hidden = false;
    saveBest();
  }
  function win() {
    G.state = 'won';
    ambient(false);
    SFX.win();
    el.endKicker.textContent = 'كسبت';
    el.endTitle.textContent = 'آخر واحد واقف';
    el.endScore.textContent = ar(player.kills);
    el.endSub.innerHTML = 'قتلت ' + ar(player.kills) + ' وفضلت لوحدك في الميدان';
    el.ovEnd.hidden = false;
    saveBest();
  }
  function saveBest() {
    if (player.kills > G.best) {
      G.best = player.kills;
      try { localStorage.setItem('maydan2-best', G.best); } catch (e) { }
    }
  }
  el.playBtn.addEventListener('click', play);
  el.againBtn.addEventListener('click', play);

  /* ------------------------------------------------------------------ hud */
  var hudCache = {};
  function setTxt(node, key, val) {
    if (hudCache[key] === val) return;
    hudCache[key] = val; node.textContent = val;
  }
  function updateHud() {
    setTxt(el.killV, 'k', ar(player.kills));
    setTxt(el.aliveV, 'a', ar(aliveCount()));
    var z = ZONE[Math.min(zone.phase, ZONE.length - 1)];
    var left = zone.state === 'wait' ? Math.ceil(z.wait - zone.t) : zone.state === 'shrink' ? Math.ceil(z.shrink - zone.t) : 0;
    setTxt(el.zoneV, 'z', zone.state === 'shrink' ? 'بتقفل ' + ar(Math.max(0, left)) : zone.state === 'hold' ? 'خلصت' : 'بتقفل بعد ' + ar(Math.max(0, left)));
    setTxt(el.hpv, 'hp', ar(player.hp));
    el.hpfill.style.width = clamp(player.hp, 0, 100) + '%';
    el.hpfill.className = player.hp < 30 ? 'crit' : player.hp < 60 ? 'warn' : '';
    if (player.armor > 0) {
      el.armorV.hidden = false;
      el.armorV.querySelector('span').textContent = ar(player.armor);
    } else el.armorV.hidden = true;
    setTxt(el.ammoV, 'am', ar(player.mag));
    setTxt(el.ammoSub, 'as', player.weapon.n + (player.weapon.id === 'pistol' ? '' : ' · ' + ar(player.res)));
  }
  function drawMini() {
    var g = miniCtx, S = 128, half = S / 2, sc = half / (CFG.mapR + 8);
    g.clearRect(0, 0, S, S);
    g.fillStyle = 'rgba(8,12,18,.62)';
    g.beginPath(); g.arc(half, half, half - 2, 0, 6.3); g.fill();
    g.save();
    g.beginPath(); g.arc(half, half, half - 3, 0, 6.3); g.clip();
    // zone
    g.strokeStyle = 'rgba(102,224,255,.9)'; g.lineWidth = 2;
    g.beginPath(); g.arc(half + zone.cx * sc, half + zone.cz * sc, Math.max(1.5, zone.r * sc), 0, 6.3); g.stroke();
    // places
    g.fillStyle = 'rgba(210,220,235,.5)';
    places.forEach(function (p) {
      g.fillRect(half + p.x * sc - 1.5, half + p.z * sc - 1.5, 3, 3);
    });
    // loot nearby
    g.fillStyle = 'rgba(255,209,102,.85)';
    for (var i = 0; i < loot.length; i++) {
      var l = loot[i];
      if (Math.abs(l.pos.x - player.pos.x) > 45 || Math.abs(l.pos.z - player.pos.z) > 45) continue;
      g.fillRect(half + l.pos.x * sc - 1, half + l.pos.z * sc - 1, 2, 2);
    }
    // bots
    g.fillStyle = 'rgba(255,90,60,.95)';
    for (var b = 0; b < bots.length; b++) {
      var bo = bots[b];
      if (!bo.alive) continue;
      if (Math.abs(bo.pos.x - player.pos.x) > 55 || Math.abs(bo.pos.z - player.pos.z) > 55) continue;
      g.beginPath(); g.arc(half + bo.pos.x * sc, half + bo.pos.z * sc, 2.2, 0, 6.3); g.fill();
    }
    // player
    var px = half + player.pos.x * sc, pz = half + player.pos.z * sc;
    g.save(); g.translate(px, pz); g.rotate(-player.yaw);
    g.fillStyle = '#38e0ff';
    g.beginPath(); g.moveTo(0, -5); g.lineTo(3.4, 4); g.lineTo(0, 2); g.lineTo(-3.4, 4); g.closePath(); g.fill();
    g.restore();
    g.restore();
  }

  /* ------------------------------------------------------------------ loop */
  var clock = new T.Clock();
  var fpsAcc = 0, fpsN = 0, fps = 60, miniT = 0;
  var ratioDropped = false;

  function frame() {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, clock.getDelta());
    G.time += dt;
    var targetFov = aiming ? (player.weapon.zoom || 40) : (portrait() ? 74 : 64);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 14);
      camera.updateProjectionMatrix();
    }

    if (G.state === 'drop' && player.dphase === 'plane') {
      var pdir = plane.userData.dir || 0;
      plane.position.x += Math.cos(pdir) * planeSpeed * dt;
      plane.position.z += Math.sin(pdir) * planeSpeed * dt;
      player.pos.set(plane.position.x, 0, plane.position.z);
      player.y = plane.position.y;
      if (Math.abs(plane.position.x) > CFG.mapR + 34 || Math.abs(plane.position.z) > CFG.mapR + 34) jumpFromPlane();
    } else if (G.state === 'drop') {
      var fallSpd = player.dphase === 'chute' ? 7 : CFG.dropSpeed;
      player.y -= fallSpd * dt * (1 + (1 - player.y / CFG.dropY) * 0.6);
      var mvx = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0) + stick.x;
      var mvz = (keys['s'] ? 1 : 0) - (keys['w'] ? 1 : 0) + stick.y;
      if (mvx || mvz) {
        var sp = (player.dphase === 'chute' ? 11 : 15) * dt;
        player.pos.x = clamp(player.pos.x + mvx * sp, -CFG.mapR + 3, CFG.mapR - 3);
        player.pos.z = clamp(player.pos.z + mvz * sp, -CFG.mapR + 3, CFG.mapR - 3);
      }
      if (player.dphase === 'fall' && player.y <= 26) {
        player.dphase = 'chute';
        chute.visible = true;
        banner('الباراشوت اتفتح', 1200);
        SFX.land();
      }
      if (player.y <= 1.7) {
        player.y = 1.7;
        pushOut(player.pos, 2.6);
        chute.visible = false;
        player.dphase = 'ground';
        G.state = 'play';
        if (el.fireBtn) el.fireBtn.textContent = 'اطلق';
        SFX.land();
        // first thirty seconds: a gun is always close to where you land
        var gunNear = false;
        for (var gl = 0; gl < loot.length; gl++) {
          var lk = loot[gl].kind;
          if ((lk === 'rifle' || lk === 'smg' || lk === 'sniper') &&
              Math.hypot(loot[gl].pos.x - player.pos.x, loot[gl].pos.z - player.pos.z) < 15) { gunNear = true; break; }
        }
        // give him room: no bot starts the fight on top of the drop point
        for (var bb = 0; bb < bots.length; bb++) {
          var bo = bots[bb];
          if (!bo.alive) continue;
          if (Math.hypot(bo.pos.x - player.pos.x, bo.pos.z - player.pos.z) < 38) {
            var ea = rand(0, 6.283), er = rand(42, 68);
            var ex = clamp(player.pos.x + Math.cos(ea) * er, -CFG.mapR + 6, CFG.mapR - 6);
            var ez = clamp(player.pos.z + Math.sin(ea) * er, -CFG.mapR + 6, CFG.mapR - 6);
            var ep = { x: ex, z: ez };
            if (!freeSpot(ep.x, ep.z, 1.1)) pushOut(ep, 1.1);
            bo.pos.x = ep.x; bo.pos.z = ep.z;
            bo.mesh.position.x = ep.x; bo.mesh.position.z = ep.z;
          }
        }
        if (!gunNear) {
          var ga = rand(0, 6.283);
          var gp = { x: player.pos.x + Math.cos(ga) * 7, z: player.pos.z + Math.sin(ga) * 7 };
          gp.x = clamp(gp.x, -CFG.mapR + 4, CFG.mapR - 4);
          gp.z = clamp(gp.z, -CFG.mapR + 4, CFG.mapR - 4);
          if (!freeSpot(gp.x, gp.z, 0.9)) pushOut(gp, 0.9);
          spawnLoot(Math.random() < 0.5 ? 'smg' : 'rifle', gp.x, gp.z);
        }
        banner('يلا بينا', 1200);
      }
    } else if (G.state === 'play') {
      var mx = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0) + stick.x;
      var mz = (keys['w'] ? 1 : 0) - (keys['s'] ? 1 : 0) - stick.y;
      var len = Math.hypot(mx, mz);
      if (len > 1) { mx /= len; mz /= len; }
      var spd = CFG.moveSpeed;
      if (len > 0.02) {
        var sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw);
        var wx = mx * cosY - mz * sinY;
        var wz = -mx * sinY - mz * cosY;
        moveEnt(player.pos, wx * spd * dt, wz * spd * dt);
        player.bob += dt * 9;
      }
      if (firing) shoot();
      var nowS = performance.now() / 1000;
      if (player.reloadEnd && nowS >= player.reloadEnd) { finishReload(); player.reloadEnd = 0; }
      if (player.mag <= 0 && player.res > 0 && !player.reloadEnd) startReload(true);
      zoneStep(dt);
      for (var i = 0; i < bots.length; i++) botThink(bots[i], dt);
      // loot pickup
      for (var li = loot.length - 1; li >= 0; li--) {
        var l = loot[li];
        if (l.pos.distanceTo(player.pos) < 1.7) {
          takeLoot(l);
          scene.remove(l.mesh);
          loot.splice(li, 1);
        }
      }
    }

    // camera
    var bob = Math.sin(player.bob) * 0.035;
    camera.position.set(player.pos.x, player.y + bob, player.pos.z);
    camera.rotation.set(player.pitch + player.punch, player.yaw, 0, 'YXZ');

    // own body, seen in third person
    var showBody = thirdPerson && (G.state === 'play' || G.state === 'drop');
    pbody.visible = showBody;
    if (showBody) {
      var footY = player.y - 1.7;
      pbody.position.set(player.pos.x, footY, player.pos.z);
      pbody.rotation.y = player.yaw + Math.PI;
      var moving = Math.hypot(stick.x, stick.y) > 0.15 || keys['w'] || keys['a'] || keys['s'] || keys['d'];
      var pw = moving ? Math.sin(performance.now() / 150) * 0.5 : 0;
      pbody.userData.legs[0].rotation.x = pw;
      pbody.userData.legs[1].rotation.x = -pw;
      pbody.userData.arms[0].rotation.x = -pw * 0.6;
      pbody.userData.arms[1].rotation.x = pw * 0.6;
    }
    if (thirdPerson && G.state === 'play') {
      var fwx = -Math.sin(player.yaw), fwz = -Math.cos(player.yaw);
      var back = aiming ? 1.9 : 3.4, lift = aiming ? 1.55 : 1.75;
      camera.position.set(player.pos.x - fwx * back, player.y - 1.7 + lift, player.pos.z - fwz * back);
      camera.rotation.set(player.pitch * 0.7 + player.punch, player.yaw, 0, 'YXZ');
    }
    if (G.state === 'drop' && player.dphase === 'plane') {
      var cd = plane.userData.dir || 0;
      camera.position.set(plane.position.x - Math.cos(cd) * 17, plane.position.y + 8, plane.position.z - Math.sin(cd) * 17);
      camera.rotation.set(-0.3, Math.atan2(-Math.cos(cd), -Math.sin(cd)), 0, 'YXZ');
    } else if (G.state === 'drop') {
      camera.position.y = player.y + 2.2;
      camera.rotation.x = -0.55;
      camera.rotation.y = player.yaw;
    }
    if (chute.visible) chute.position.set(player.pos.x, player.y, player.pos.z);
    player.punch += player.punchV;
    player.punchV *= Math.pow(0.02, dt);
    player.punch *= Math.pow(0.06, dt);
    syncGun();
    var drawLeft = Math.max(0, player.drawUntil - performance.now() / 1000);
    gunRoot.position.y = -0.215 - drawLeft * 0.7;
    gunRoot.rotation.z = drawLeft * 0.5;
    gunRoot.visible = G.state === 'play' && !thirdPerson;
    if (G.state === 'play') {
      player.kick *= Math.pow(0.0025, dt);
      var rec = (player.weapon.kick || 0.9);
      gunRoot.position.z = -0.54 + player.kick * 0.06 * rec;
      gunRoot.position.y = -0.215 - player.kick * 0.012 * rec;
      gunRoot.rotation.x = 0.05 + player.kick * 0.16 * rec;
    }
    muzzle.material.opacity *= Math.pow(0.0001, dt);

    // loot spin (only what is close enough to see, to keep draw calls down on phones)
    for (var s = 0; s < loot.length; s++) {
      var it = loot[s];
      var ld = Math.hypot(it.pos.x - player.pos.x, it.pos.z - player.pos.z);
      it.mesh.visible = ld < 34;
      if (!it.mesh.visible) continue;
      if (it.detail) it.detail.visible = ld < 20;
      if (it.ring) it.ring.visible = ld < 26;
      it.t += dt;
      it.box.rotation.y += dt * 2;
      it.box.position.y = 0.55 + Math.sin(it.t * 2.6) * 0.09;
    }
    // same for far-away bots: drop the tiny parts early, hide them past 65m
    for (var vb = 0; vb < bots.length; vb++) {
      var vbo = bots[vb];
      if (!vbo.alive) continue;
      var vd = Math.hypot(vbo.pos.x - player.pos.x, vbo.pos.z - player.pos.z);
      vbo.mesh.visible = vd < 65;
      if (!vbo.mesh.visible) continue;
      var sm = vbo.mesh.userData.small;
      for (var si = 0; si < sm.length; si++) sm[si].visible = true;
    }

    // bot muzzle flashes
    for (var fi = 0; fi < bots.length; fi++) {
      var fbo = bots[fi];
      if (!fbo.alive) continue;
      var fm = fbo.mesh.userData.flash.material;
      if (fm.opacity > 0) {
        fm.opacity = Math.max(0, fm.opacity - dt * 12);
        if (fm.opacity === 0) fbo.mesh.userData.flash.visible = false;
      }
    }

    updateShadows();

    // tracers
    for (var ti = tracers.length - 1; ti >= 0; ti--) {
      var tr = tracers[ti];
      tr.t += dt;
      tr.line.material.opacity = Math.max(0, 0.85 - tr.t * 6);
      if (tr.t > 0.16) { scene.remove(tr.line); tracers.splice(ti, 1); }
    }

    // damage fx
    if (hitT > 0) { hitT -= dt; if (hitT <= 0) el.hitmark.style.opacity = 0; }
    if (flashT > 0) { flashT = Math.max(0, flashT - dt * 2.2); el.flash.style.opacity = flashT * 0.5; }
    if (vigT > 0) { vigT = Math.max(0, vigT - dt); el.vig.style.opacity = 0.35 + vigT * 0.5; }
    else el.vig.style.opacity = 0.28;

    // the zone wall only shows up when you are near it, so the horizon stays sky
    (function () {
      var dEdge = Math.abs(Math.hypot(player.pos.x - zone.cx, player.pos.z - zone.cz) - zone.r);
      var want = dEdge < 18 ? 0.42 : dEdge < 45 ? 0.24 : 0.08;
      var m = zoneWall.material;
      m.opacity += (want - m.opacity) * Math.min(1, dt * 3);
    })();
    if (G.state === 'play') {
      var moving = Math.abs(stick.x) + Math.abs(stick.y) + (keys['w'] || keys['a'] || keys['s'] || keys['d'] ? 1 : 0);
      if (moving > 0.15) {
        player.stepT = (player.stepT || 0) + dt;
        if (player.stepT > 0.42) { player.stepT = 0; noise(0.05, 0.035, 700); }
      } else player.stepT = 0;
      var outZone = Math.hypot(player.pos.x - zone.cx, player.pos.z - zone.cz) > zone.r;
      player.warnT = (player.warnT || 0) - dt;
      if (outZone && player.warnT <= 0) { player.warnT = 1.6; blip(160, 0.28, 'sine', 0.07, 110); }
    }

    updateHud();
    miniT += dt;
    if (miniT > 0.15) { miniT = 0; drawMini(); }

    renderer.render(scene, camera);

    // adaptive resolution
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 1) {
      fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
      if (el.perf && window.__perfOn) el.perf.textContent = Math.round(fps) + ' fps · ' + renderer.info.render.calls + ' calls';
      if (fps < 45 && !ratioDropped) { ratioDropped = true; renderer.setPixelRatio(1); resize(); }
    }
  }

  function takeLoot(l) {
    var k = l.kind;
    if (k === 'medkit') {
      player.hp = Math.min(CFG.maxHp, player.hp + 45);
      pickupToast('شنطة إسعاف · صحة ' + ar(player.hp));
    } else if (k === 'armor') {
      player.armor = Math.min(100, player.armor + 50);
      pickupToast('درع ' + ar(player.armor));
    } else if (k === 'ammo') {
      if (player.weapon.id === 'pistol') { pickupToast('ذخيرة · محتاج سلاح'); }
      else { player.res += 45; pickupToast('ذخيرة +٤٥'); }
    } else {
      var w = W[k];
      player.drawUntil = performance.now() / 1000 + 0.5;
      player.weapon = w;
      player.mag = w.mag;
      player.res = Math.max(w.res * 0.5, player.res);
      player.reloadEnd = 0;
      pickupToast('لمّيت ' + w.n);
    }
    SFX.pickup(k);
  }

  /* ------------------------------------------------------------------ test hooks */
  window.__game = {
    state: function () {
      return {
        state: G.state, hp: player.hp, armor: player.armor, kills: player.kills,
        alive: aliveCount(), bots: bots.filter(function (b) { return b.alive; }).length,
        loot: loot.length, zone: +zone.r.toFixed(1), phase: zone.phase, zstate: zone.state,
        x: +player.pos.x.toFixed(1), z: +player.pos.z.toFixed(1), y: +player.y.toFixed(1),
        w: player.weapon.id, mag: player.mag, calls: renderer.info.render.calls,
        tris: renderer.info.render.triangles, places: places.length
      };
    },
    play: play, hurt: hurtPlayer, perf: function () { return { fps: Math.round(fps) }; },
    tp: function (x, z) { player.pos.set(x, 0, z); },
    look: function (yaw, pitch) { player.yaw = yaw; if (pitch != null) player.pitch = pitch; },
    setHp: function (n) { player.hp = n; },
    nearestBot: function () {
      var best = null, bd = 1e9;
      for (var i = 0; i < bots.length; i++) {
        var b = bots[i]; if (!b.alive) continue;
        var d = Math.hypot(b.pos.x - player.pos.x, b.pos.z - player.pos.z);
        if (d < bd) { bd = d; best = b; }
      }
      return best ? { x: +best.pos.x.toFixed(1), z: +best.pos.z.toFixed(1), d: +bd.toFixed(1), alert: +(best.alert || 0).toFixed(2) } : null;
    },
    nearestLoot: function () {
      var best = null, bd = 1e9;
      for (var i = 0; i < loot.length; i++) {
        var l = loot[i];
        var d = Math.hypot(l.pos.x - player.pos.x, l.pos.z - player.pos.z);
        if (d < bd) { bd = d; best = l; }
      }
      return best ? { x: +best.pos.x.toFixed(1), z: +best.pos.z.toFixed(1), kind: best.kind, d: +bd.toFixed(1) } : null;
    },
    zoneTo: function (r) { setZoneRadius(r); },
    give: function (k) { var w = W[k]; if (!w) return null; player.weapon = w; player.mag = w.mag; player.res = w.res; syncGun(); return w.id; },
    covers: function () { return coverPts.length; },
    inside: function () {
      var best = null, bd = 1e9;
      for (var i = 0; i < interiors.length; i++) {
        var it = interiors[i];
        var d = Math.hypot(it.x - player.pos.x, it.z - player.pos.z);
        if (d < bd) { bd = d; best = it; }
      }
      return best ? { x: +best.x.toFixed(1), z: +best.z.toFixed(1), d: +bd.toFixed(1), n: interiors.length } : null;
    },
    placeList: function () { return places.map(function (p) { return p.n; }); },
    inCover: function () {
      var n = 0, c = 0;
      for (var i = 0; i < bots.length; i++) { var b = bots[i]; if (b.alive && b.cov) { n++; if (Math.hypot(b.cov.x - b.pos.x, b.cov.z - b.pos.z) < 1.4) c++; } }
      return { seeking: n, at: c };
    },
    shootAt: function (yaw, pitch) { player.yaw = yaw; if (pitch != null) player.pitch = pitch; shoot(); },
    fov: function () { return camera.fov; },
    view: function (v) { thirdPerson = !!v; if (el.viewBtn) el.viewBtn.classList.toggle('on', thirdPerson); },
    aim: function (v) { aiming = !!v; if (el.scopeBtn) el.scopeBtn.classList.toggle('on', aiming); }
  };
  if (location.search.indexOf('perf=1') >= 0) {
    window.__perfOn = true;
    el.perf.style.display = 'block';
  }

  requestAnimationFrame(frame);
})();
