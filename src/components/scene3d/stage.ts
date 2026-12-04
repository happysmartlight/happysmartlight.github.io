// Khung dính full màn hình dùng chung cho các cảnh 3D chạy theo cuộn (Sản phẩm, Hệ sinh thái, ...):
//  - vị trí cuộn trong section (làm mượt) → mốc đang xem (số thực f), độ "mở đầu" intro, độ "đang chuyển" move;
//  - chữ trên khung (khối tiêu đề mở đầu, thẻ từng mốc, gợi ý cuộn): ghi thẳng opacity / transform / visibility,
//    không qua React; đặt data-intro lên section (thanh số đọc bằng CSS);
//  - đo khung chữ trên trang (khối tiêu đề, từng thẻ, thanh số) để engine đặt cảnh vào phần màn hình còn trống.
// Chỉ engine (đã nạp three.js) dùng file này, nhưng bản thân file KHÔNG import three.

export interface StageOverlays {
  /** Khối tiêu đề mở đầu (ghi opacity / transform / visibility). */
  intro: HTMLElement | null;
  /** Phần chữ trong khối mở đầu: đo để đặt cảnh vào chỗ trống. */
  introBox: HTMLElement | null;
  /** Thẻ của từng mốc (ghi opacity / transform / visibility); khung ngoài (phần tử cha) được đo. */
  cards: (HTMLElement | null)[];
  /** Thanh số: đo để chừa chỗ. */
  rail: HTMLElement | null;
  hint: HTMLElement | null;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface StageOptions {
  host: HTMLElement;
  section: HTMLElement;
  overlays: StageOverlays;
  /** Vị trí cuộn (0..1) ở giữa từng mốc. */
  stops: readonly number[];
  /** Nửa khoảng đứng yên ở mỗi mốc. */
  hold: number;
  /** Hết khoảng này thì tiêu đề mở đầu đã mờ hẳn. */
  introEnd: number;
  onStep(step: number): void;
}

export interface Stage {
  /** Vị trí cuộn đang dùng (đã làm mượt, hoặc vị trí ép khi chụp ảnh chờ). */
  p: number;
  /** Mốc đang xem (số thực: 1,4 = đang chuyển từ mốc 1 sang 2). */
  f: number;
  /** 1 ở tiêu đề mở đầu → 0 khi tới mốc đầu. */
  intro: number;
  /** 0 khi đứng ở mốc, lên 1 giữa hai mốc (để máy quay lùi ra / vòng lên). */
  move: number;
  /** Chụp ảnh chờ: cảnh giữa khung, không chừa chỗ chữ. */
  centered: boolean;
  update(dt: number): void;
  resize(w: number, h: number): void;
  /** Phần màn hình trống (px trong khung) ứng với f / intro hiện tại. */
  free(out: Box): Box;
  preview(p: number | null, centered?: boolean): void;
  dispose(): void;
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const band = (p: number, a: number, b: number, c: number, d: number) => smooth((p - a) / (b - a)) * (1 - smooth((p - c) / (d - c)));
const area = (b: Box) => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
/** Thanh menu cố định trên cùng. */
const TOPBAR = 72;

export function createStage(o: StageOptions): Stage {
  const { host, section, overlays, stops, hold, introEnd } = o;
  const N = stops.length;
  let W = 0;
  let H = 0;
  let scrollP = 0;
  let smoothP = -1;
  let forcedP: number | null = null;
  let lastOverlay = -1;
  let step = -2;
  let introFree: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
  let cardFree: Box[] = [];

  const onScroll = () => {
    const total = section.offsetHeight - host.clientHeight;
    scrollP = total > 0 ? clamp(-section.getBoundingClientRect().top / total) : 0;
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  function viewAt(p: number) {
    stage.intro = 1 - smooth((p - 0.015) / (stops[0] - hold - 0.015));
    stage.f = 0;
    stage.move = 0;
    for (let i = 0; i < N - 1; i++) {
      const a = stops[i] + hold;
      const b = stops[i + 1] - hold;
      if (p <= a) break;
      const u = clamp((p - a) / (b - a));
      stage.f = i + smooth(u);
      stage.move = Math.sin(Math.PI * u);
    }
  }

  function applyOverlays(p: number) {
    let s = -1;
    stops.forEach((c, i) => {
      if (Math.abs(p - c) < hold + 0.05 || (i === N - 1 && p > c)) s = i;
    });
    if (s !== step) {
      step = s;
      o.onStep(s);
    }
    if (Math.abs(p - lastOverlay) < 0.0005) return;
    lastOverlay = p;
    const o0 = 1 - smooth((p - 0.01) / (introEnd - 0.01));
    section.dataset.intro = o0 > 0.5 ? "1" : "0";
    const { intro, cards, hint } = overlays;
    if (intro) {
      intro.style.opacity = String(o0);
      intro.style.transform = `translate3d(0, ${-(1 - o0) * 40}px, 0)`;
      intro.style.pointerEvents = o0 < 0.3 ? "none" : "";
      intro.style.visibility = o0 < 0.01 ? "hidden" : "";
    }
    if (hint) hint.style.opacity = String(o0);
    cards.forEach((el, i) => {
      if (!el) return;
      const c = stops[i];
      // Thẻ cuối giữ tới hết phần (khung dính nhả ra thì thẻ trôi lên cùng trang).
      const out = i === N - 1 ? 2 : c + hold;
      const v = band(p, c - hold - 0.04, c - hold, out, out + 0.04);
      el.style.opacity = String(v);
      el.style.transform = `translate3d(0, ${(1 - v) * 24}px, 0)`;
      el.style.pointerEvents = v > 0.5 ? "auto" : "none";
      el.style.visibility = v < 0.01 ? "hidden" : "";
    });
  }

  /** Khung trống lớn nhất quanh box (bên phải / dưới / trên), trừ thanh menu và thanh số. */
  function freeAround(box: Box | null, rail: Box | null): Box {
    const m = Math.max(12, Math.min(W, H) * 0.03);
    // Màn dọc: chừa đáy cho dòng gợi ý cuộn / nút Zalo.
    const f: Box = { x0: m, y0: TOPBAR, x1: W - m, y1: H - (W < H ? 64 : m) };
    if (rail) {
      if (rail.x0 > W * 0.55) f.x1 = Math.min(f.x1, rail.x0 - m);
      else if (rail.y1 < H * 0.4) f.y0 = Math.max(f.y0, rail.y1 + 8);
    }
    if (!box) return f;
    const options: Box[] = [
      { ...f, x0: Math.max(f.x0, box.x1 + m) },
      { ...f, y0: Math.max(f.y0, box.y1 + 8) },
      { ...f, y1: Math.min(f.y1, box.y0 - 8) },
    ];
    return options.reduce((a, b) => (area(b) > area(a) ? b : a));
  }

  function measure() {
    if (!W || !H) return;
    const hr = host.getBoundingClientRect();
    const rel = (el: Element | null | undefined): Box | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return { x0: r.left - hr.left, y0: r.top - hr.top, x1: r.right - hr.left, y1: r.bottom - hr.top };
    };
    const portrait = W < H;
    // Không có phần tử (trang chụp ảnh chờ): chữ mở đầu chiếm nửa trái (màn ngang) / 45% trên (màn dọc).
    const introBox = rel(overlays.introBox) ?? (portrait ? { x0: 0, y0: 0, x1: W, y1: H * 0.45 } : { x0: 0, y0: H * 0.3, x1: W * 0.46, y1: H * 0.7 });
    const rail = rel(overlays.rail);
    introFree = freeAround(introBox, null);
    cardFree = stops.map((_, i) => {
      const box = rel(overlays.cards[i]?.parentElement) ?? (portrait ? { x0: 0, y0: H * 0.56, x1: W, y1: H } : { x0: 0, y0: H * 0.2, x1: W * 0.36, y1: H * 0.8 });
      return freeAround(box, rail);
    });
  }
  const ro = new ResizeObserver(measure);
  for (const el of [overlays.introBox, overlays.rail, ...overlays.cards.map((c) => c?.parentElement)]) if (el) ro.observe(el);
  document.fonts?.ready.then(measure);

  const stage: Stage = {
    p: 0,
    f: 0,
    intro: 1,
    move: 0,
    centered: false,
    update(dt) {
      if (smoothP < 0) smoothP = scrollP;
      smoothP += (scrollP - smoothP) * (1 - Math.exp(-dt * 6));
      const p = forcedP ?? smoothP;
      stage.p = p;
      applyOverlays(p);
      viewAt(p);
    },
    resize(w, h) {
      W = w;
      H = h;
      measure();
      onScroll();
    },
    free(out) {
      const m = Math.max(12, Math.min(W, H) * 0.04);
      const full: Box = { x0: m, y0: m, x1: W - m, y1: H - m };
      const i0 = Math.floor(stage.f);
      const i1 = Math.min(N - 1, i0 + 1);
      const u = stage.f - i0;
      const A = stage.centered ? full : (cardFree[i0] ?? full);
      const B = stage.centered ? full : (cardFree[i1] ?? full);
      const I = stage.centered ? full : introFree;
      for (const k of ["x0", "y0", "x1", "y1"] as const) out[k] = lerp(lerp(A[k], B[k], u), I[k], stage.intro);
      return out;
    },
    preview(p, centered = false) {
      forcedP = p;
      stage.centered = centered;
      lastOverlay = -1;
      if (p !== null) {
        stage.p = p;
        viewAt(p);
      }
    },
    dispose() {
      window.removeEventListener("scroll", onScroll);
      ro.disconnect();
      // Về trạng thái ban đầu của trang (tiêu đề hiện, thẻ ẩn): engine có thể được dựng lại khi cuộn quay lại.
      delete section.dataset.intro;
      for (const el of [overlays.intro, overlays.hint]) {
        if (!el) continue;
        el.style.opacity = "";
        el.style.transform = "";
        el.style.pointerEvents = "";
        el.style.visibility = "";
      }
      for (const el of overlays.cards) {
        if (!el) continue;
        el.style.opacity = "0";
        el.style.transform = "";
        el.style.pointerEvents = "none";
        el.style.visibility = "hidden";
      }
    },
  };
  // Đặt chữ đúng vị trí cuộn ngay (engine dựng lại giữa chừng thì không thấy nhảy).
  onScroll();
  applyOverlays(scrollP);
  return stage;
}
