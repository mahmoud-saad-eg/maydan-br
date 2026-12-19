p='assets/game.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert s.count(old)==1,('MISS',old[:70],s.count(old))
    s=s.replace(old,new)

rep("""    // shelf
    add('box', 0x7a5f43, cx + w * 0.26, 0.9, cz - d * 0.24, 1.4, 1.8, 0.36);""",
"""    // sofa against the long wall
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
    add('box', 0x7a5f43, cx + w * 0.26, 0.9, cz - d * 0.24, 1.4, 1.8, 0.36);""")

open(p,'w',encoding='utf-8').write(s)
print('patch7 ok',len(s))
