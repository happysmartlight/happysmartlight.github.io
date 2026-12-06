# Ghép ảnh render KiCad của HSL 2X PRO 1S (nền trong suốt) lên nền tối của trang, xuất WebP cho bài viết.
#   python compose.py <thư mục ảnh render> <public/img/post-news/hsl2x-pro-1s>
#
# Ảnh render (bản sao bo từ make_render_board.py, màu trắng):
#   kicad-cli pcb render --side top    --perspective --rotate 322,0,22  --zoom 1.15 -w 1600 --height 900  --quality high  --use-board-stackup-colors -o hero_top.png
#   kicad-cli pcb render --side bottom --perspective --rotate 322,0,338 --zoom 1.15 -w 1600 --height 900  --quality high  --use-board-stackup-colors -o hero_bottom.png
#   kicad-cli pcb render --side top    --zoom 1 -w 2400 --height 1800 --quality basic --use-board-stackup-colors -o flat_top.png
#   kicad-cli pcb render --side bottom --zoom 1 -w 2400 --height 1800 --quality basic --use-board-stackup-colors -o flat_bottom.png
# (--rotate không nhận số âm ở đầu: -38 độ viết thành 322.)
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


def fit(name, w, h, box_w, box_h, dy=0):
    """Cắt ảnh render theo phần có hình, thu vừa khung box_w x box_h (tỉ lệ so với nền), đặt giữa nền w x h."""
    im = Image.open(SRC / name).convert("RGBA")
    box = im.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
    if box[0] <= 0 or box[1] <= 0 or box[2] >= im.width or box[3] >= im.height:
        raise SystemExit("%s: bo chạm mép ảnh render (bị cắt), giảm --zoom rồi render lại" % name)
    im = im.crop(box)
    k = min(w * box_w / im.width, h * box_h / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    canvas = background(w, h).convert("RGBA")
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    layer.paste(im, ((w - im.width) // 2, (h - im.height) // 2 + dy), im)
    return Image.alpha_composite(canvas, layer)


def save(img, name, q=86):
    img.convert("RGB").save(OUT / name, "WEBP", quality=q, method=6)
    print(name, img.size, (OUT / name).stat().st_size // 1024, "KB")


# Banner 1600x640: bo nằm giữa (thẻ tin cắt 16:9 từ giữa nên bo không được tràn quá 1138 px ngang).
save(fit("hero_top.png", 1600, 640, 0.68, 0.9), "banner.webp")

# Ảnh trong bài 1600x1200: thư viện ảnh cắt khung 4:3.
for src, dst, bw, bh in (
    ("hero_top.png", "mat-tren-phoi-canh.webp", 0.9, 0.8),
    ("hero_bottom.png", "mat-duoi-phoi-canh.webp", 0.9, 0.8),
    ("flat_top.png", "mat-tren.webp", 0.92, 0.8),
    ("flat_bottom.png", "mat-duoi.webp", 0.92, 0.8),
):
    save(fit(src, 1600, 1200, bw, bh), dst)
