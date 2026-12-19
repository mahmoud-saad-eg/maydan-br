p='assets/game.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert s.count(old)==1,('MISS',old[:70],s.count(old))
    s=s.replace(old,new)

# per-weapon aim zoom
rep("tracer: 0xffe6a0, model: 'pistol' }", "tracer: 0xffe6a0, model: 'pistol', zoom: 50 }")
rep("tracer: 0xffe6a0, model: 'smg' }", "tracer: 0xffe6a0, model: 'smg', zoom: 44 }")
rep("tracer: 0xffe6a0, model: 'rifle' }", "tracer: 0xffe6a0, model: 'rifle', zoom: 33 }")
rep("tracer: 0xd8f4ff, model: 'sniper' }", "tracer: 0xd8f4ff, model: 'sniper', zoom: 23 }")
rep("tracer: 0xffd08a, model: 'shotgun' }", "tracer: 0xffd08a, model: 'shotgun', zoom: 47 }")
rep("tracer: 0xffcf6a, model: 'lmg' }", "tracer: 0xffcf6a, model: 'lmg', zoom: 38 }")

# recoil punch state
rep("""    alive: true, y: 0, vy: 0, lastShot: 0, reloadEnd: 0, kick: 0, bob: 0, hurtT: 0, kills: 0""",
"""    alive: true, y: 0, vy: 0, lastShot: 0, reloadEnd: 0, kick: 0, bob: 0, hurtT: 0, kills: 0,
    punch: 0, punchV: 0, drawUntil: 0""")

# punch on every shot, and no firing while the gun is being drawn
rep("""    player.lastShot = now;
    player.mag--;
    player.kick = Math.min(1.7, player.kick + (w.kick || 0.9));""",
"""    if (now < player.drawUntil) return;
    player.lastShot = now;
    player.mag--;
    player.kick = Math.min(1.7, player.kick + (w.kick || 0.9));
    player.punchV += (w.kick || 0.9) * 0.011;""")

# camera punch + per-weapon zoom
rep("""    var targetFov = aiming ? (portrait() ? 46 : 40) : (portrait() ? 74 : 64);""",
"""    var targetFov = aiming ? (player.weapon.zoom || 40) : (portrait() ? 74 : 64);""")
rep("""    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');""",
"""    camera.rotation.set(player.pitch + player.punch, player.yaw, 0, 'YXZ');""")
rep("""      camera.rotation.set(player.pitch * 0.7, player.yaw, 0, 'YXZ');""",
"""      camera.rotation.set(player.pitch * 0.7 + player.punch, player.yaw, 0, 'YXZ');""")

# decay the punch and animate the gun coming up
rep("""    syncGun();
    gunRoot.visible = G.state === 'play' && !thirdPerson;""",
"""    player.punch += player.punchV;
    player.punchV *= Math.pow(0.02, dt);
    player.punch *= Math.pow(0.06, dt);
    syncGun();
    var drawLeft = Math.max(0, player.drawUntil - performance.now() / 1000);
    gunRoot.position.y = -0.215 - drawLeft * 0.7;
    gunRoot.rotation.z = drawLeft * 0.5;
    gunRoot.visible = G.state === 'play' && !thirdPerson;""")

# picking a gun costs a beat before it fires
rep("""      var w = W[k];
      player.weapon = w;""",
"""      var w = W[k];
      player.drawUntil = performance.now() / 1000 + 0.5;
      player.weapon = w;""")

# keep the punched pitch out of the stick look
rep("""    player.pitch = clamp(player.pitch - dy * 0.0034 * sens, -0.75, 0.7);""",
"""    player.pitch = clamp(player.pitch - dy * 0.0034 * sens, -0.85, 0.8);""")

open(p,'w',encoding='utf-8').write(s)
print('patch8 ok',len(s))
