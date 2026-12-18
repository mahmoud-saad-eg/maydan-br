import re
p='assets/game.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert s.count(old)==1, ('MISS',old[:70],s.count(old))
    s=s.replace(old,new)

# 1 weapons
old=s[s.index("  var W = {"):s.index("  var player = {")]
new="""  var W = {
    pistol: { id: 'pistol', n: 'مسدس', dmg: 17, rof: 0.28, mag: 12, spread: 2.4, range: 55, res: 999, reload: 0.95, kick: 0.6, tracer: 0xffe6a0, model: 'pistol' },
    smg: { id: 'smg', n: 'رشاش', dmg: 12, rof: 0.075, mag: 36, spread: 3.6, range: 60, res: 180, reload: 1.1, kick: 0.5, tracer: 0xffe6a0, model: 'smg' },
    rifle: { id: 'rifle', n: 'بندقية', dmg: 24, rof: 0.15, mag: 30, spread: 1.9, range: 110, res: 150, reload: 1.5, kick: 0.95, tracer: 0xffe6a0, model: 'rifle' },
    sniper: { id: 'sniper', n: 'قناصة', dmg: 82, rof: 1.15, mag: 5, spread: 0.45, range: 220, res: 30, reload: 2.2, kick: 1.7, tracer: 0xd8f4ff, model: 'sniper' },
    shotgun: { id: 'shotgun', n: 'شوزن', dmg: 15, rof: 0.8, mag: 6, spread: 9, range: 34, res: 36, reload: 2.4, kick: 1.6, pellets: 8, falloff: [7, 26, 0.22], tracer: 0xffd08a, model: 'shotgun' },
    lmg: { id: 'lmg', n: 'رشاش تقيل', dmg: 16, rof: 0.075, mag: 80, spread: 4.6, range: 85, res: 240, reload: 3.3, kick: 1.15, tracer: 0xffcf6a, model: 'lmg' }
  };

"""
s=s.replace(old,new)

# 2 gun models
start=s.index("  var gun = new T.Group();")
end=s.index("  scene.add(camera);")+len("  scene.add(camera);")
new_gun=open('/tmp/gunblock.js',encoding='utf-8').read()
s=s[:start]+new_gun+s[end:]

# 3 shoot
start=s.index("  function shoot() {")
end=s.index("  function startReload(fast) {")
new_shoot=open('/tmp/shootblock.js',encoding='utf-8').read()
s=s[:start]+new_shoot+s[end:]

# 4 reload time
rep("""    player.reloadEnd = performance.now() / 1000 + (fast ? 0.8 : 1.15);""",
    """    var rt = player.weapon.reload || 1.15;
    player.reloadEnd = performance.now() / 1000 + (fast ? Math.min(0.85, rt * 0.65) : rt);""")

# 5 loot defs
rep("""    { k: 'sniper', c: 0xffd166, t: 'قناصة' },""",
    """    { k: 'sniper', c: 0xffd166, t: 'قناصة' },
    { k: 'shotgun', c: 0xff9a3c, t: 'شوزن' },
    { k: 'lmg', c: 0xc77dff, t: 'رشاش تقيل' },""")
rep("""    if (kind === 'rifle' || kind === 'smg' || kind === 'sniper') {
      var L = kind === 'sniper' ? 0.95 : kind === 'rifle' ? 0.74 : 0.52;""",
    """    if (kind === 'rifle' || kind === 'smg' || kind === 'sniper' || kind === 'shotgun' || kind === 'lmg') {
      var L = kind === 'sniper' ? 0.95 : kind === 'lmg' ? 0.86 : kind === 'shotgun' ? 0.8 : kind === 'rifle' ? 0.74 : 0.52;""")
rep("""put(pick(['rifle', 'smg', 'sniper', 'medkit', 'armor', 'ammo', 'ammo'])""",
    """put(pick(['rifle', 'smg', 'sniper', 'shotgun', 'lmg', 'medkit', 'armor', 'ammo', 'ammo'])""")
rep("""put(pick(['rifle', 'smg', 'medkit', 'armor', 'ammo', 'sniper'])""",
    """put(pick(['rifle', 'smg', 'shotgun', 'lmg', 'medkit', 'armor', 'ammo', 'sniper'])""")
rep("""put(pick(['medkit', 'ammo', 'armor', 'smg']),""",
    """put(pick(['medkit', 'ammo', 'armor', 'smg', 'shotgun']),""")

# 6 sounds
rep("""    shot: function (w) { blip(w === 'sniper' ? 150 : w === 'smg' ? 280 : 240, 0.07, 'square', w === 'sniper' ? 0.14 : 0.1, 60); noise(0.07, w === 'sniper' ? 0.18 : 0.12, 2600); },""",
"""    shot: function (w) {
      if (w === 'shotgun') { blip(96, 0.16, 'sawtooth', 0.16, 42); noise(0.2, 0.26, 1500); }
      else if (w === 'sniper') { blip(150, 0.1, 'square', 0.15, 55); noise(0.12, 0.2, 2200); }
      else if (w === 'lmg') { blip(120, 0.08, 'square', 0.13, 50); noise(0.1, 0.16, 2000); }
      else if (w === 'smg') { blip(300, 0.05, 'square', 0.085, 90); noise(0.05, 0.09, 3000); }
      else { blip(240, 0.07, 'square', 0.1, 60); noise(0.07, 0.12, 2600); }
    },""")

# 7 frame gun block
rep("""    gun.visible = G.state === 'play' && !thirdPerson;
    if (G.state === 'play') {
      player.kick *= Math.pow(0.0025, dt);
      gun.position.z = -0.54 + player.kick * 0.06;
      gun.position.y = -0.215 - player.kick * 0.01;
      gun.rotation.x = 0.05 + player.kick * 0.14;
    }""",
"""    syncGun();
    gunRoot.visible = G.state === 'play' && !thirdPerson;
    if (G.state === 'play') {
      player.kick *= Math.pow(0.0025, dt);
      var rec = (player.weapon.kick || 0.9);
      gunRoot.position.z = -0.54 + player.kick * 0.06 * rec;
      gunRoot.position.y = -0.215 - player.kick * 0.012 * rec;
      gunRoot.rotation.x = 0.05 + player.kick * 0.16 * rec;
    }""")

# 8 muzzle opacity uses muzzle pos already; ensure takeLoot sets weapon then sync
open(p,'w',encoding='utf-8').write(s)
print('patch1 ok', len(s))
