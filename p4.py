p='assets/game.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert s.count(old)==1,('MISS',old[:70],s.count(old))
    s=s.replace(old,new)

# --- global light: warmer sun, sky bounce, softer fog
rep("""  var hemi = new T.HemisphereLight(0xcfe6ff, 0x8a7a5c, 0.62);
  scene.add(hemi);
  var sun = new T.DirectionalLight(0xffe9c2, 1.12);
  sun.position.set(72, 58, 34);
  scene.add(sun);
  var fill = new T.DirectionalLight(0x9fc4e8, 0.22);
  fill.position.set(-60, 30, -50);
  scene.add(fill);""",
"""  var hemi = new T.HemisphereLight(0xd6ecff, 0x9a8862, 0.72);
  scene.add(hemi);
  var sun = new T.DirectionalLight(0xfff0d2, 1.26);
  sun.position.set(72, 58, 34);
  scene.add(sun);
  var fill = new T.DirectionalLight(0xa8c8ec, 0.26);
  fill.position.set(-60, 30, -50);
  scene.add(fill);
  var bounce = new T.DirectionalLight(0xffe0b0, 0.16);
  bounce.position.set(-20, -30, 40);
  scene.add(bounce);""")

# --- house interiors: shaded floor, lit windows, ceiling lamp, chairs
rep("""    // rug
    add('box', 0x7d5a4a, cx, 0.03, cz, Math.min(2.4, w * 0.45), 0.02, Math.min(1.8, d * 0.35));""",
"""    // floor inside is in the roof's shade, so it reads darker than the grass
    add('box', 0x6d6558, cx, 0.04, cz, w - 0.9, 0.03, d - 0.9);
    // ceiling lamp and the warm pool it throws on the floor
    add('box', 0xfff2cc, cx, h - 0.42, cz, 0.46, 0.1, 0.46);
    add('box', 0x5b5348, cx, h - 0.24, cz, 0.05, 0.26, 0.05);
    add('circle', 0xf3d9a6, cx, 0.07, cz, Math.min(2.6, w * 0.42), Math.min(2.6, w * 0.42), 1, -Math.PI / 2, 0);
    // rug
    add('box', 0x7d5a4a, cx, 0.03, cz, Math.min(2.4, w * 0.45), 0.02, Math.min(1.8, d * 0.35));""")

rep("""    add('box', 0x2b3138, cx - w / 2 - 0.02, h * 0.62, cz - d * 0.18, 0.06, 0.95, 1.1);
    add('box', 0x2b3138, cx + w / 2 + 0.02, h * 0.62, cz + d * 0.18, 0.06, 0.95, 1.1);""",
"""    add('box', 0xffe3ae, cx - w / 2 - 0.02, h * 0.62, cz - d * 0.18, 0.06, 0.95, 1.1);
    add('box', 0x2b3138, cx + w / 2 + 0.02, h * 0.62, cz + d * 0.18, 0.06, 0.95, 1.1);""")

# chairs + a tv on the wall
rep("""    // shelf
    add('box', 0x7a5f43, cx + w * 0.26, 0.9, cz - d * 0.24, 1.4, 1.8, 0.36);""",
"""    // chairs by the table
    add('box', 0x5f4a34, tx + 0.95, 0.42, tz, 0.42, 0.06, 0.42);
    add('box', 0x5f4a34, tx + 1.12, 0.68, tz, 0.06, 0.6, 0.42);
    add('box', 0x5f4a34, tx - 0.95, 0.42, tz, 0.42, 0.06, 0.42);
    add('box', 0x5f4a34, tx - 1.12, 0.68, tz, 0.06, 0.6, 0.42);
    // tv on the back wall
    add('box', 0x22262c, cx, 1.45, cz + d / 2 - 0.5, 1.15, 0.7, 0.09);
    add('box', 0x3a4a5c, cx, 1.45, cz + d / 2 - 0.56, 1.02, 0.58, 0.02);
    // shelf
    add('box', 0x7a5f43, cx + w * 0.26, 0.9, cz - d * 0.24, 1.4, 1.8, 0.36);""")

# --- test hooks for verification
rep("""    zoneTo: function (r) { setZoneRadius(r); },""",
"""    zoneTo: function (r) { setZoneRadius(r); },
    give: function (k) { var w = W[k]; if (!w) return null; player.weapon = w; player.mag = w.mag; player.res = w.res; syncGun(); return w.id; },
    covers: function () { return coverPts.length; },
    inCover: function () {
      var n = 0, c = 0;
      for (var i = 0; i < bots.length; i++) { var b = bots[i]; if (b.alive && b.cov) { n++; if (Math.hypot(b.cov.x - b.pos.x, b.cov.z - b.pos.z) < 1.4) c++; } }
      return { seeking: n, at: c };
    },
    shootAt: function (yaw, pitch) { player.yaw = yaw; if (pitch != null) player.pitch = pitch; shoot(); },""")

open(p,'w',encoding='utf-8').write(s)
print('patch4 ok',len(s))
