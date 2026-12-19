p='assets/game.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert s.count(old)==1,('MISS',old[:70],s.count(old))
    s=s.replace(old,new)

rep("""    { n: 'البرج', x: -30, z: -64, k: 'tower' }
  ];""",
"""    { n: 'البرج', x: -30, z: -64, k: 'tower' },
    { n: 'المدرسة', x: 58, z: 58, k: 'school' },
    { n: 'الكوبري', x: -58, z: -50, k: 'bridge' }
  ];""")

rep("""    } else if (p.k === 'hill') {""",
"""    } else if (p.k === 'school') {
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
    } else if (p.k === 'hill') {""")

rep("""      var n = pl.k === 'city' ? 8 : pl.k === 'mosque' || pl.k === 'stadium' || pl.k === 'tower' || pl.k === 'gas' ? 7 : 5;""",
"""      var n = pl.k === 'city' ? 8 : pl.k === 'mosque' || pl.k === 'stadium' || pl.k === 'tower' || pl.k === 'gas' || pl.k === 'school' ? 7 : 5;""")

# verification hooks
rep("""    covers: function () { return coverPts.length; },""",
"""    covers: function () { return coverPts.length; },
    inside: function () {
      var best = null, bd = 1e9;
      for (var i = 0; i < interiors.length; i++) {
        var it = interiors[i];
        var d = Math.hypot(it.x - player.pos.x, it.z - player.pos.z);
        if (d < bd) { bd = d; best = it; }
      }
      return best ? { x: +best.x.toFixed(1), z: +best.z.toFixed(1), d: +bd.toFixed(1), n: interiors.length } : null;
    },
    placeList: function () { return places.map(function (p) { return p.n; }); },""")

open(p,'w',encoding='utf-8').write(s)
print('patch9 ok',len(s))
