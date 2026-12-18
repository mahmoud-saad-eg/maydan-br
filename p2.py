p='assets/game.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert s.count(old)==1,('MISS',old[:70],s.count(old))
    s=s.replace(old,new)

# cover points built from the building/prop geometry
rep("""  flushStatic();""",
"""  flushStatic();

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
  }""")

# bot fields
rep("""      dest: new T.Vector3(x + rand(-10, 10), 0, z + rand(-10, 10)), repath: 0, kills: 0,
      phase: rand(0, 6.3), side: (i % 2) ? 1 : -1""",
"""      dest: new T.Vector3(x + rand(-10, 10), 0, z + rand(-10, 10)), repath: 0, kills: 0,
      phase: rand(0, 6.3), side: (i % 2) ? 1 : -1,
      mag: 22 + (i % 5) * 3, magSize: 22 + (i % 5) * 3, reloadT: 0, cov: null, covT: 0, peekT: 0, hitT: 0""")

# bot brain with cover
start=s.index("  function botThink(b, dt) {")
end=s.index("  /* ------------------------------------------------------------------ zone logic */")
new=open('/tmp/botblock.js',encoding='utf-8').read()
s=s[:start]+new+s[end:]

# bots react to being hit
rep("""  function hurtBot(b, dmg, byPlayer) {
    if (!b.alive) return;
    b.hp -= dmg;""",
"""  function hurtBot(b, dmg, byPlayer) {
    if (!b.alive) return;
    b.hp -= dmg;
    b.hitT = 1.1;
    b.covT = 0;""")

open(p,'w',encoding='utf-8').write(s)
print('patch2 ok',len(s))
