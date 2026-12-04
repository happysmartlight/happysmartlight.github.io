# Nhận ảnh chờ (dataURL webp base64, gửi dạng text/plain) từ scripts/scene3d-posters.html, ghi vào public/img/home.
# Chỉ nghe 127.0.0.1, chỉ nhận đúng các tên file trong ALLOWED. Chạy: python scripts/scene3d-posters-save.py
import base64, http.server, os, sys
# Console Windows mặc định cp1252, in tiếng Việt sẽ lỗi ngay dòng print cuối.
sys.stdout.reconfigure(encoding="utf-8")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "img", "home")
ALLOWED = {"hero-3d.webp", "hero-3d-mobile.webp", "poi-light.webp", "poi-light-square.webp"} | {f"about-3d-{n}.webp" for n in range(1, 5)}
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        name = self.path.lstrip("/")
        n = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(n).decode()
        if name not in ALLOWED or not body.startswith("data:image/webp;base64,"):
            self.send_response(400); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers(); return
        data = base64.b64decode(body.split(",", 1)[1])
        with open(os.path.join(OUT, name), "wb") as f: f.write(data)
        self.send_response(200); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers()
        self.wfile.write(str(len(data)).encode())
print("Đang nhận ảnh ở http://127.0.0.1:8766 → " + os.path.normpath(OUT))
http.server.HTTPServer(("127.0.0.1", 8766), H).serve_forever()
