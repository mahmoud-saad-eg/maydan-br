p='assets/game.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert s.count(old)==1,('MISS',old[:70],s.count(old))
    s=s.replace(old,new)

# helper: darken a colour for surfaces that sit in the roof's shade
rep("""  function addRoof(x, z, w, d, color) {""",
"""  function shade(c, f) {
    var r = ((c >> 16) & 255) * f | 0, g = ((c >> 8) & 255) * f | 0, b = (c & 255) * f | 0;
    return (r << 16) | (g << 8) | b;
  }
  function addRoof(x, z, w, d, color) {""")

# inside faces of the walls are in shade, not in the sun
rep("""    // roofline trim so the silhouette reads as a building""",
"""    // the inside faces of the walls are in the roof's shade
    var lin = shade(wallC, 0.66), lt = 0.06, ly = h * 0.5;
    add('box', lin, cx, ly, cz + d / 2 - t / 2 - lt, w - 0.2, h - 0.1, lt);
    add('box', lin, cx - w / 2 + t / 2 + lt, ly, cz, lt, h - 0.1, d - 0.2);
    add('box', lin, cx + w / 2 - t / 2 - lt, ly, cz, lt, h - 0.1, d - 0.2);
    var dg = w * 0.34;
    add('box', lin, cx - (dg + (w - dg) / 2) / 2, ly, cz - d / 2 + t / 2 + lt, (w - dg) / 2 - 0.1, h - 0.1, lt);
    add('box', lin, cx + (dg + (w - dg) / 2) / 2, ly, cz - d / 2 + t / 2 + lt, (w - dg) / 2 - 0.1, h - 0.1, lt);
    // roofline trim so the silhouette reads as a building""")

# floor inside is deeper in shade
rep("""    add('box', 0x6d6558, cx, 0.04, cz, w - 0.9, 0.03, d - 0.9);""",
"""    add('box', 0x585045, cx, 0.04, cz, w - 0.9, 0.03, d - 0.9);""")

open(p,'w',encoding='utf-8').write(s)
print('patch10 ok',len(s))
