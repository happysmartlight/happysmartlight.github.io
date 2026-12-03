// Sơ đồ "Ứng dụng → Router → Mạch → dải LED" của phần Hệ sinh thái: dòng hạt sáng có đuôi chạy dọc dây,
// router phát vòng sóng, mạch chớp khi gói đi qua, 2 dải LED sáng lan từ trái sang khi dữ liệu tới.
// Canvas 2D (không three.js), vị trí đo từ chính các nút DOM nên bố cục do Tailwind quyết định.

export type FlowMode = "fast" | "normal" | "burst";

export interface FlowAnchors {
  app: HTMLElement;
  routerIcon: HTMLElement;
  router: HTMLElement;
  controllerIcon: HTMLElement;
  controller: HTMLElement;
  /** Hộp chứa 2 dải LED (điểm dữ liệu đi vào). */
  leds: HTMLElement;
  /** Chỗ vẽ LED của từng kênh (phần tử rỗng, cỡ cố định). */
  ch1: HTMLElement;
  ch2: HTMLElement;
}

export interface FlowOptions {
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  anchors: FlowAnchors;
  /** Màu hạt đoạn đầu + màu dải CH1 (màu của phần mềm đang chọn). */
  color: string;
  mode: FlowMode;
  /** Người dùng bật "giảm chuyển động": vẽ một khung tĩnh, không chạy hạt. */
  still: boolean;
}

export interface Flow {
  setTheme(color: string, mode: FlowMode): void;
  setRunning(on: boolean): void;
  dispose(): void;
}

const CYAN = "#00f0ff";
const PINK = "#ff007f";
const SEG_TIME: Record<FlowMode, number> = { fast: 0.34, normal: 0.6, burst: 0.4 };
const LED_GAP = 9;

interface Seg {
  x: number;
  y0: number;
  y1: number;
}
interface Packet {
  t: number;
  done: boolean;
}
interface Wave {
  t0: number;
  color: string;
}
interface Ring {
  x: number;
  y: number;
  t0: number;
  color: string;
  r: number;
}

export function createFlow(opts: FlowOptions): Flow {
  const { canvas, container, anchors } = opts;
  const ctx = canvas.getContext("2d")!;
  let color = opts.color;
  let mode = opts.mode;
  let running = false;

  // Sprite quầng sáng theo màu (vẽ sẵn, mỗi khung chỉ drawImage).
  const sprites = new Map<string, HTMLCanvasElement>();
  function sprite(c: string): HTMLCanvasElement {
    let s = sprites.get(c);
    if (s) return s;
    s = document.createElement("canvas");
    s.width = s.height = 64;
    const x = s.getContext("2d")!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.18, c);
    g.addColorStop(0.45, withAlpha(c, 0.35));
    g.addColorStop(1, withAlpha(c, 0));
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    sprites.set(c, s);
    return s;
  }

  // ---- Đo vị trí các nút (toạ độ CSS px trong container) ----
  let W = 0;
  let H = 0;
  let dpr = 1;
  let segs: Seg[] = [];
  let routerC = { x: 0, y: 0, r: 0 };
  let ctrlC = { x: 0, y: 0, r: 0 };
  let strips: { x: number; y: number; n: number }[] = [];
  function rel(el: HTMLElement) {
    const a = el.getBoundingClientRect();
    const b = container.getBoundingClientRect();
    return { l: a.left - b.left, t: a.top - b.top, r: a.right - b.left, b: a.bottom - b.top, w: a.width, h: a.height };
  }
  function measure() {
    const b = container.getBoundingClientRect();
    W = b.width;
    H = b.height;
    if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const app = rel(anchors.app);
    const ri = rel(anchors.routerIcon);
    const rb = rel(anchors.router);
    const ci = rel(anchors.controllerIcon);
    const cb = rel(anchors.controller);
    const lb = rel(anchors.leds);
    const x = ri.l + ri.w / 2;
    segs = [
      { x, y0: app.b + 6, y1: ri.t - 6 },
      { x, y0: rb.b + 6, y1: ci.t - 6 },
      { x, y0: cb.b + 6, y1: lb.t - 4 },
    ];
    routerC = { x, y: ri.t + ri.h / 2, r: ri.w / 2 };
    ctrlC = { x, y: ci.t + ci.h / 2, r: ci.w / 2 };
    strips = [anchors.ch1, anchors.ch2].map((el) => {
      const r = rel(el);
      return { x: r.l + LED_GAP / 2, y: r.t + r.h / 2, n: Math.max(4, Math.floor(r.w / LED_GAP)) };
    });
    if (!running) draw(0);
  }
  const ro = new ResizeObserver(() => measure());
  ro.observe(container);

  // ---- Trạng thái mô phỏng ----
  let clock = 0;
  let nextSpawn = 0;
  let burstLeft = 0;
  const packets: Packet[] = [];
  const waves: Wave[] = [];
  const rings: Ring[] = [];

  function spawn() {
    packets.push({ t: 0, done: false });
  }
  function schedule() {
    if (mode === "burst") {
      if (burstLeft > 0) {
        burstLeft--;
        nextSpawn = clock + 0.13;
      } else {
        burstLeft = 2;
        nextSpawn = clock + 1.15;
      }
    } else nextSpawn = clock + (mode === "fast" ? 0.42 : 0.85);
  }

  function step(dt: number) {
    clock += dt;
    if (clock >= nextSpawn) {
      spawn();
      schedule();
    }
    const segT = SEG_TIME[mode];
    for (const p of packets) {
      const before = p.t;
      p.t += dt / segT;
      // Qua router (hết đoạn 1) / qua mạch (hết đoạn 2) / tới dải LED (hết đoạn 3).
      if (before < 1 && p.t >= 1) rings.push({ x: routerC.x, y: routerC.y, t0: clock, color: CYAN, r: routerC.r });
      if (before < 2 && p.t >= 2) rings.push({ x: ctrlC.x, y: ctrlC.y, t0: clock, color: color, r: ctrlC.r });
      if (before < 3 && p.t >= 3) {
        waves.push({ t0: clock, color });
        p.done = true;
      }
    }
    for (let i = packets.length - 1; i >= 0; i--) if (packets[i].done) packets.splice(i, 1);
    for (let i = waves.length - 1; i >= 0; i--) if (clock - waves[i].t0 > 3) waves.splice(i, 1);
    for (let i = rings.length - 1; i >= 0; i--) if (clock - rings[i].t0 > 0.9) rings.splice(i, 1);
  }

  /** Vị trí của gói theo tiến độ 0..3 (mỗi đoạn dây = 1). */
  function posAt(t: number): { x: number; y: number; seg: number } | null {
    const k = Math.floor(t);
    if (k < 0 || k > 2) return null;
    const s = segs[k];
    const f = t - k;
    const e = f * f * (3 - 2 * f);
    return { x: s.x, y: s.y0 + (s.y1 - s.y0) * e, seg: k };
  }
  const segColor = (k: number) => (k === 0 ? color : k === 1 ? CYAN : PINK);

  function draw(_dt: number) {
    if (!W || !segs.length) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";

    // Dây nền + lớp sáng mờ chạy dọc dây.
    segs.forEach((s, k) => {
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 3;
      ctx.setLineDash(k === 0 ? [4, 4] : []);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y0);
      ctx.lineTo(s.x, s.y1);
      ctx.stroke();
      ctx.setLineDash([]);
      const g = ctx.createLinearGradient(0, s.y0, 0, s.y1);
      const c = segColor(k);
      const phase = opts.still ? 0.5 : (clock * 0.8 + k * 0.33) % 1;
      g.addColorStop(0, withAlpha(c, 0));
      g.addColorStop(Math.max(0, phase - 0.25), withAlpha(c, 0));
      g.addColorStop(phase, withAlpha(c, 0.35));
      g.addColorStop(Math.min(1, phase + 0.25), withAlpha(c, 0));
      g.addColorStop(1, withAlpha(c, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y0);
      ctx.lineTo(s.x, s.y1);
      ctx.stroke();
    });

    ctx.globalCompositeOperation = "lighter";
    // Vòng sóng ở router / mạch.
    for (const r of rings) {
      const a = (clock - r.t0) / 0.9;
      ctx.strokeStyle = withAlpha(r.color, 0.55 * (1 - a));
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r + 4 + a * 26, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Gói dữ liệu + đuôi.
    for (const p of packets) {
      const head = posAt(Math.min(p.t, 2.999));
      if (!head) continue;
      const c = segColor(head.seg);
      const s = segs[head.seg];
      const tail = Math.max(s.y0, head.y - 46);
      const g = ctx.createLinearGradient(0, tail, 0, head.y);
      g.addColorStop(0, withAlpha(c, 0));
      g.addColorStop(1, withAlpha(c, 0.85));
      ctx.strokeStyle = g;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(head.x, tail);
      ctx.lineTo(head.x, head.y);
      ctx.stroke();
      const f = p.t - head.seg;
      const alpha = Math.min(1, f * 6, (1 - f) * 6 + 0.2);
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite(c), head.x - 16, head.y - 16, 32, 32);
      ctx.globalAlpha = 1;
    }

    // 2 dải LED: sóng sáng từ trái sang khi dữ liệu tới.
    strips.forEach((st, ch) => {
      for (let i = 0; i < st.n; i++) {
        let b = opts.still ? 0.75 : 0.12;
        let c = ch === 0 ? color : CYAN;
        for (const w of waves) {
          const d = clock - w.t0 - i * 0.035;
          if (d < 0) continue;
          const v = Math.exp(-d * 3.2);
          if (v > b) {
            b = v;
            c = ch === 0 ? w.color : CYAN;
          }
        }
        const x = st.x + i * LED_GAP;
        ctx.globalAlpha = 0.35 + 0.65 * b;
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(x, st.y, 3, 0, Math.PI * 2);
        ctx.fill();
        if (b > 0.2) {
          ctx.globalAlpha = b;
          const r = 9 + 5 * b;
          ctx.drawImage(sprite(c), x - r, st.y - r, r * 2, r * 2);
        }
      }
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  let raf = 0;
  let last = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
    last = now;
    if (document.hidden) return;
    step(dt);
    draw(dt);
  };

  measure();
  if (opts.still) draw(0);

  return {
    setTheme(c, m) {
      color = c;
      mode = m;
      nextSpawn = Math.min(nextSpawn, clock + 0.1);
      // Tên phần mềm đổi có thể làm khối chữ cao / thấp đi: đo lại sau khi React vẽ xong.
      requestAnimationFrame(() => measure());
      if (opts.still) draw(0);
    },
    setRunning(on) {
      if (opts.still || on === running) return;
      running = on;
      if (on) {
        last = 0;
        raf = requestAnimationFrame(tick);
      } else cancelAnimationFrame(raf);
    },
    dispose() {
      cancelAnimationFrame(raf);
      running = false;
      ro.disconnect();
      sprites.clear();
    },
  };
}

/** "rgba(r, g, b, a)" / "#rrggbb" → cùng màu với độ trong a. */
function withAlpha(c: string, a: number): string {
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b] = m[1].split(",").map((v) => v.trim());
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  const h = c.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, (x) => x + x) : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
