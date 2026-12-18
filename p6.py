p='assets/game.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert s.count(old)==1,('MISS',old[:70],s.count(old))
    s=s.replace(old,new)

# a pending reload must not re-arm itself before it can finish
rep("""  function startReload(fast) {
    if (player.reloadEnd > performance.now() / 1000) return;""",
"""  function startReload(fast) {
    if (player.reloadEnd) return;""")

rep("""      if (firing) shoot();
      if (player.mag <= 0 && player.res > 0 && player.reloadEnd < performance.now() / 1000) startReload(true);
      if (player.reloadEnd && performance.now() / 1000 >= player.reloadEnd) { finishReload(); player.reloadEnd = 0; }""",
"""      if (firing) shoot();
      var nowS = performance.now() / 1000;
      if (player.reloadEnd && nowS >= player.reloadEnd) { finishReload(); player.reloadEnd = 0; }
      if (player.mag <= 0 && player.res > 0 && !player.reloadEnd) startReload(true);""")

open(p,'w',encoding='utf-8').write(s)
print('patch6 ok',len(s))
