# Nhận ảnh (dataURL webp / jpeg base64, gửi dạng text/plain) từ scripts/scene3d-posters.html, ghi vào public/img:
# ảnh chờ cảnh 3D trang chủ (tên trần → img/home) và ảnh sản phẩm dựng 3D (img/products/<id>/...).
# Chỉ nghe 127.0.0.1, chỉ nhận đúng các đường dẫn trong ALLOWED. Chạy: python scripts/scene3d-posters-save.py
import base64, http.server, os, sys
# Console Windows mặc định cp1252, in tiếng Việt sẽ lỗi ngay dòng print cuối.
sys.stdout.reconfigure(encoding="utf-8")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "img")
HOME = {"hero-3d.webp", "hero-3d-mobile.webp", "poi-light.webp", "poi-light-square.webp"} | {f"about-3d-{n}.webp" for n in range(1, 5)} | {"about-3d.webp", "about-3d-m.webp"} \
    | {"apps-3d.webp", "apps-3d-m.webp"} | {f"apps-3d-{n}.webp" for n in range(1, 7)} \
    | {"products-3d.webp", "products-3d-m.webp"} | {"eco-3d.webp", "eco-3d-m.webp"} \
    | {"features-3d.webp", "features-3d-m.webp"} | {f"features-3d-{n}.webp" for n in range(1, 7)}
SHOTS = {"matrix": ["hero", "front", "side"], "poi": ["hero", "pads", "back"]}
ALLOWED = {"home/" + n for n in HOME} \
    | {f"products/{p}/{p}-3d-{v}.webp" for p, vs in SHOTS.items() for v in vs} \
    | {f"products/{p}/{p}-og.jpg" for p in SHOTS}
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        name = self.path.lstrip("/")
        if "/" not in name: name = "home/" + name
        n = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(n).decode()
        kind = "jpeg" if name.endswith(".jpg") else "webp"
        if name not in ALLOWED or not body.startswith(f"data:image/{kind};base64,"):
            self.send_response(400); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers(); return
        data = base64.b64decode(body.split(",", 1)[1])
        path = os.path.join(OUT, *name.split("/"))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f: f.write(data)
        self.send_response(200); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers()
        self.wfile.write(str(len(data)).encode())
print("Đang nhận ảnh ở http://127.0.0.1:8766 → " + os.path.normpath(OUT))
http.server.HTTPServer(("127.0.0.1", 8766), H).serve_forever()
