p='assets/game.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert s.count(old)==1,('MISS',old[:70],s.count(old))
    s=s.replace(old,new)

# 1. zone wall: softer colour, shorter, and it fades out when you are far from it
rep("""    new T.MeshBasicMaterial({ color: 0xff4fa3, map: zoneTex(), transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false })""",
"""    new T.MeshBasicMaterial({ color: 0xff74b4, map: zoneTex(), transparent: true, opacity: 0.4, side: T.DoubleSide, depthWrite: false, fog: true })""")
rep("""    zoneWall.scale.set(r, 14, r);""", """    zoneWall.scale.set(r, 9, r);""")
rep("""    zoneWall.position.set(zone.cx, 7, zone.cz);""", """    zoneWall.position.set(zone.cx, 4.5, zone.cz);""")
rep("""  var zoneRing = new T.Mesh(new T.RingGeometry(0.985, 1, 96), new T.MeshBasicMaterial({ color: 0xff7fc0, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false }));""",
"""  var zoneRing = new T.Mesh(new T.RingGeometry(0.985, 1, 96), new T.MeshBasicMaterial({ color: 0xff8fc6, transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false }));""")

# fade the wall with distance so the horizon does not read pink
rep("""    if (G.state === 'play') {
      var moving = Math.abs(stick.x) + Math.abs(stick.y)""",
"""    // the zone wall only shows up when you are near it, so the horizon stays sky
    (function () {
      var dEdge = Math.abs(Math.hypot(player.pos.x - zone.cx, player.pos.z - zone.cz) - zone.r);
      var want = dEdge < 18 ? 0.42 : dEdge < 45 ? 0.24 : 0.08;
      var m = zoneWall.material;
      m.opacity += (want - m.opacity) * Math.min(1, dt * 3);
    })();
    if (G.state === 'play') {
      var moving = Math.abs(stick.x) + Math.abs(stick.y)""")

# 2. do not land inside a tree canopy
rep("""        player.y = 1.7;
        pushOut(player.pos, 1.1);""",
"""        player.y = 1.7;
        pushOut(player.pos, 2.6);""")

# 3. stadium: taller stepped stands with a roof over two sides
rep("""      addBlock(p.x, p.z - 17, 34, 3.4, 4.2, 0x9a9384);
      addBlock(p.x, p.z + 17, 34, 3.4, 4.2, 0x9a9384);
      addBlock(p.x - 17, p.z, 4.2, 3.4, 30, 0x9a9384);
      addBlock(p.x + 17, p.z, 4.2, 3.4, 30, 0x9a9384);""",
"""      addBlock(p.x, p.z - 17.6, 34, 5.0, 4.4, 0x9a9384);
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
      add('box', 0xd8d3c4, p.x, 6.1, p.z + 17.6, 35, 0.35, 6.5);""")

open(p,'w',encoding='utf-8').write(s)
print('patch5 ok',len(s))
