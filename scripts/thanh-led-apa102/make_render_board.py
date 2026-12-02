# Bản sao bo CHỈ để render ảnh quảng cáo: bỏ hết đường mạch, via, vùng đồng (không lộ layout),
# bỏ lớp kem hàn trên 8 pad nguồn để thấy mặt mạ vàng, đặt màu phủ hàn / chữ in và lớp mạ ENIG trong stackup.
# "C:/Program Files/KiCad/9.0/bin/python.exe" make_render_board.py <bo gốc> <bo ra> <black|white>
import sys
import pcbnew

src, out, variant = sys.argv[1:4]
MASK, SILK = {"black": ("Black", "White"), "white": ("White", "Black")}[variant]

b = pcbnew.LoadBoard(src)
tracks = list(b.GetTracks())
zones = list(b.Zones())
for t in tracks:
    b.Remove(t)
for z in zones:
    b.Remove(z)

paste_off = 0
for f in b.GetFootprints():
    if f.GetFPIDAsString().endswith(":PAD-POWER"):
        for p in f.Pads():
            ls = p.GetLayerSet()
            ls.RemoveLayer(pcbnew.F_Paste)
            ls.RemoveLayer(pcbnew.B_Paste)
            p.SetLayerSet(ls)
            paste_off += 1
pcbnew.SaveBoard(out, b)

t = open(out, encoding="utf-8", newline="").read()
nl = "\r\n" if "\r\n" in t else "\n"
reps = 0
for typ, color in (("Top Silk Screen", SILK), ("Bottom Silk Screen", SILK), ("Top Solder Mask", MASK), ("Bottom Solder Mask", MASK)):
    key = '(type "%s")' % typ
    assert t.count(key) == 1, typ
    i = t.index(key)
    indent = t[t.rindex(nl, 0, i) + len(nl):i]
    t = t.replace(key, key + nl + indent + '(color "%s")' % color)
    reps += 1
assert t.count('(copper_finish "None")') == 1
t = t.replace('(copper_finish "None")', '(copper_finish "ENIG")')
open(out, "w", encoding="utf-8", newline="").write(t)
print("removed %d tracks/vias, %d zones; paste off %d pads; stackup %s mask / %s silk, ENIG" % (len(tracks), len(zones), paste_off, MASK, SILK))
