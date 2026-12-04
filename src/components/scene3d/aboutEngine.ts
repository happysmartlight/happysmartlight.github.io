// Cảnh 3D phần "Giới thiệu" trang chủ (khung dính full màn hình, chạy theo cuộn): 8.192 điểm sáng (đúng số LED tối
// đa của một mạch HSL 4X) mở đầu là thiên hà xoắn 4 nhánh, cuộn tới đâu các điểm bay sang hình của thẻ tới đó: chip
// ESP32-S3 + đường mạch toả ra (Công nghệ), quỹ đạo thiết bị quanh bộ điều khiển (Hệ sinh thái mở), ma trận LED
// 128 × 64 chạy hiệu ứng (Sáng tạo), khiên tổ ong + vòng bảo vệ (Bền bỉ). Đường bay gắn với vị trí cuộn (cuộn ngược
// thì bay ngược). Chỉ nạp qua import() động trong About.tsx.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Euler,
  FogExp2,
  GridHelper,
  PerspectiveCamera,
  Points,
  Scene,
  Spherical,
  Vector3,
  type Material,
} from "three";
import type { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { BLUE, PINK, PURPLE, WHITE, clamp, dotTexture, dust, ledPointsMaterial, lerp, makeBloom, makeRenderer, palette, setLedScale, smooth } from "./common";
import { ABOUT_HOLD, ABOUT_INTRO, ABOUT_STOPS } from "./aboutSteps";
import { createStage, type Box, type StageOverlays } from "./stage";
import type { Quality } from "./support";

/** Số điểm sáng của cảnh: 128 × 64 = 8.192 = số LED tối đa của một mạch HSL 4X (4 cổng × 2.048). */
export const ABOUT_LEDS = 8192;
const N = ABOUT_LEDS;

export interface AboutEngineOptions {
  /** Khung chứa canvas (khung dính full màn hình của About.tsx). */
  host: HTMLElement;
  /** Phần cuộn bao ngoài khung dính: vị trí cuộn trong phần này quyết định hình đang xem. */
  section: HTMLElement;
  quality: Quality;
  /** Có chuột: cảnh nghiêng nhẹ theo chuột. Màn cảm ứng: máy quay tự trôi chậm. */
  interactive: boolean;
  overlays: StageOverlays;
  /** Thẻ đang hiện (0..3), -1 khi đang ở tiêu đề mở đầu / giữa hai thẻ. */
  onStep(step: number): void;
  onReady(): void;
  onError(error: unknown): void;
}

export interface AboutEngine {
  /** Ép vị trí cuộn (chụp ảnh chờ); null = theo cuộn thật. centered: đặt hình giữa khung, không chừa chỗ chữ. */
  preview(p: number | null, centered?: boolean): void;
  snapshot(type?: string, quality?: number): string;
  dispose(): void;
}

type V3 = readonly [number, number, number];
interface Cam {
  target: V3;
  /** Nửa bề ngang (đơn vị cảnh) của hình khi nhìn từ góc này: phải nằm trọn trong khung. */
  fit: number;
  /** Nửa chiều cao, nếu thấp hơn fit (hình dẹt: chip nhìn chéo, ma trận 2:1). Khung ngang thì hình được to hơn. */
  fitY?: number;
  phi: number;
  theta: number;
}
interface Form {
  size: Float32Array;
  /** 0..1: thứ tự điểm về chỗ khi bay sang hình này (gần tâm về trước). */
  delay: Float32Array;
  cam: Cam;
  /** Ghi vị trí (P) và màu (C) của cả N điểm tại thời điểm t. */
  update(t: number, P: Float32Array, C: Float32Array): void;
}

/** Ngẫu nhiên có hạt giống: hình dựng ra giống hệt mỗi lần (ảnh chờ khớp cảnh 3D). */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Builder {
  pos: number[] = [];
  size: number[] = [];
  kind: number[] = [];
  a: number[] = [];
  b: number[] = [];
  get n() {
    return this.size.length;
  }
  add(x: number, y: number, z: number, s: number, k: number, a = 0, b = 0) {
    this.pos.push(x, y, z);
    this.size.push(s);
    this.kind.push(k);
    this.a.push(a);
    this.b.push(b);
  }
}

function finish(bd: Builder, cam: Cam, seed: number, make: (base: Float32Array, kind: Uint8Array, a: Float32Array, b: Float32Array) => Form["update"]): Form {
  if (bd.n !== N) throw new Error(`about3d: ${bd.n} điểm, cần ${N}`);
  const base = Float32Array.from(bd.pos);
  const update = make(base, Uint8Array.from(bd.kind), Float32Array.from(bd.a), Float32Array.from(bd.b));
  // Thứ tự về chỗ: theo khoảng cách tới tâm (vị trí lúc t = 0), trộn thêm chút ngẫu nhiên cho tự nhiên.
  const P = new Float32Array(N * 3);
  update(0, P, new Float32Array(N * 3));
  const r = rng(seed);
  const dist = new Float32Array(N);
  let max = 1e-6;
  for (let i = 0; i < N; i++) {
    dist[i] = Math.hypot(P[i * 3] - cam.target[0], P[i * 3 + 1] - cam.target[1], P[i * 3 + 2] - cam.target[2]);
    max = Math.max(max, dist[i]);
  }
  const delay = new Float32Array(N);
  for (let i = 0; i < N; i++) delay[i] = 0.75 * (dist[i] / max) + 0.25 * r();
  return { size: Float32Array.from(bd.size), delay, cam, update };
}

const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const AMBER = new Color("#f59e0b");
const EMERALD = new Color("#10b981");
const TEAL = new Color("#2dd4bf");
const MINT = new Color("#6ee7b7");
const GOLD = new Color("#f3cf74");
const tmpA = new Color();
const tmpB = new Color();
const write = (C: Float32Array, i: number, c: Color) => {
  C[i * 3] = c.r;
  C[i * 3 + 1] = c.g;
  C[i * 3 + 2] = c.b;
};
const writeRGB = (C: Float32Array, i: number, r: number, g: number, b: number) => {
  C[i * 3] = r;
  C[i * 3 + 1] = g;
  C[i * 3 + 2] = b;
};
/** Điểm trên mặt cầu Fibonacci (rải đều), chỉ số i trong n. */
const fib = (i: number, n: number, R: number): [number, number, number] => {
  const y = 1 - ((i + 0.5) / n) * 2;
  const rr = Math.sqrt(1 - y * y);
  const a = i * GOLDEN;
  return [Math.cos(a) * rr * R, y * R, Math.sin(a) * rr * R];
};

// ---------------------------------------------------------------------------------------------------------------
// 01 · Chip: vỏ ESP32-S3 (hai nhân sáng xen kẽ), 48 chân, đường mạch toả ra kiểu fan-out, xung tín hiệu chạy ra via.
// Nằm trên mặt phẳng XZ (như bo mạch), nhìn chéo từ trên xuống.
// ---------------------------------------------------------------------------------------------------------------
function chipForm(): Form {
  const r = rng(11);
  const bd = new Builder();
  const TOP = 0.24;
  const HALF = 0.92;
  // 4 cạnh: pháp tuyến n (ra ngoài) + tiếp tuyến tg, toạ độ (x, z).
  const SIDES: [number, number, number, number][] = [
    [0, 1, 1, 0],
    [1, 0, 0, -1],
    [0, -1, -1, 0],
    [-1, 0, 0, 1],
  ];
  const at = (s: number, d: number, c: number): [number, number] => {
    const [nx, nz, tx, tz] = SIDES[s];
    return [nx * d + tx * c, nz * d + tz * c];
  };
  // 1: mặt chip (die), a = nhân (0 trái, 1 phải), b = thứ tự chéo (cho vệt lấp lánh).
  const G = 22;
  for (let i = 0; i < G; i++)
    for (let j = 0; j < G; j++) {
      const x = lerp(-0.74, 0.74, i / (G - 1));
      const z = lerp(-0.74, 0.74, j / (G - 1));
      bd.add(x, TOP, z, 0.05, 1, x < 0 ? 0 : 1, (i + j) / (2 * G));
    }
  // 2: viền vỏ chip, trên (a = 1) và đáy (a = 0).
  for (const y of [TOP, 0.02])
    for (let s = 0; s < 4; s++)
      for (let q = 0; q < 40; q++) {
        const [x, z] = at(s, HALF, lerp(-HALF, HALF, q / 40));
        bd.add(x, y, z, 0.05, 2, y > 0.1 ? 1 : 0);
      }
  // 3: chân, 4: đường mạch (a = vị trí 0..1 dọc đường, b = số thứ tự đường), 5: via ở cuối đường.
  const PINS = 12;
  let tr = 0;
  const STEP = 0.032;
  for (let s = 0; s < 4; s++)
    for (let p = 0; p < PINS; p++) {
      const c = lerp(-0.75, 0.75, p / (PINS - 1));
      for (let q = 0; q < 4; q++) {
        const [x, z] = at(s, lerp(HALF + 0.05, HALF + 0.24, q / 3), c);
        bd.add(x, 0.03, z, 0.046, 3);
      }
      // Gập 45° ở cùng một khoảng cách cho mọi chân, đoạn chéo dài dần ra mép: các đường song song, không cắt nhau,
      // và mỗi cạnh nằm trong góc phần tư của nó (không đụng đường của cạnh bên).
      const sg = Math.sign(c);
      const L1 = 0.32;
      const L2 = 0.2 + Math.abs(c) * 1.25;
      const L3 = 0.55 + r() * 1.55;
      const d0 = HALF + 0.24;
      const pts: [number, number][] = [
        [d0, c],
        [d0 + L1, c],
        [d0 + L1 + L2 / Math.SQRT2, c + (sg * L2) / Math.SQRT2],
        [d0 + L1 + L2 / Math.SQRT2 + L3, c + (sg * L2) / Math.SQRT2],
      ];
      const len = L1 + L2 + L3;
      const n = Math.round(len / STEP);
      for (let q = 0; q < n; q++) {
        let u = (q / (n - 1)) * len;
        let seg = 0;
        const L = [L1, L2, L3];
        while (seg < 2 && u > L[seg]) u -= L[seg++];
        const k = u / L[seg];
        const [x, z] = at(s, lerp(pts[seg][0], pts[seg + 1][0], k), lerp(pts[seg][1], pts[seg + 1][1], k));
        bd.add(x, 0.0, z, 0.045, 4, q / (n - 1), tr);
      }
      const [vx, vz] = at(s, pts[3][0] + 0.09, pts[3][1]);
      bd.add(vx, 0, vz, 0.05, 5, 0, tr);
      for (let q = 0; q < 9; q++) bd.add(vx + Math.cos((q / 9) * TAU) * 0.085, 0, vz + Math.sin((q / 9) * TAU) * 0.085, 0.045, 5, 1, tr);
      tr++;
    }
  // 0: nền bo — chấm mờ rải hướng dương (sunflower), bỏ vùng dưới chip.
  const need = N - bd.n;
  const cs = 4.95 / Math.sqrt(need * 1.07);
  for (let i = 0, got = 0; got < need; i++) {
    const rr = cs * Math.sqrt(i + 0.5);
    const x = Math.cos(i * GOLDEN) * rr;
    const z = Math.sin(i * GOLDEN) * rr;
    if (Math.abs(x) < 1.3 && Math.abs(z) < 1.3) continue;
    bd.add(x, -0.02, z, 0.038, 0, r(), 0);
    got++;
  }
  const phase = Array.from({ length: tr }, () => r());
  const speed = Array.from({ length: tr }, () => 0.32 + r() * 0.22);
  return finish(bd, { target: [0, 0, 0.15], fit: 4.6, fitY: 3.4, phi: 0.86, theta: 0.5 }, 12, (base, kind, a, b) => (t, P, C) => {
    P.set(base);
    const coreP = [Math.pow(0.5 + 0.5 * Math.sin(t * 2.6), 3), Math.pow(0.5 + 0.5 * Math.sin(t * 2.6 + Math.PI), 3)];
    for (let i = 0; i < N; i++) {
      switch (kind[i]) {
        case 0: {
          const v = 0.02 + 0.07 * Math.pow(Math.max(0, Math.sin(t * 0.9 + a[i] * 40)), 14);
          writeRGB(C, i, v * 0.55, v * 0.85, v * 1.6);
          break;
        }
        case 1: {
          const core = a[i];
          const shimmer = 0.5 + 0.5 * Math.sin(b[i] * 22 - t * 4.2);
          const v = 0.22 + 1.25 * coreP[core] * (0.55 + 0.45 * shimmer);
          write(C, i, tmpA.copy(core ? PINK : BLUE).multiplyScalar(v));
          break;
        }
        case 2:
          if (a[i]) writeRGB(C, i, 0.75, 0.95, 1.15);
          else write(C, i, tmpA.copy(BLUE).multiplyScalar(0.3));
          break;
        case 3:
          write(C, i, tmpA.copy(GOLD).multiplyScalar(0.5));
          break;
        case 4: {
          const k = b[i];
          const head = ((t * speed[k] + phase[k]) % 1) * 1.4 - 0.2;
          const d = (a[i] - head) / 0.06;
          const pulse = Math.exp(-d * d);
          const tail = a[i] < head ? Math.exp(-(head - a[i]) / 0.18) * 0.35 : 0;
          const hot = pulse + tail;
          const col = k % 3 === 0 ? PINK : BLUE;
          writeRGB(C, i, 0.012 + col.r * hot * 2.6 + pulse * pulse * 0.7, 0.05 + col.g * hot * 2.6 + pulse * pulse * 0.7, 0.08 + col.b * hot * 2.6 + pulse * pulse * 0.7);
          break;
        }
        case 5: {
          const k = b[i];
          const head = ((t * speed[k] + phase[k]) % 1) * 1.4 - 0.2;
          const hit = Math.exp(-(((head - 1.02) / 0.09) ** 2));
          write(C, i, tmpA.copy(k % 3 === 0 ? PINK : BLUE).multiplyScalar(0.22 + 2.6 * hit));
          break;
        }
      }
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------
// 02 · Quỹ đạo: bộ điều khiển ở giữa, 3 quỹ đạo nghiêng, 4 vệ tinh (thiết bị / phần mềm) chạy trên quỹ đạo, tia dữ
// liệu nối vệ tinh với tâm, vòng sóng WiFi nở ra, sao mờ phía xa.
// ---------------------------------------------------------------------------------------------------------------
function orbitForm(): Form {
  const r = rng(21);
  const bd = new Builder();
  const ORBITS = [
    { R: 2.2, e: new Euler(1.25, 0, 0.32), w: 0.55 },
    { R: 3.05, e: new Euler(1.9, 0.55, -0.38), w: -0.42 },
    { R: 3.95, e: new Euler(1.48, -0.8, 0.55), w: 0.3 },
  ];
  const SATS = [
    { o: 0, ph: 0.4, c: BLUE },
    { o: 1, ph: 2.2, c: PINK },
    { o: 2, ph: 1.0, c: PURPLE },
    { o: 2, ph: 1.0 + Math.PI, c: EMERALD },
  ];
  const v = new Vector3();
  const ringPt = (o: number, ang: number, R = ORBITS[o].R) => v.set(Math.cos(ang) * R, 0, Math.sin(ang) * R).applyEuler(ORBITS[o].e);
  // 1: nhân (bộ điều khiển), a = vĩ độ, b = kinh độ.
  const NUC = 760;
  for (let i = 0; i < NUC; i++) {
    const [x, y, z] = fib(i, NUC, 0.85);
    bd.add(x, y, z, 0.05, 1, y / 0.85, Math.atan2(z, x));
  }
  // 2: quỹ đạo, 2 sợi mỗi quỹ đạo. a = góc, b = số thứ tự quỹ đạo.
  ORBITS.forEach((o, oi) => {
    for (const dR of [0, 0.065]) {
      const n = Math.round((TAU * (o.R + dR)) / 0.026);
      for (let q = 0; q < n; q++) {
        const ang = (q / n) * TAU;
        ringPt(oi, ang, o.R + dR);
        bd.add(v.x, v.y, v.z, 0.042, 2, ang, oi);
      }
    }
  });
  // 3: vệ tinh = quả cầu nhỏ; vị trí tương đối lưu ở base, vị trí thật tính theo thời gian. a = số thứ tự vệ tinh.
  const SAT_N = 110;
  SATS.forEach((_, si) => {
    for (let i = 0; i < SAT_N; i++) {
      const [x, y, z] = fib(i, SAT_N, 0.2);
      bd.add(x, y, z, 0.046, 3, si);
    }
  });
  // 4: tia dữ liệu tâm ↔ vệ tinh. a = vị trí 0..1, b = vệ tinh.
  const LINK_N = 80;
  SATS.forEach((_, si) => {
    for (let i = 0; i < LINK_N; i++) bd.add(0, 0, 0, 0.034, 4, i / (LINK_N - 1), si);
  });
  // 5: 3 vòng sóng WiFi trên mặt phẳng xích đạo, nở dần ra ngoài. a = góc, b = vòng.
  const WAVE_N = 340;
  for (let w = 0; w < 3; w++) for (let i = 0; i < WAVE_N; i++) bd.add(0, 0, 0, 0.034, 5, (i / WAVE_N) * TAU, w);
  // 0: sao mờ trong vỏ cầu dày phía xa.
  const need = N - bd.n;
  for (let i = 0; i < need; i++) {
    const [x, y, z] = fib(i, need, 1);
    const R = 5.2 + r() * 2.6;
    bd.add(x * R, y * R * 0.8, z * R, 0.034, 0, r(), 0);
  }
  const satPos = SATS.map(() => new Vector3());
  return finish(bd, { target: [0, 0, 0], fit: 4.35, phi: 1.28, theta: -0.35 }, 22, (base, kind, a, b) => (t, P, C) => {
    SATS.forEach((s, si) => satPos[si].copy(ringPt(s.o, s.ph + ORBITS[s.o].w * t)));
    const sinR = Math.sin(t * 0.3);
    const cosR = Math.cos(t * 0.3);
    const sinS = Math.sin(t * 0.02);
    const cosS = Math.cos(t * 0.02);
    for (let i = 0; i < N; i++) {
      const i3 = i * 3;
      const bx = base[i3];
      const by = base[i3 + 1];
      const bz = base[i3 + 2];
      switch (kind[i]) {
        case 0: {
          P[i3] = bx * cosS - bz * sinS;
          P[i3 + 1] = by;
          P[i3 + 2] = bx * sinS + bz * cosS;
          const tw = 0.035 + 0.12 * Math.pow(Math.max(0, Math.sin(t * 0.7 + a[i] * 50)), 16);
          writeRGB(C, i, tw * 1.1, tw * 0.7, tw * 1.6);
          break;
        }
        case 1: {
          P[i3] = bx * cosR - bz * sinR;
          P[i3 + 1] = by;
          P[i3 + 2] = bx * sinR + bz * cosR;
          palette(a[i] * 0.35 + b[i] * 0.08 + t * 0.12, tmpA).multiplyScalar(0.9 + 0.55 * Math.sin(t * 2.2 + a[i] * 3));
          write(C, i, tmpA);
          break;
        }
        case 2: {
          P[i3] = bx;
          P[i3 + 1] = by;
          P[i3 + 2] = bz;
          const o = b[i];
          let tail = 0;
          for (let si = 0; si < SATS.length; si++) {
            const s = SATS[si];
            if (s.o !== o) continue;
            const w = ORBITS[o].w;
            const head = s.ph + w * t;
            const d = (((Math.sign(w) * (head - a[i])) % TAU) + TAU) % TAU;
            tail = Math.max(tail, Math.exp(-d * 1.7));
          }
          palette(a[i] / TAU + o * 0.31, tmpA).multiplyScalar(0.09 + tail * 2.4);
          if (tail > 0.7) tmpA.lerp(WHITE, (tail - 0.7) * 1.2);
          write(C, i, tmpA);
          break;
        }
        case 3: {
          const s = satPos[a[i]];
          P[i3] = s.x + bx;
          P[i3 + 1] = s.y + by;
          P[i3 + 2] = s.z + bz;
          write(C, i, tmpA.copy(SATS[a[i]].c).multiplyScalar(2.1));
          break;
        }
        case 4: {
          const s = satPos[b[i]];
          const u = a[i];
          // Bắt đầu từ mặt quả cầu tâm (bán kính 0,9), không xuyên qua tâm.
          const len = s.length() || 1;
          const k0 = 0.9 / len;
          const k = lerp(k0, 1 - 0.22 / len, u);
          P[i3] = s.x * k;
          P[i3 + 1] = s.y * k;
          P[i3 + 2] = s.z * k;
          const head = (t * 0.75 + b[i] * 0.27) % 1;
          const back = (t * 0.6 + b[i] * 0.41 + 0.5) % 1;
          const p1 = Math.exp(-(((u - head) / 0.07) ** 2));
          const p2 = Math.exp(-(((u - (1 - back)) / 0.07) ** 2));
          tmpA.copy(SATS[b[i]].c).multiplyScalar(0.07 + 2.2 * p1);
          tmpA.add(tmpB.copy(WHITE).multiplyScalar(1.4 * p2));
          write(C, i, tmpA);
          break;
        }
        case 5: {
          const f = (t * 0.26 + b[i] / 3) % 1;
          const R = 1.0 + f * 3.9;
          P[i3] = Math.cos(a[i]) * R;
          P[i3 + 1] = -0.05;
          P[i3 + 2] = Math.sin(a[i]) * R;
          const k = 0.45 * Math.pow(1 - f, 1.6) * smooth(f / 0.12);
          write(C, i, tmpA.copy(BLUE).multiplyScalar(k));
          break;
        }
      }
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------
// 03 · Ma trận LED 128 × 64 cong (như màn LED sân khấu), đổi lần lượt 3 hiệu ứng: phổ nhạc, plasma, gợn sóng.
// ---------------------------------------------------------------------------------------------------------------
const WARM = [AMBER, PINK, PURPLE, BLUE, PURPLE, PINK, AMBER];
function warm(x: number, out: Color) {
  x = ((x % 1) + 1) % 1;
  const f = x * (WARM.length - 1);
  const i = Math.floor(f);
  return out.copy(WARM[i]).lerp(WARM[i + 1], f - i);
}
function matrixForm(): Form {
  const bd = new Builder();
  const COLS = 128;
  const ROWS = 64;
  const W = 8.6;
  const H = 4.3;
  const RC = 7.5;
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const x0 = (i / (COLS - 1) - 0.5) * W;
      const ang = x0 / RC;
      bd.add(RC * Math.sin(ang), (j / (ROWS - 1) - 0.5) * H, RC * (1 - Math.cos(ang)) - 0.55, 0.056, 0, i, j);
    }
  const lvl = new Float32Array(32);
  const FX = 3;
  const HOLD = 6;
  return finish(bd, { target: [0, 0, 0], fit: 4.5, fitY: 2.5, phi: 1.5, theta: 0 }, 32, (base, _kind, a, b) => {
    const fx = (e: number, i: number, x: number, y: number, t: number, out: Color) => {
      const col = a[i];
      const row = b[i];
      if (e === 0) {
        const bar = col >> 2;
        const level = lvl[bar] * ROWS;
        const v = row / ROWS;
        if ((col & 3) === 3) return out.setRGB(0.006, 0.006, 0.012);
        if (row < level) {
          warm(v * 0.42, out).multiplyScalar(1.15 + 0.9 * v);
          if (row > level - 2) out.lerp(WHITE, 0.55).multiplyScalar(1.5);
          return out;
        }
        if (Math.abs(row - (level + 3)) < 0.9) return out.copy(WHITE).multiplyScalar(0.8);
        return out.setRGB(0.012, 0.01, 0.025);
      }
      if (e === 1) {
        const v = Math.sin(x * 1.5 + t * 1.1) + Math.sin(y * 2.0 - t * 1.3) + Math.sin(x * 0.8 + y * 1.2 + t * 0.7) + Math.sin(Math.sqrt(x * x + y * y * 1.69) * 2.3 - t * 2.1);
        return warm(v * 0.11 + t * 0.05, out).multiplyScalar(0.35 + 0.95 * Math.pow(0.5 + 0.5 * Math.sin(v * 1.6), 2));
      }
      const d = Math.sqrt(x * x + y * y * 1.5625);
      const ring = Math.pow(Math.max(0, Math.sin(d * 2.6 - t * 3.4)), 8);
      return palette(d * 0.07 - t * 0.08, out).multiplyScalar(0.04 + 2.2 * ring + 0.8 * Math.exp(-d * 2.2));
    };
    return (t, P, C) => {
      // Mức từng cột phổ: âm trầm (trái) cao và theo nhịp, âm cao (phải) thấp và nhanh.
      const beat = Math.pow(Math.max(0, Math.sin((t * TAU) / 0.62)), 6);
      for (let k = 0; k < 32; k++) {
        const q = k / 31;
        const env = 0.95 - 0.45 * q;
        lvl[k] = clamp(env * (0.2 + 0.5 * Math.abs(Math.sin(t * 2.3 + k * 0.61) * Math.sin(t * 1.1 + k * 0.23)) + 0.4 * beat * (1 - q)) + 0.06 * Math.sin(t * 7 + k * 1.7), 0.04, 0.97);
      }
      const seg = t / HOLD;
      const e0 = Math.floor(seg) % FX;
      const e1 = (e0 + 1) % FX;
      const m = smooth((seg - Math.floor(seg) - 0.84) / 0.16);
      for (let i = 0; i < N; i++) {
        const i3 = i * 3;
        const x = base[i3];
        const y = base[i3 + 1];
        fx(e0, i, x, y, t, tmpA);
        if (m > 0) tmpA.lerp(fx(e1, i, x, y, t, tmpB), m);
        write(C, i, tmpA);
        // LED sáng nhô ra một chút: màn phẳng thành mặt nổi khi máy quay lệch góc.
        const lum = Math.min(2.5, Math.max(tmpA.r, tmpA.g, tmpA.b));
        P[i3] = x;
        P[i3 + 1] = y;
        P[i3 + 2] = base[i3 + 2] + lum * 0.07;
      }
    };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// 04 · Khiên: viền khiên, lưới tổ ong trên mặt cong, dấu tích ở giữa, vệt quét kiểm tra chạy từ trên xuống, vòng
// bảo vệ chạy liên tục quanh khiên, đĩa điểm mờ phía sau.
// ---------------------------------------------------------------------------------------------------------------
function shieldForm(): Form {
  const r = rng(41);
  const bd = new Builder();
  const TOPY = (x: number) => 2.1 + 0.3 * (1 - (x / 2) ** 2);
  const halfW = (y: number) => (y >= 0.35 ? 2 : 2 * (1 - Math.pow(clamp((0.35 - y) / 3.1), 1.75)));
  const BOT = 0.35 - 3.1;
  const inside = (x: number, y: number) => y >= BOT && y <= TOPY(x) && Math.abs(x) <= halfW(y);
  const bulge = (x: number, y: number) => 0.62 * (1 - (x / 2.2) ** 2) - 0.1 * (y / 2.8) ** 2;
  // Viền: nối các điểm theo chiều kim đồng hồ rồi rải đều theo độ dài.
  const outline: [number, number][] = [];
  for (let q = 0; q <= 40; q++) {
    const x = lerp(-2, 2, q / 40);
    outline.push([x, TOPY(x)]);
  }
  for (let q = 1; q <= 60; q++) {
    const y = lerp(TOPY(2), BOT, q / 60);
    outline.push([halfW(y), y]);
  }
  for (let q = 59; q >= 1; q--) {
    const y = lerp(TOPY(2), BOT, q / 60);
    outline.push([-halfW(y), y]);
  }
  outline.push(outline[0]);
  const cum = [0];
  for (let q = 1; q < outline.length; q++) cum.push(cum[q - 1] + Math.hypot(outline[q][0] - outline[q - 1][0], outline[q][1] - outline[q - 1][1]));
  const total = cum[cum.length - 1];
  const along = (s: number): [number, number] => {
    let q = 1;
    while (q < cum.length - 1 && cum[q] < s) q++;
    const k = (s - cum[q - 1]) / (cum[q] - cum[q - 1] || 1);
    return [lerp(outline[q - 1][0], outline[q][0], k), lerp(outline[q - 1][1], outline[q][1], k)];
  };
  // 2: viền 2 sợi (sợi trong thu nhỏ quanh tâm khiên). a = vị trí 0..1 dọc viền.
  for (const sc of [1, 0.955]) {
    const n = Math.round((total * sc) / 0.022);
    for (let q = 0; q < n; q++) {
      const [x0, y0] = along((q / n) * total);
      const x = x0 * sc;
      const y = (y0 + 0.1) * sc - 0.1;
      bd.add(x, y, bulge(x, y) + 0.02, 0.05, 2, q / n);
    }
  }
  // 1: lưới tổ ong (lục giác đỉnh nằm ngang), mỗi cạnh chỉ rải một lần. a = y (cho vệt quét), b = pha nhấp nháy.
  const HX = 0.19;
  const seen = new Set<string>();
  for (let q = -14; q <= 14; q++)
    for (let rr = -20; rr <= 20; rr++) {
      const cx = HX * 1.5 * q;
      const cy = HX * Math.sqrt(3) * (rr + q / 2) - 0.1;
      const vs: [number, number][] = [];
      for (let k = 0; k < 6; k++) vs.push([cx + HX * Math.cos((k * Math.PI) / 3), cy + HX * Math.sin((k * Math.PI) / 3)]);
      if (!vs.every(([x, y]) => inside(x / 0.93, (y + 0.1) / 0.93 - 0.1))) continue;
      const ph = r();
      for (let k = 0; k < 6; k++) {
        const [x1, y1] = vs[k];
        const [x2, y2] = vs[(k + 1) % 6];
        const key = `${Math.round((x1 + x2) * 500)},${Math.round((y1 + y2) * 500)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        for (let s = 0; s < 4; s++) {
          const f = (s + 0.5) / 4;
          const x = lerp(x1, x2, f);
          const y = lerp(y1, y2, f);
          bd.add(x, y, bulge(x, y), 0.042, 1, y, ph);
        }
      }
    }
  // 3: dấu tích, 3 sợi, nổi trước mặt khiên. a = vị trí 0..1 dọc nét.
  const CK: [number, number][] = [
    [-0.85, 0.05],
    [-0.2, -0.62],
    [1.0, 0.82],
  ];
  const l1 = Math.hypot(CK[1][0] - CK[0][0], CK[1][1] - CK[0][1]);
  const l2 = Math.hypot(CK[2][0] - CK[1][0], CK[2][1] - CK[1][1]);
  for (const off of [-0.05, 0, 0.05]) {
    const n = Math.round((l1 + l2) / 0.02);
    for (let q = 0; q < n; q++) {
      const s = (q / (n - 1)) * (l1 + l2);
      const seg = s < l1 ? 0 : 1;
      const k = seg ? (s - l1) / l2 : s / l1;
      const [ax, ay] = CK[seg];
      const [bx, by] = CK[seg + 1];
      const len = seg ? l2 : l1;
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      const x = lerp(ax, bx, k) + nx * off;
      const y = lerp(ay, by, k) + ny * off;
      bd.add(x, y, bulge(x, y) + 0.28, 0.055, 3, s / (l1 + l2));
    }
  }
  // 4: vòng bảo vệ nghiêng quanh khiên, 2 sợi. a = góc.
  const RING = new Euler(1.22, 0, -0.28);
  const v = new Vector3();
  for (const R of [3.05, 3.12]) {
    const n = Math.round((TAU * R) / 0.026);
    for (let q = 0; q < n; q++) {
      const ang = (q / n) * TAU;
      v.set(Math.cos(ang) * R, 0, Math.sin(ang) * R).applyEuler(RING);
      bd.add(v.x, v.y - 0.1, v.z, 0.042, 4, ang);
    }
  }
  // 0: đĩa điểm mờ phía sau khiên (nền "radar"), rải hướng dương, mờ dần ra mép. a = y, b = bán kính 0..1.
  const need = N - bd.n;
  for (let i = 0; i < need; i++) {
    const rr = 3.8 * Math.sqrt((i + 0.5) / need);
    const x = Math.cos(i * GOLDEN) * rr;
    const y = Math.sin(i * GOLDEN) * rr - 0.1;
    bd.add(x, y, -0.95, 0.034, 0, y, rr / 3.8);
  }
  const SCAN = 3.2;
  return finish(bd, { target: [0, -0.15, 0], fit: 3.95, phi: 1.42, theta: 0.28 }, 42, (base, kind, a, b) => (t, P, C) => {
    const ys = 2.75 - ((t / SCAN) % 1) * 5.9;
    const ringHead = t * 0.9;
    const rimHead = (t * 0.16) % 1;
    for (let i = 0; i < N; i++) {
      const i3 = i * 3;
      const bx = base[i3];
      const by = base[i3 + 1];
      const bz = base[i3 + 2];
      P[i3] = bx;
      P[i3 + 1] = by;
      P[i3 + 2] = bz;
      switch (kind[i]) {
        case 0: {
          const s = Math.exp(-(((by - ys) / 0.3) ** 2));
          const edge = 1 - b[i] * b[i];
          write(C, i, tmpA.copy(EMERALD).multiplyScalar((0.04 + 0.45 * s) * edge));
          break;
        }
        case 1: {
          const d = a[i] - ys;
          const s = Math.exp(-((d / 0.22) ** 2));
          // Ô đã được quét (nằm trên vệt quét) còn sáng dư một lúc.
          const after = d > 0 ? 0.3 * Math.exp(-d / 1.1) : 0;
          const flick = 0.04 * Math.max(0, Math.sin(t * 1.7 + b[i] * 40));
          tmpA.copy(EMERALD).multiplyScalar(0.1 + flick + after);
          tmpA.add(tmpB.copy(MINT).multiplyScalar(2.1 * s));
          if (s > 0.6) tmpA.lerp(WHITE, (s - 0.6) * 0.9);
          write(C, i, tmpA);
          break;
        }
        case 2: {
          let du = Math.abs(a[i] - rimHead);
          du = Math.min(du, 1 - du, Math.abs(Math.abs(a[i] - rimHead) - 0.5));
          const h = Math.exp(-((du / 0.035) ** 2));
          tmpA.copy(TEAL).multiplyScalar(1.05 + 1.8 * h);
          if (h > 0.5) tmpA.lerp(WHITE, (h - 0.5) * 0.8);
          write(C, i, tmpA);
          break;
        }
        case 3:
          write(C, i, tmpA.copy(MINT).lerp(WHITE, 0.25).multiplyScalar(2.1 + 0.4 * Math.sin(t * 3 - a[i] * 4)));
          break;
        case 4: {
          const d = (((ringHead - a[i]) % TAU) + TAU) % TAU;
          const tail = Math.exp(-d * 1.5);
          tmpA.copy(EMERALD).multiplyScalar(0.12 + 2.3 * tail);
          if (tail > 0.75) tmpA.lerp(WHITE, (tail - 0.75) * 1.5);
          write(C, i, tmpA);
          break;
        }
      }
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------
// 00 · Mở đầu: thiên hà xoắn 4 nhánh dựng từ đủ 8.192 điểm (lõi sáng ấm, nhánh hồng / xanh / tím, bụi sao mờ), quay
// chậm, xung sáng chạy dọc nhánh từ lõi ra. Cuộn tới hình 1 thì các điểm này gom lại thành chip.
// ---------------------------------------------------------------------------------------------------------------
function galaxyForm(): Form {
  const r = rng(51);
  const bd = new Builder();
  // Xấp xỉ phân bố chuẩn (tổng 4 số ngẫu nhiên đều), độ lệch chuẩn ~1.
  const gauss = () => (r() + r() + r() + r() - 2) / 0.577;
  const R0 = 0.32;
  const R = 4.4;
  // 1: lõi. a = bán kính, b = góc.
  const CORE = 1500;
  for (let i = 0; i < CORE; i++) {
    const rr = Math.min(1.4, Math.abs(gauss()) * 0.36);
    const ang = r() * TAU;
    bd.add(Math.cos(ang) * rr, gauss() * 0.15 * Math.exp(-rr * 1.5), Math.sin(ang) * rr, 0.05, 1, rr, ang);
  }
  // 2..5: 4 nhánh xoắn logarit (kind = 2 + nhánh), dày ở trong, loe dần ra ngoài.
  const ARM = 5600;
  for (let i = 0; i < ARM; i++) {
    const arm = i % 4;
    const u = Math.pow(r(), 0.85);
    const rr = R0 + u * (R - R0) + gauss() * 0.08;
    const ang = arm * (TAU / 4) + Math.log(Math.max(R0, rr) / R0) * 1.5 + gauss() * (0.1 + 0.12 * u);
    bd.add(Math.cos(ang) * rr, gauss() * (0.09 - 0.05 * u), Math.sin(ang) * rr, 0.046 - 0.01 * u, 2 + arm, rr, ang);
  }
  // 0: bụi sao giữa các nhánh. a = bán kính, b = góc.
  const need = N - bd.n;
  for (let i = 0; i < need; i++) {
    const rr = 0.6 + Math.pow(r(), 0.7) * R * 1.12;
    const ang = r() * TAU;
    bd.add(Math.cos(ang) * rr, gauss() * 0.16, Math.sin(ang) * rr, 0.034, 0, rr, ang);
  }
  const ARM_C = [PINK, BLUE, PURPLE, TEAL];
  return finish(bd, { target: [0, 0, 0], fit: 4.6, fitY: 2.7, phi: 1.1, theta: 0.35 }, 52, (base, kind, a, b) => (t, P, C) => {
    // Xung sáng chạy từ lõi ra mép, 2 xung lệch nhau nửa chu kỳ.
    const h1 = ((t * 0.55) % 3) * 2.2 - 0.6;
    const h2 = (((t * 0.55 + 1.5) % 3) * 2.2) - 0.6;
    for (let i = 0; i < N; i++) {
      const i3 = i * 3;
      const k = kind[i];
      const rr = a[i];
      const ang = b[i] + t * (k === 1 ? 0.32 : 0.09);
      P[i3] = Math.cos(ang) * rr;
      P[i3 + 1] = base[i3 + 1];
      P[i3 + 2] = Math.sin(ang) * rr;
      const tw = 0.85 + 0.15 * Math.sin(t * 1.9 + i * 12.9898);
      if (k === 1) {
        const v = (0.32 + 1.1 * Math.exp(-rr * 2.4)) * tw;
        write(C, i, tmpA.copy(WHITE).lerp(GOLD, clamp(rr * 1.6)).multiplyScalar(v));
      } else if (k === 0) {
        const v = 0.05 + 0.07 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.8 + i * 7.31), 6);
        writeRGB(C, i, v * 0.6, v * 0.8, v * 1.4);
      } else {
        const d1 = (rr - h1) / 0.35;
        const d2 = (rr - h2) / 0.35;
        const pulse = Math.exp(-d1 * d1) + Math.exp(-d2 * d2);
        const v = (0.22 + 0.75 * Math.exp(-(rr - R0) / 1.7)) * tw + 0.9 * pulse;
        tmpA.copy(ARM_C[k - 2]).lerp(WHITE, clamp(0.55 - rr * 0.3) + 0.3 * pulse);
        write(C, i, tmpA.multiplyScalar(v));
      }
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------

export function createAboutEngine(opts: AboutEngineOptions): AboutEngine {
  const { host, section, overlays } = opts;
  let quality = opts.quality;

  const renderer = makeRenderer(quality);
  const canvas = renderer.domElement;
  canvas.style.opacity = "0";
  canvas.style.transition = "opacity .8s ease";
  canvas.style.pointerEvents = "none";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const scene = new Scene();
  scene.fog = new FogExp2(0x020204, 0.035);
  const camera = new PerspectiveCamera(34, 1, 0.1, 200);
  let composer: EffectComposer | null = quality === "high" ? makeBloom(renderer, scene, camera, 0.95, 0.5, 1.0) : null;

  const dot = dotTexture();
  const sky = dust(quality === "high" ? 420 : 220, [-26, 26, -12, 12, -30, -6], 0x7fb8ff, 0.07, dot);
  scene.add(sky);
  const grid = new GridHelper(90, 90, 0x1c2636, 0x16202e);
  grid.position.y = -4.4;
  (grid.material as Material).transparent = true;
  (grid.material as Material).opacity = 0.22;
  scene.add(grid);

  // Hình 0 = thiên hà mở đầu, 1..4 = hình của 4 thẻ.
  let forms: Form[];
  try {
    forms = [galaxyForm(), chipForm(), orbitForm(), matrixForm(), shieldForm()];
  } catch (error) {
    // Lỗi dựng hình: trả về một engine rỗng, component tự quay về bản tĩnh.
    queueMicrotask(() => opts.onError(error));
    canvas.remove();
    renderer.dispose();
    dot.dispose();
    return { preview() {}, snapshot: () => "", dispose() {} };
  }
  const LAST = forms.length - 1;

  const geo = new BufferGeometry();
  const posAttr = new BufferAttribute(new Float32Array(N * 3), 3).setUsage(DynamicDrawUsage);
  const colAttr = new BufferAttribute(new Float32Array(N * 3), 3).setUsage(DynamicDrawUsage);
  const sizeAttr = new BufferAttribute(new Float32Array(N), 1).setUsage(DynamicDrawUsage);
  geo.setAttribute("position", posAttr);
  geo.setAttribute("aColor", colAttr);
  geo.setAttribute("size", sizeAttr);
  const mat = ledPointsMaterial();
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  // ---- Bay giữa hai hình theo vị trí cuộn ----
  const P = posAttr.array as Float32Array;
  const C = colAttr.array as Float32Array;
  const S = sizeAttr.array as Float32Array;
  const PA = new Float32Array(N * 3);
  const CA = new Float32Array(N * 3);
  const PB = new Float32Array(N * 3);
  const CB = new Float32Array(N * 3);
  const dirs = new Float32Array(N * 3);
  {
    const r = rng(7);
    for (let i = 0; i < N; i++) {
      const [x, y, z] = fib(Math.floor(r() * N), N, 1);
      dirs[i * 3] = x;
      dirs[i * 3 + 1] = y;
      dirs[i * 3 + 2] = z;
    }
  }
  /** Phần đoạn bay dành cho độ trễ: điểm gần tâm hình mới về chỗ trước, điểm xa về sau. */
  const SPREAD = 0.45;
  let sizeK = 1;

  // ---- Vị trí cuộn, chữ trên khung, phần màn hình trống (stage.ts) ----
  const stage = createStage({
    host,
    section,
    overlays,
    stops: ABOUT_STOPS,
    hold: ABOUT_HOLD,
    introEnd: ABOUT_INTRO,
    onStep: (s) => opts.onStep(s),
  });

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (opts.interactive) window.addEventListener("pointermove", onPointer, { passive: true });

  let W = 0;
  let H = 0;
  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    renderer.setSize(W, H, false);
    composer?.setSize(W, H);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    // Màn nhỏ (điện thoại) thì điểm to hơn một chút cho khỏi lấm tấm; không bloom thì quầng rộng hơn.
    setLedScale(mat, renderer, camera, H, composer ? 0.18 : 0.3);
    sizeK = clamp(520 / Math.min(W, H), 1, 1.45) * (composer ? 1 : 1.1);
    stage.resize(W, H);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  let visible = true;
  const io = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
  });
  io.observe(host);

  const sph = new Spherical();
  const camTarget = new Vector3();
  const free: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
  let clock = 0;
  let last = performance.now();
  let shown = false;
  let probeFrames = 0;
  let probeTime = 0;

  function frame() {
    const t = clock;
    // Vị trí trên chuỗi hình: 0 thiên hà → 1 chip (mốc 1) → ... → 4 khiên (mốc 4).
    const s = clamp(1 - stage.intro + stage.f, 0, LAST);
    const i0 = Math.min(LAST, Math.floor(s));
    const i1 = Math.min(LAST, i0 + 1);
    const u = i0 === i1 ? 0 : s - i0;
    const A = forms[i0];
    const B = forms[i1];
    if (u < 1e-3 || u > 1 - 1e-3) {
      const F = u < 0.5 ? A : B;
      F.update(t, P, C);
      for (let i = 0; i < N; i++) S[i] = F.size[i] * sizeK;
    } else {
      A.update(t, PA, CA);
      B.update(t, PB, CB);
      const d = B.delay;
      for (let i = 0; i < N; i++) {
        const k = smooth((u - d[i] * SPREAD) / (1 - SPREAD));
        const sw = Math.sin(Math.PI * k);
        const i3 = i * 3;
        let x = lerp(PA[i3], PB[i3], k) + dirs[i3] * 1.5 * sw;
        const y = lerp(PA[i3 + 1], PB[i3 + 1], k) + dirs[i3 + 1] * 1.5 * sw;
        let z = lerp(PA[i3 + 2], PB[i3 + 2], k) + dirs[i3 + 2] * 1.5 * sw;
        // Xoáy quanh trục đứng giữa đường bay.
        const ang = 0.9 * sw;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const xr = x * ca - z * sa;
        z = x * sa + z * ca;
        x = xr;
        P[i3] = x;
        P[i3 + 1] = y;
        P[i3 + 2] = z;
        const glow = 1 + 0.7 * sw;
        C[i3] = lerp(CA[i3], CB[i3], k) * glow;
        C[i3 + 1] = lerp(CA[i3 + 1], CB[i3 + 1], k) * glow;
        C[i3 + 2] = lerp(CA[i3 + 2], CB[i3 + 2], k) * glow;
        S[i] = lerp(A.size[i], B.size[i], k) * sizeK * (1 + 0.35 * sw);
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;

    // Máy quay: trộn góc nhìn của hai hình kề nhau, lùi ra một chút giữa đường bay.
    const ca = A.cam;
    const cb = B.cam;
    camTarget.set(lerp(ca.target[0], cb.target[0], u), lerp(ca.target[1], cb.target[1], u), lerp(ca.target[2], cb.target[2], u));
    const fit = lerp(ca.fit, cb.fit, u);
    const fitY = lerp(ca.fitY ?? ca.fit, cb.fitY ?? cb.fit, u);
    if (opts.interactive) {
      mouse.sx += (mouse.x - mouse.sx) * 0.05;
      mouse.sy += (mouse.y - mouse.sy) * 0.05;
    }
    // Lùi đủ xa để nửa bề ngang (fit) / nửa chiều cao (fitY) của hình vừa phần màn hình trống.
    stage.free(free);
    const fw = Math.max(40, free.x1 - free.x0);
    const fh = Math.max(40, free.y1 - free.y0);
    const tanV = Math.tan(((camera.fov / 2) * Math.PI) / 180);
    const dist = (Math.max((fit * 1.12 * H) / (tanV * fw), (fitY * 1.15 * H) / (tanV * fh)) + fit * 0.35) * (1 + 0.14 * Math.sin(Math.PI * u));
    sph.set(
      dist,
      lerp(ca.phi, cb.phi, u) + 0.05 * Math.sin(t * 0.17) + mouse.sy * 0.08,
      lerp(ca.theta, cb.theta, u) + 0.2 * Math.sin(t * 0.21) + mouse.sx * 0.22,
    );
    camera.position.setFromSpherical(sph).add(camTarget);
    camera.lookAt(camTarget);
    // Dời khung chiếu để tâm hình rơi vào giữa phần trống.
    camera.setViewOffset(W, H, W / 2 - (free.x0 + free.x1) / 2, H / 2 - (free.y0 + free.y1) / 2, W, H);
    sky.rotation.y = t * 0.01;

    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  let raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (!visible || document.hidden || !W) return;
    clock += dt;
    try {
      stage.update(dt);
      frame();
    } catch (error) {
      cancelAnimationFrame(raf);
      opts.onError(error);
      return;
    }
    if (!shown) {
      shown = true;
      canvas.style.opacity = "1";
      opts.onReady();
    }
    if (composer && probeFrames < 120) {
      probeFrames++;
      probeTime += dt;
      if (probeFrames === 120 && probeTime / 120 > 1 / 40) {
        composer.dispose();
        composer = null;
        quality = "low";
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
        W = 0;
        resize();
      }
    }
  };
  raf = requestAnimationFrame(tick);

  return {
    preview(p, c = false) {
      stage.preview(p, c);
    },
    snapshot(type = "image/webp", q = 0.9) {
      stage.update(0);
      frame();
      return canvas.toDataURL(type, q);
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      stage.dispose();
      window.removeEventListener("pointermove", onPointer);
      composer?.dispose();
      geo.dispose();
      mat.dispose();
      sky.geometry.dispose();
      (sky.material as Material).dispose();
      grid.geometry.dispose();
      (grid.material as Material).dispose();
      dot.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
