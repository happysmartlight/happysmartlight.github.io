# Bản sao bo HSL 2X PRO 1S CHỈ để dựng ảnh và mô hình 3D cho trang web: bỏ hết đường mạch, via, vùng đồng và chữ
# trên lớp đồng (không lộ layout), bỏ lớp kem hàn trên các pad hàn dây để thấy mặt pad, đặt màu phủ hàn / chữ in
# và lớp mạ trong stackup. Luôn chạy trên BẢN SAO của dự án KiCad, không chạy trong repo mạch.
#
#   "C:/Program Files/KiCad/9.0/bin/python.exe" make_render_board.py <bo gốc> <bo ra> <white|black>
#
# Hai MOSFET nguồn Q1 / Q10 (AO DFN 5x6) dùng tệp STEP mà kicad-cli không dựng được lưới (linh kiện bị trống trên
# ảnh và trong GLB), nên bản sao trỏ sang mô hình DFN-8 6x5 mm cùng cỡ vỏ của thư viện KiCad.
import sys
import pcbnew

src, out, variant = sys.argv[1:4]
MASK, SILK = {"black": ("Black", "White"), "white": ("White", "Black")}[variant]
AO_DFN = "AO_DFN-8-1EP_5.55x5.2mm_P1.27mm_EP4.12x4.6mm.step"
DFN_6X5 = "DFN-8-1EP_6x5mm_P1.27mm_EP4x4mm.step"

b = pcbnew.LoadBoard(src)
# Gỡ kem hàn TRƯỚC khi xoá đường mạch / hình vẽ: gọi GetFootprints() sau khi đã Remove() làm pcbnew 9.0.5 sập.
paste_off = 0
for f in b.GetFootprints():
    if ":PAD-POWER" in f.GetFPIDAsString():
        for p in f.Pads():
            ls = p.GetLayerSet()
            ls.RemoveLayer(pcbnew.F_Paste)
            ls.RemoveLayer(pcbnew.B_Paste)
            p.SetLayerSet(ls)
            paste_off += 1
tracks = list(b.GetTracks())
zones = list(b.Zones())
for t in tracks:
    b.Remove(t)
for z in zones:
    b.Remove(z)

# Chữ / kích thước vẽ trên lớp đồng (hai số đo 64 và 20 nằm ngoài mép bo).
COPPER = (pcbnew.F_Cu, pcbnew.In1_Cu, pcbnew.In2_Cu, pcbnew.B_Cu)
copper_text = 0
for d in list(b.GetDrawings()):
    if d.GetLayer() in COPPER:
        b.Remove(d)
        copper_text += 1
pcbnew.SaveBoard(out, b)

t = open(out, encoding="utf-8", newline="").read()
nl = "\r\n" if "\r\n" in t else "\n"
for typ, color in (("Top Silk Screen", SILK), ("Bottom Silk Screen", SILK), ("Top Solder Mask", MASK), ("Bottom Solder Mask", MASK)):
    key = '(type "%s")' % typ
    assert t.count(key) == 1, typ
    i = t.index(key)
    indent = t[t.rindex(nl, 0, i) + len(nl):i]
    t = t.replace(key, key + nl + indent + '(color "%s")' % color)
assert t.count('(copper_finish "None")') == 1
t = t.replace('(copper_finish "None")', '(copper_finish "ENIG")')
swapped = t.count(AO_DFN)
t = t.replace(AO_DFN, DFN_6X5)
open(out, "w", encoding="utf-8", newline="").write(t)
print("removed %d tracks/vias, %d zones, %d copper drawings; paste off %d pads; %d DFN models swapped; stackup %s mask / %s silk, ENIG"
      % (len(tracks), len(zones), copper_text, paste_off, swapped, MASK, SILK))
