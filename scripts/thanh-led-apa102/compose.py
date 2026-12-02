# Ghép ảnh render KiCad (nền trong suốt) lên nền tối của trang, xuất WebP cho bài viết.
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

SRC = Path(sys.argv[1])
OUT = Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)


def background(w, h):
    """Nền giống khung xem 3D: ellipse xanh đậm ở giữa, tối dần ra mép."""
    bg = Image.new("RGB", (w, h), (2, 2, 4))
    glow = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(glow)
    d.ellipse((w * 0.08, h * 0.0, w * 0.92, h * 0.95), fill=255)
    glow = glow.filter(ImageFilter.GaussianBlur(min(w, h) * 0.22))
    mid = Image.new("RGB", (w, h), (20, 26, 62))
    return Image.composite(mid, bg, glow)


def place(canvas, img, dx, dy):
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    layer.paste(img, (dx, dy), img)
    return Image.alpha_composite(canvas, layer)


def load(name):
    return Image.open(SRC / name).convert("RGBA")


def save(img, name, q=86):
    img.convert("RGB").save(OUT / name, "WEBP", quality=q, method=6)
    print(name, img.size, (OUT / name).stat().st_size // 1024, "KB")


# Banner 1600x640: thanh trắng phía trên, thanh đen phía dưới, đầu pad nằm trong vùng giữa (thẻ tin cắt 16:9).
W, H = 1600, 640
c = background(W, H).convert("RGBA")
c = place(c, load("hero_white.png"), -150, -265)
c = place(c, load("hero_black.png"), 130, -70)
save(c, "banner.webp")

# Ảnh trong bài 1600x900 trên cùng nền.
for src, dst in (
    ("hero_black.png", "pcb-den-phoi-canh.webp"),
    ("hero_white.png", "pcb-trang-phoi-canh.webp"),
    ("end_top_black.png", "pcb-den-dau-pad-mat-tren.webp"),
    ("end_bot_black.png", "pcb-den-dau-pad-mat-duoi.webp"),
    ("end_top_white.png", "pcb-trang-dau-pad-mat-tren.webp"),
    ("end_bot_white.png", "pcb-trang-dau-pad-mat-duoi.webp"),
):
    im = load(src)
    c = place(background(*im.size).convert("RGBA"), im, 0, 0)
    # Ảnh soi đầu pad: cắt 4:3 về phía có pad (thư viện ảnh trong bài cắt khung 4:3 từ giữa).
    if src.startswith("end_"):
        w, h = c.size
        cw = round(h * 4 / 3)
        x0 = 0 if "_top_" in src else w - cw
        c = c.crop((x0, 0, x0 + cw, h))
    save(c, dst)
