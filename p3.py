p='assets/game.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert s.count(old)==1,('MISS',old[:70],s.count(old))
    s=s.replace(old,new)

# new landing spots
rep("""    { n: 'الجبل', x: 6, z: 48, k: 'hill' }
  ];""",
"""    { n: 'الجبل', x: 6, z: 48, k: 'hill' },
    { n: 'الجامع', x: -20, z: 52, k: 'mosque' },
    { n: 'الملعب', x: -62, z: 40, k: 'stadium' },
    { n: 'محطة البنزين', x: 62, z: 14, k: 'gas' },
    { n: 'البرج', x: -30, z: -64, k: 'tower' }
  ];""")

# builders
rep("""    } else if (p.k === 'hill') {""",
"""    } else if (p.k === 'mosque') {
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
      addBlock(p.x, p.z - 17, 34, 3.4, 4.2, 0x9a9384);
      addBlock(p.x, p.z + 17, 34, 3.4, 4.2, 0x9a9384);
      addBlock(p.x - 17, p.z, 4.2, 3.4, 30, 0x9a9384);
      addBlock(p.x + 17, p.z, 4.2, 3.4, 30, 0x9a9384);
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
    } else if (p.k === 'hill') {""")

# loot counts for the new places
rep("""      var n = pl.k === 'city' ? 8 : 5;""",
"""      var n = pl.k === 'city' ? 8 : pl.k === 'mosque' || pl.k === 'stadium' || pl.k === 'tower' || pl.k === 'gas' ? 7 : 5;""")

open(p,'w',encoding='utf-8').write(s)
print('patch3 ok',len(s))
