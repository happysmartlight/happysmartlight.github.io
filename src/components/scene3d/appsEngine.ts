// Cảnh 3D phần "Ứng dụng thực tế" trang chủ (khung dính full màn hình, chạy theo cuộn; khung chung ở pointMorph.ts):
// cùng 8.192 điểm sáng dựng lại 6 không gian ứng dụng theo thứ tự APPS_ORDER: 2 gậy POI quay vẽ hình bằng vệt sáng,
// 3 vũ công mặc trang phục LED nhảy theo nhịp, sân khấu (màn LED, khung truss, 6 đèn moving head quét xuống, khán
// giả), phòng gaming (màn hình, dải LED viền phòng + bàn, đèn lục giác, bàn phím, thùng máy), bảng ma trận LED chữ
// chạy, ô tô khung dây có LED gầm + vệt đường chạy. Cuộn giữa hai ứng dụng thì các điểm bay sang hình mới.
// Chỉ nạp qua import() động trong InteractiveAppShowcase.tsx.
import { Color } from "three";
import { BLUE, PINK, PURPLE, WHITE, clamp, lerp, palette } from "./common";
import { APPS_HOLD, APPS_INTRO, APPS_STOPS } from "./appsSteps";
import {
  AMBER,
  Builder,
  GOLD,
  MORPH_N,
  TAU,
  TEAL,
  createMorphEngine,
  finish,
  gauss,
  rng,
  write,
  writeRGB,
  type Form,
  type MorphEngine,
  type MorphEngineOptions,
  type V3,
} from "./pointMorph";

const N = MORPH_N;

export type AppsEngineOptions = MorphEngineOptions;
export type AppsEngine = MorphEngine;

const RED = new Color("#ff3045");
const ORANGE = new Color("#fb923c");
const FUCHSIA = new Color("#e879f9");
const CYAN = new Color("#22d3ee");
const STEEL = new Color("#7d8da6");
const tmpA = new Color();
const tmpB = new Color();

/** Nhịp 120 BPM: đỉnh ngắn mỗi 0,5 s. */
const beat = (t: number, sharp = 8) => Math.pow(0.5 + 0.5 * Math.cos(TAU * 2 * t), sharp);
const fract = (x: number) => x - Math.floor(x);

/** Rải n điểm đều trên đoạn a → b. a = vị trí 0..1 dọc đoạn (+ a0), b = bVal. */
function line(bd: Builder, p: V3, q: V3, n: number, size: number, kind: number, bVal = 0, a0 = 0, a1 = 1) {
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : i / (n - 1);
    bd.add(lerp(p[0], q[0], u), lerp(p[1], q[1], u), lerp(p[2], q[2], u), size, kind, lerp(a0, a1, u), bVal);
  }
}

/** Lấp cho đủ N điểm bằng bụi sáng mờ trong hộp. a = pha nhấp nháy, b = 0..1 (chọn màu). */
function fillDust(bd: Builder, r: () => number, box: readonly [number, number, number, number, number, number], kind = 0, size = 0.034) {
  const need = N - bd.n;
  for (let i = 0; i < need; i++) bd.add(lerp(box[0], box[1], r()), lerp(box[2], box[3], r()), lerp(box[4], box[5], r()), size, kind, r(), r());
}
const dustRGB = (C: Float32Array, i: number, t: number, ph: number) => {
  const v = 0.04 + 0.07 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.8 + ph * 40), 6);
  writeRGB(C, i, v * 0.6, v * 0.8, v * 1.4);
};

// ---------------------------------------------------------------------------------------------------------------
// 01 · POI: 2 gậy quay quanh tay cầm, hai nửa gậy cùng vẽ: vệt lưu ảnh (POV) ghép thành hình cánh hoa xoắn, chỗ gậy
// vừa đi qua sáng hơn. Bóng sáng phản chiếu dưới sàn.
// ---------------------------------------------------------------------------------------------------------------
function poiForm(): Form {
  const r = rng(61);
  const bd = new Builder();
  const R = 1.75;
  const DISCS = [
    { x: -2.15, dir: 1, petals: 3, hue: 0.3, w: 4.2 },
    { x: 2.15, dir: -1, petals: 4, hue: 0.62, w: 3.7 },
  ];
  // 1, 2: điểm vẽ của từng đĩa (đứng yên, chỉ đổi màu). a = bán kính 0..1, b = góc.
  const RINGS = 24;
  const SEG = 100;
  DISCS.forEach((d, di) => {
    for (let j = 0; j < RINGS; j++) {
      const rr = (j + 1) / RINGS;
      for (let k = 0; k < SEG; k++) {
        const ang = (k / SEG) * TAU + (j % 2) * (Math.PI / SEG);
        bd.add(d.x + Math.cos(ang) * rr * R, Math.sin(ang) * rr * R, 0, 0.05, 1 + di, rr, ang);
      }
    }
  });
  // 3: thân gậy (đường kính đĩa). a = -1..1 dọc gậy, b = đĩa.
  DISCS.forEach((_, di) => line(bd, [0, 0, 0], [0, 0, 0], 90, 0.05, 3, di, -1, 1));
  // 4: bóng sáng dưới sàn. a = khoảng cách tới tâm 0..1, b = đĩa.
  DISCS.forEach((d, di) => {
    for (let q = 0; q < 520; q++) {
      const ang = r() * TAU;
      const rr = Math.sqrt(r());
      bd.add(d.x + Math.cos(ang) * rr * 1.7, -2.3, Math.sin(ang) * rr * 0.75, 0.04, 4, rr, di);
    }
  });
  fillDust(bd, r, [-8, 8, -3, 4.5, -7, -1.5]);
  const col = [new Color(), new Color()];
  return finish(bd, { target: [0, -0.1, 0], fit: 4.25, fitY: 2.45, phi: 1.43, theta: 0.22 }, 62, (base, kind, a, b) => (t, P, C) => {
    P.set(base);
    const phi = DISCS.map((d) => d.dir * d.w * t);
    DISCS.forEach((d, di) => palette(d.hue + 0.06 * Math.sin(t * 0.4), col[di]));
    for (let i = 0; i < N; i++) {
      const k = kind[i];
      const i3 = i * 3;
      if (k === 1 || k === 2) {
        const di = k - 1;
        const d = DISCS[di];
        const rr = a[i];
        const th = b[i];
        // Góc gậy đã đi qua điểm này (2 nửa gậy: mỗi π một lần).
        let age = (d.dir * (phi[di] - th)) % Math.PI;
        if (age < 0) age += Math.PI;
        const trail = 0.3 + 0.7 * Math.exp(-age / 1.1);
        const petal = Math.pow(Math.abs(Math.cos(d.petals * th + rr * 2.4 - d.dir * t * 0.35)), 4);
        const rim = rr > 0.95 ? 0.7 : 0;
        const v = (0.03 + Math.max(petal * (0.45 + 0.9 * rr), rim)) * trail;
        palette(d.hue + rr * 0.38 + 0.06 * Math.sin(t * 0.4), tmpA).lerp(WHITE, Math.exp(-age * 3) * 0.5);
        write(C, i, tmpA.multiplyScalar(v * 2.1));
      } else if (k === 3) {
        const di = b[i];
        const d = DISCS[di];
        const L = a[i] * R * 1.03;
        P[i3] = d.x + Math.cos(phi[di]) * L;
        P[i3 + 1] = Math.sin(phi[di]) * L;
        P[i3 + 2] = 0.03;
        write(C, i, tmpA.copy(TEAL).lerp(WHITE, 0.6).multiplyScalar(Math.abs(a[i]) < 0.08 ? 0.25 : 1.35));
      } else if (k === 4) {
        const v = 0.16 * Math.pow(1 - a[i], 2) * (0.85 + 0.15 * Math.sin(t * 3 + i));
        write(C, i, tmpA.copy(col[b[i]]).multiplyScalar(v));
      } else dustRGB(C, i, t, a[i]);
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------
// 02 · LED Dance: 3 vũ công, dải LED chạy dọc tay chân thân người, nhảy theo nhịp 120 BPM, màu chạy dọc dải theo phách;
// đèn rọi từ trên xuống, sàn LED gợn sóng quanh chân.
// ---------------------------------------------------------------------------------------------------------------
const J = { hip: 0, chest: 1, neck: 2, head: 3, shL: 4, elL: 5, haL: 6, shR: 7, elR: 8, haR: 9, hiL: 10, knL: 11, ftL: 12, hiR: 13, knR: 14, ftR: 15 };
const BONES: [number, number, number][] = [
  // [khớp đầu, khớp cuối, lệch ngang (2 dải dọc thân áo)]
  [J.hip, J.chest, -0.11],
  [J.hip, J.chest, 0.11],
  [J.chest, J.neck, 0],
  [J.shL, J.shR, 0],
  [J.shL, J.elL, 0],
  [J.elL, J.haL, 0],
  [J.shR, J.elR, 0],
  [J.elR, J.haR, 0],
  [J.hiL, J.hiR, 0],
  [J.hiL, J.knL, 0],
  [J.knL, J.ftL, 0],
  [J.hiR, J.knR, 0],
  [J.knR, J.ftR, 0],
];
const BONE_LEN = [0.72, 0.72, 0.22, 0.6, 0.4, 0.38, 0.4, 0.38, 0.26, 0.5, 0.5, 0.5, 0.5];
const DANCERS = [
  { x: -2.4, z: -0.45, ph: 0.0, m: 1 },
  { x: 0, z: 0.45, ph: 1.6, m: -1 },
  { x: 2.4, z: -0.45, ph: 3.2, m: 1 },
];
const FEET_Y = -1.4;

/** Tư thế vũ công tại thời điểm t (toạ độ riêng, gốc ở giữa hai chân, đơn vị cảnh) → 16 khớp × (x, y). */
function pose(t: number, ph: number, m: number, out: Float32Array) {
  const w = TAU * 1; // 1 chu kỳ / giây = 2 phách
  const s = Math.sin(w * t + ph);
  const bounce = 0.5 - 0.5 * Math.cos(2 * (w * t + ph));
  const set = (j: number, x: number, y: number) => {
    out[j * 2] = x;
    out[j * 2 + 1] = y;
  };
  const hx = 0.1 * s;
  const hy = 1.0 - 0.07 * bounce;
  set(J.hip, hx, hy);
  set(J.chest, hx + 0.07 * s, hy + 0.72);
  set(J.neck, hx + 0.09 * s, hy + 0.94);
  set(J.head, hx + 0.11 * s, hy + 1.16);
  const cx = out[J.chest * 2];
  const cy = out[J.chest * 2 + 1];
  set(J.shL, cx - 0.3, cy + 0.08);
  set(J.shR, cx + 0.3, cy + 0.08);
  // Góc cánh tay tính từ phương thẳng xuống, mở ra ngoài; tay phải lệch pha theo m.
  const aL = 1.25 + 1.2 * Math.sin(w * t + ph);
  const aR = 1.25 + 1.2 * Math.sin(w * t + ph + m * Math.PI * 0.5);
  const bend = 0.55 + 0.35 * Math.sin(2 * w * t + ph);
  set(J.elL, out[J.shL * 2] - 0.4 * Math.sin(aL), out[J.shL * 2 + 1] - 0.4 * Math.cos(aL));
  set(J.haL, out[J.elL * 2] - 0.38 * Math.sin(aL + bend), out[J.elL * 2 + 1] - 0.38 * Math.cos(aL + bend));
  set(J.elR, out[J.shR * 2] + 0.4 * Math.sin(aR), out[J.shR * 2 + 1] - 0.4 * Math.cos(aR));
  set(J.haR, out[J.elR * 2] + 0.38 * Math.sin(aR + bend), out[J.elR * 2 + 1] - 0.38 * Math.cos(aR + bend));
  // Chân: nhún thì đầu gối mở ra ngoài, bàn chân giữ gần sàn.
  const kb = 0.12 + 0.3 * bounce;
  set(J.hiL, hx - 0.13, hy);
  set(J.hiR, hx + 0.13, hy);
  set(J.knL, out[J.hiL * 2] - 0.5 * Math.sin(kb), out[J.hiL * 2 + 1] - 0.5 * Math.cos(kb));
  set(J.knR, out[J.hiR * 2] + 0.5 * Math.sin(kb), out[J.hiR * 2 + 1] - 0.5 * Math.cos(kb));
  set(J.ftL, out[J.knL * 2] + 0.5 * Math.sin(kb * 0.6), Math.max(0, out[J.knL * 2 + 1] - 0.5 * Math.cos(kb * 0.6)));
  set(J.ftR, out[J.knR * 2] - 0.5 * Math.sin(kb * 0.6), Math.max(0, out[J.knR * 2 + 1] - 0.5 * Math.cos(kb * 0.6)));
}

function danceForm(): Form {
  const r = rng(71);
  const bd = new Builder();
  // 1: dải LED trên người. a = vị trí 0..1 dọc xương, b = xương + 100 × vũ công. base = độ lệch nhỏ quanh dải (độ dày).
  const DENS = 175;
  DANCERS.forEach((_, di) => {
    BONES.forEach((_, bi) => {
      const n = Math.round(BONE_LEN[bi] * DENS);
      for (let q = 0; q < n; q++) bd.add(gauss(r) * 0.012, gauss(r) * 0.012, gauss(r) * 0.03, 0.042, 1, q / (n - 1), bi + 100 * di);
    });
    // 2: vòng LED quanh đầu. a = góc, b = vũ công.
    for (let q = 0; q < 70; q++) bd.add(0, 0, 0, 0.042, 2, (q / 70) * TAU, di);
  });
  // 3: đèn rọi từ trên xuống mỗi vũ công. a = 0..1 từ đèn xuống sàn, b = vũ công; base x/z = bán kính tương đối.
  DANCERS.forEach((_, di) => {
    for (let q = 0; q < 480; q++) {
      const ang = r() * TAU;
      const rr = Math.sqrt(r());
      bd.add(Math.cos(ang) * rr, 0, Math.sin(ang) * rr, 0.034, 3, Math.pow(r(), 0.7), di);
    }
  });
  // 4: sàn LED. a = x, b = z.
  const GX = 52;
  const GZ = 16;
  for (let i = 0; i < GX; i++)
    for (let j = 0; j < GZ; j++) {
      const x = lerp(-4.6, 4.6, i / (GX - 1));
      const z = lerp(-1.4, 1.9, j / (GZ - 1));
      bd.add(x, FEET_Y - 0.03, z, 0.038, 4, x, z);
    }
  fillDust(bd, r, [-8, 8, -2.5, 4.5, -7, -2]);
  const joints = DANCERS.map(() => new Float32Array(32));
  const yaw = new Float32Array(DANCERS.length);
  return finish(bd, { target: [0, -0.15, 0], fit: 4.2, fitY: 2.1, phi: 1.42, theta: 0.12 }, 72, (base, kind, a, b) => (t, P, C) => {
    P.set(base);
    DANCERS.forEach((d, di) => {
      pose(t, d.ph, d.m, joints[di]);
      yaw[di] = 0.35 * Math.sin(t * 0.5 + d.ph);
    });
    const bt = beat(t);
    for (let i = 0; i < N; i++) {
      const k = kind[i];
      const i3 = i * 3;
      if (k === 1 || k === 2) {
        const di = k === 1 ? Math.floor(b[i] / 100) : b[i];
        const d = DANCERS[di];
        const jt = joints[di];
        let lx: number;
        let ly: number;
        let u = 0;
        let bi = 0;
        if (k === 1) {
          bi = b[i] - 100 * di;
          const [ja, jb, off] = BONES[bi];
          u = a[i];
          lx = lerp(jt[ja * 2], jt[jb * 2], u) + off + base[i3];
          ly = lerp(jt[ja * 2 + 1], jt[jb * 2 + 1], u) + base[i3 + 1];
        } else {
          lx = jt[J.head * 2] + Math.cos(a[i]) * 0.17;
          ly = jt[J.head * 2 + 1] + Math.sin(a[i]) * 0.2;
        }
        const cy = Math.cos(yaw[di]);
        const sy = Math.sin(yaw[di]);
        const lz = k === 1 ? base[i3 + 2] : 0;
        P[i3] = d.x + lx * cy + lz * sy;
        P[i3 + 1] = FEET_Y + ly;
        P[i3 + 2] = d.z - lx * sy + lz * cy;
        if (k === 1) {
          const chase = 0.5 + 0.5 * Math.sin(u * 9 - t * 7 + bi);
          palette(u * 0.35 + bi * 0.06 + t * 0.22 + di * 0.33, tmpA);
          write(C, i, tmpA.multiplyScalar(0.45 + 0.6 * chase + 0.9 * bt));
        } else write(C, i, tmpA.copy(FUCHSIA).lerp(WHITE, 0.3).multiplyScalar(0.8 + 0.8 * bt));
      } else if (k === 3) {
        const d = DANCERS[b[i]];
        const v = a[i];
        const rad = 0.15 + 0.85 * v;
        P[i3] = d.x + base[i3] * rad;
        P[i3 + 1] = lerp(3.9, FEET_Y, v);
        P[i3 + 2] = d.z + base[i3 + 2] * rad * 0.8;
        const fl = 0.05 + 0.05 * (1 - v) + 0.08 * bt * (1 - v);
        write(C, i, tmpA.copy(PURPLE).lerp(WHITE, 0.35).multiplyScalar(fl));
      } else if (k === 4) {
        let wave = 0;
        for (const d of DANCERS) {
          const dist = Math.hypot(a[i] - d.x, b[i] - d.z);
          wave += Math.max(0, Math.sin(dist * 5 - t * 6)) * Math.exp(-dist * 0.9);
        }
        palette(0.55 + a[i] * 0.04 + t * 0.05, tmpA);
        write(C, i, tmpA.multiplyScalar(0.03 + 0.22 * wave * (0.6 + 0.4 * bt)));
      } else dustRGB(C, i, t, a[i]);
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------
// 03 · Sân khấu: màn LED phía sau chạy hiệu ứng theo timeline, khung truss, 6 đèn moving head quét xuống sàn, dải LED
// mép sân khấu, khán giả giơ đèn phía trước.
// ---------------------------------------------------------------------------------------------------------------
function stageForm(): Form {
  const r = rng(81);
  const bd = new Builder();
  // 1: màn LED. a = u 0..1 ngang, b = v 0..1 dọc.
  const WX = 72;
  const WY = 28;
  for (let i = 0; i < WX; i++)
    for (let j = 0; j < WY; j++) {
      const u = i / (WX - 1);
      const v = j / (WY - 1);
      bd.add(lerp(-3.6, 3.6, u), lerp(-0.45, 2.35, v), -1.5, 0.074, 1, u, v);
    }
  // 2: khung truss: 2 xà ngang, 2 cột, thanh chéo.
  const TY = 3.05;
  for (const dy of [0, 0.26]) line(bd, [-4.2, TY + dy, -0.6], [4.2, TY + dy, -0.6], 150, 0.032, 2);
  for (const sx of [-4.2, 4.2]) for (const dx of [0, 0.26 * Math.sign(sx)]) line(bd, [sx + dx, -1.05, -0.6], [sx + dx, TY + 0.26, -0.6], 70, 0.032, 2);
  for (let q = 0; q < 16; q++) {
    const x0 = lerp(-4.2, 4.2, q / 16);
    const x1 = lerp(-4.2, 4.2, (q + 1) / 16);
    line(bd, [x0, TY, -0.6], [x1, TY + 0.26, -0.6], 9, 0.03, 2);
  }
  // 3: tia moving head. a = 0..1 từ đèn ra, b = đèn; base x/y = toạ độ ngang trong tia (đĩa đơn vị).
  const HEADS = 6;
  for (let h = 0; h < HEADS; h++)
    for (let q = 0; q < 330; q++) {
      const ang = r() * TAU;
      const rr = Math.sqrt(r());
      bd.add(Math.cos(ang) * rr, Math.sin(ang) * rr, 0, 0.036, 3, Math.pow(r(), 0.8), h);
    }
  // 4: dải LED mép sân khấu (2 hàng). a = x.
  for (const z of [1.0, 1.08]) line(bd, [-4.3, -1.05, z], [4.3, -1.05, z], 170, 0.04, 4, 0, -1, 1);
  // 5: khán giả giơ đèn (toạ độ ngẫu nhiên phía trước sân khấu). a = pha, b = màu.
  for (let q = 0; q < 1900; q++) bd.add(lerp(-6.5, 6.5, r()), -1.7 + r() * 0.5, lerp(2.2, 6.5, r()), 0.036, 5, r(), r());
  fillDust(bd, r, [-9, 9, -2, 5, -8, -2.5]);
  const headX = Array.from({ length: HEADS }, (_, h) => lerp(-3.4, 3.4, h / (HEADS - 1)));
  const beamCol = [PINK, BLUE, PURPLE, PURPLE, BLUE, PINK];
  const tgt = new Float32Array(HEADS * 3);
  return finish(bd, { target: [0, 0.85, 0.3], fit: 4.5, fitY: 2.65, phi: 1.4, theta: -0.14 }, 82, (base, kind, a, b) => (t, P, C) => {
    P.set(base);
    for (let h = 0; h < HEADS; h++) {
      tgt[h * 3] = headX[h] + 1.7 * Math.sin(t * 0.7 + h * 0.9);
      tgt[h * 3 + 1] = -1.05;
      tgt[h * 3 + 2] = 1.1 + 0.9 * Math.cos(t * 0.5 + h * 1.3);
    }
    const bt = beat(t, 6);
    // Timeline màn LED: đổi kiểu hiệu ứng mỗi 4 s.
    const scene = Math.floor(t / 4) % 3;
    for (let i = 0; i < N; i++) {
      const k = kind[i];
      const i3 = i * 3;
      if (k === 1) {
        const u = a[i];
        const v = b[i];
        let val: number;
        let hue: number;
        if (scene === 0) {
          val = Math.pow(0.5 + 0.5 * Math.sin(u * TAU * 3 - t * 3 + v * 2), 2);
          hue = 0.9 + u * 0.3;
        } else if (scene === 1) {
          const d = Math.hypot(u - 0.5, (v - 0.5) * 0.4);
          val = Math.pow(0.5 + 0.5 * Math.sin(d * 40 - t * 6), 3);
          hue = 0.55 + d;
        } else {
          const bar = Math.floor(u * 18);
          const h = 0.25 + 0.7 * Math.abs(Math.sin(t * 2.1 + bar * 1.7) * Math.sin(t * 1.3 + bar * 0.6));
          val = v < h ? 1 : 0.04;
          hue = 0.6 + v * 0.4;
        }
        palette(hue + t * 0.03, tmpA);
        write(C, i, tmpA.multiplyScalar(0.08 + 1.35 * val * (0.75 + 0.35 * bt)));
      } else if (k === 2) {
        write(C, i, tmpA.copy(STEEL).multiplyScalar(0.36));
      } else if (k === 3) {
        const h = b[i];
        const v = a[i];
        const hx = headX[h];
        const hy = 2.95;
        const hz = -0.45;
        const rad = 0.03 + 0.42 * v;
        P[i3] = lerp(hx, tgt[h * 3], v) + base[i3] * rad;
        P[i3 + 1] = lerp(hy, tgt[h * 3 + 1], v);
        P[i3 + 2] = lerp(hz, tgt[h * 3 + 2], v) + base[i3 + 1] * rad;
        const strobe = 0.65 + 0.35 * bt;
        write(C, i, tmpA.copy(beamCol[h]).lerp(WHITE, 0.25 * (1 - v)).multiplyScalar((1.05 - 0.8 * v) * 0.95 * strobe));
      } else if (k === 4) {
        const chase = Math.pow(0.5 + 0.5 * Math.sin(a[i] * 14 - t * 8), 4);
        palette(a[i] * 0.2 + t * 0.1, tmpA);
        write(C, i, tmpA.multiplyScalar(0.15 + 1.0 * chase));
      } else if (k === 5) {
        const tw = Math.pow(0.5 + 0.5 * Math.sin(t * 1.6 + a[i] * 60), 3);
        const c = b[i] < 0.6 ? tmpA.copy(GOLD).lerp(WHITE, 0.5) : tmpA.copy(PINK);
        write(C, i, c.multiplyScalar(0.05 + 0.22 * tw));
      } else dustRGB(C, i, t, a[i]);
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------
// 04 · Phòng gaming / studio: màn hình chạy cảnh game (chớp nổ), dải LED viền phòng + mép bàn đổi màu theo nhạc (LedFx),
// cụm đèn lục giác trên tường, bàn phím sóng màu, thùng máy 2 quạt.
// ---------------------------------------------------------------------------------------------------------------
function gamingForm(): Form {
  const r = rng(91);
  const bd = new Builder();
  const WALL = -1.6;
  // 1: màn hình cong nhẹ. a = u, b = v.
  const MX = 54;
  const MY = 30;
  for (let i = 0; i < MX; i++)
    for (let j = 0; j < MY; j++) {
      const u = i / (MX - 1);
      const v = j / (MY - 1);
      bd.add(lerp(-1.4, 1.4, u), lerp(0.62, 2.12, v), -0.7 + 0.25 * (u - 0.5) * (u - 0.5), 0.042, 1, u, v);
    }
  // 2: viền màn hình + chân đế (mờ).
  line(bd, [-1.45, 0.57, -0.64], [1.45, 0.57, -0.64], 60, 0.03, 2);
  line(bd, [-1.45, 2.17, -0.64], [1.45, 2.17, -0.64], 60, 0.03, 2);
  line(bd, [0, 0.0, -0.75], [0, 0.57, -0.75], 18, 0.03, 2);
  // 3: dải LED mép bàn trước + gầm bàn. a = -1..1 dọc dải.
  line(bd, [-2.5, 0.0, 0.75], [2.5, 0.0, 0.75], 170, 0.042, 3, 0, -1, 1);
  line(bd, [-2.5, -0.1, -0.2], [2.5, -0.1, -0.2], 140, 0.038, 3, 1, -1, 1);
  // 4: bàn phím. a = cột 0..1, b = hàng 0..1.
  for (let i = 0; i < 22; i++) for (let j = 0; j < 6; j++) bd.add(lerp(-0.8, 0.8, i / 21), 0.04, lerp(0.18, 0.48, j / 5), 0.032, 4, i / 21, j / 5);
  // 5: đèn lục giác trên tường. a = góc dọc viền (0..TAU), b = số thứ tự đèn.
  const HEX: [number, number][] = [];
  for (const side of [-1, 1])
    for (const [cx, cy] of [
      [2.55, 1.35],
      [3.25, 1.75],
      [2.55, 2.15],
      [3.25, 2.55],
      [3.95, 2.15],
      [3.95, 1.35],
    ] as [number, number][])
      HEX.push([side * cx, cy]);
  HEX.forEach(([cx, cy], hi) => {
    for (let e = 0; e < 6; e++) {
      const a0 = (e / 6) * TAU + Math.PI / 6;
      const a1 = ((e + 1) / 6) * TAU + Math.PI / 6;
      for (let q = 0; q < 14; q++) {
        const u = q / 14;
        const ang = lerp(a0, a1, u);
        const x = lerp(Math.cos(a0), Math.cos(a1), u) * 0.38;
        const y = lerp(Math.sin(a0), Math.sin(a1), u) * 0.38;
        bd.add(cx + x, cy + y, WALL + 0.02, 0.036, 5, ang, hi);
      }
    }
  });
  // 6: dải LED viền phòng (một chuỗi liền để màu chạy nối tiếp). a = vị trí 0..1 trên cả chuỗi.
  const chain: V3[] = [
    [-4.6, -1.25, 2.2],
    [-4.6, -1.25, WALL],
    [-4.6, 3.25, WALL],
    [4.6, 3.25, WALL],
    [4.6, -1.25, WALL],
    [4.6, -1.25, 2.2],
  ];
  const lens = chain.slice(1).map((p, i) => Math.hypot(p[0] - chain[i][0], p[1] - chain[i][1], p[2] - chain[i][2]));
  const total = lens.reduce((s, x) => s + x, 0);
  let acc = 0;
  lens.forEach((L, i) => {
    const n = Math.round(L * 38);
    line(bd, chain[i], chain[i + 1], n, 0.04, 6, 0, acc / total, (acc + L) / total);
    acc += L;
  });
  line(bd, [-4.6, 3.25, WALL], [-4.6, 3.25, 2.2], 90, 0.04, 6, 0, -0.2, -0.05);
  line(bd, [4.6, 3.25, WALL], [4.6, 3.25, 2.2], 90, 0.04, 6, 0, 1.05, 1.2);
  // 7: thùng máy + 2 quạt (vòng). a = góc, b = quạt (0: khung).
  const box: [V3, V3][] = [];
  const X0 = 2.55;
  const X1 = 3.2;
  const Y0 = -1.25;
  const Y1 = -0.15;
  const Z0 = -0.55;
  const Z1 = 0.45;
  for (const y of [Y0, Y1]) {
    box.push([[X0, y, Z0], [X1, y, Z0]], [[X0, y, Z1], [X1, y, Z1]], [[X0, y, Z0], [X0, y, Z1]], [[X1, y, Z0], [X1, y, Z1]]);
  }
  for (const [x, z] of [
    [X0, Z0],
    [X1, Z0],
    [X0, Z1],
    [X1, Z1],
  ])
    box.push([[x, Y0, z], [x, Y1, z]]);
  box.forEach(([p, q]) => line(bd, p, q, 12, 0.03, 7));
  for (const fy of [-0.95, -0.45])
    for (let q = 0; q < 48; q++) {
      const ang = (q / 48) * TAU;
      bd.add((X0 + X1) / 2 + Math.cos(ang) * 0.2, fy + Math.sin(ang) * 0.2, Z1 + 0.01, 0.036, 7, ang, fy < -0.7 ? 1 : 2);
    }
  fillDust(bd, r, [-9, 9, -2, 5, -8, -2]);
  return finish(bd, { target: [0, 0.95, 0], fit: 4.7, fitY: 2.45, phi: 1.33, theta: 0.36 }, 92, (base, kind, a, b) => (t, P, C) => {
    P.set(base);
    const bass = beat(t, 6);
    const level = 0.5 + 0.5 * Math.sin(t * 2.3) * Math.sin(t * 1.7);
    // Chớp nổ trong game: mỗi 1,4 s một vụ ở vị trí giả ngẫu nhiên.
    const ev = Math.floor(t / 1.4);
    const evT = fract(t / 1.4);
    const bx = fract(Math.sin(ev * 12.9898) * 43758.5);
    const by = 0.3 + 0.5 * fract(Math.sin(ev * 78.233) * 12345.6);
    for (let i = 0; i < N; i++) {
      const k = kind[i];
      if (k === 1) {
        const u = a[i];
        const v = b[i];
        // Trời + đường chân trời + vụ nổ.
        palette(0.55 + v * 0.25 + t * 0.02, tmpA).multiplyScalar(0.2 + 0.3 * v);
        if (Math.abs(v - 0.32 - 0.04 * Math.sin(u * 9 + t)) < 0.03) tmpA.lerp(CYAN, 0.8).multiplyScalar(2.5);
        const d = Math.hypot(u - bx, (v - by) * 0.55);
        const blast = Math.exp(-d * d * 60) * (1 - evT) * 2.6 + Math.exp(-((d - evT * 0.35) ** 2) * 900) * (1 - evT) * 1.3;
        tmpA.add(tmpB.copy(ORANGE).lerp(WHITE, 0.4).multiplyScalar(blast));
        write(C, i, tmpA);
      } else if (k === 2) write(C, i, tmpA.copy(STEEL).multiplyScalar(0.18));
      else if (k === 3) {
        const chase = Math.pow(0.5 + 0.5 * Math.sin(a[i] * 10 - t * 5), 2);
        palette(t * 0.08 + a[i] * 0.15 + b[i] * 0.5, tmpA);
        write(C, i, tmpA.multiplyScalar((0.25 + 0.75 * chase) * (0.45 + 0.9 * level + 0.6 * bass)));
      } else if (k === 4) {
        palette(a[i] * 0.7 - t * 0.3 + b[i] * 0.1, tmpA);
        write(C, i, tmpA.multiplyScalar(0.55));
      } else if (k === 5) {
        const hi = b[i];
        const on = 0.5 + 0.5 * Math.sin(t * 2.4 + hi * 1.9);
        palette(hi * 0.11 + t * 0.06, tmpA);
        write(C, i, tmpA.multiplyScalar(0.2 + 0.9 * on * (0.6 + 0.6 * bass)));
      } else if (k === 6) {
        const u = a[i];
        // LedFx: dải màu chạy theo mức âm thanh, loé theo bass.
        palette(u * 1.5 - t * 0.25, tmpA);
        const pulse = Math.pow(0.5 + 0.5 * Math.sin(u * 40 - t * 9), 3);
        write(C, i, tmpA.multiplyScalar(0.18 + 0.55 * level + 0.5 * pulse * bass));
      } else if (k === 7) {
        if (b[i] === 0) write(C, i, tmpA.copy(STEEL).multiplyScalar(0.2));
        else {
          const spin = Math.pow(0.5 + 0.5 * Math.sin(a[i] * 3 - t * 10), 2);
          palette(t * 0.1 + b[i] * 0.3, tmpA);
          write(C, i, tmpA.multiplyScalar(0.25 + 0.8 * spin));
        }
      } else dustRGB(C, i, t, a[i]);
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------
// 05 · Ma trận LED quảng cáo: bảng 128 × 40 chữ chạy (chữ vẽ bằng canvas 2D rồi lấy mẫu), nền plasma tím mờ, khung +
// 2 cột đỡ, đèn phố nhoè phía sau.
// ---------------------------------------------------------------------------------------------------------------
const MX = 128;
const MY = 40;

/** Mặt nạ chữ (1 = sáng), cao MY điểm, dài theo chữ. Không có canvas 2D (môi trường lạ) thì trả về mặt nạ trống. */
function textMask(text: string): { w: number; data: Uint8Array } {
  const h = MY;
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  if (!g) return { w: MX, data: new Uint8Array(MX * h) };
  g.font = `bold ${Math.round(h * 0.62)}px Arial, Helvetica, sans-serif`;
  const w = Math.ceil(g.measureText(text).width) + MX;
  c.width = w;
  c.height = h;
  g.fillStyle = "#000";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff";
  g.font = `bold ${Math.round(h * 0.62)}px Arial, Helvetica, sans-serif`;
  g.textBaseline = "middle";
  g.fillText(text, MX, h / 2 + 1);
  const px = g.getImageData(0, 0, w, h).data;
  const data = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) data[i] = px[i * 4] > 110 ? 1 : 0;
  return { w, data };
}

function matrixForm(): Form {
  const r = rng(101);
  const bd = new Builder();
  const X0 = -4.2;
  const X1 = 4.2;
  const Y0 = -0.55;
  const Y1 = 2.05;
  // 1: điểm LED của bảng. a = cột, b = hàng (từ trên xuống).
  for (let i = 0; i < MX; i++)
    for (let j = 0; j < MY; j++) bd.add(lerp(X0, X1, i / (MX - 1)), lerp(Y1, Y0, j / (MY - 1)), 0, 0.058, 1, i, j);
  // 2: khung + 2 cột đỡ.
  const m = 0.12;
  line(bd, [X0 - m, Y1 + m, -0.04], [X1 + m, Y1 + m, -0.04], 140, 0.03, 2);
  line(bd, [X0 - m, Y0 - m, -0.04], [X1 + m, Y0 - m, -0.04], 140, 0.03, 2);
  line(bd, [X0 - m, Y0 - m, -0.04], [X0 - m, Y1 + m, -0.04], 46, 0.03, 2);
  line(bd, [X1 + m, Y0 - m, -0.04], [X1 + m, Y1 + m, -0.04], 46, 0.03, 2);
  for (const x of [-2.6, 2.6]) for (const dx of [-0.08, 0.08]) line(bd, [x + dx, -2.5, -0.1], [x + dx, Y0 - m, -0.1], 42, 0.03, 2);
  // 3: đèn phố nhoè phía sau (điểm to, mờ). a = pha, b = màu.
  const need = N - bd.n;
  for (let q = 0; q < need; q++) bd.add(lerp(-14, 14, r()), lerp(-2.4, 5.5, r()), lerp(-16, -5, r()), 0.09 + r() * 0.08, 3, r(), r());
  const mask = textMask("HAPPY SMART LIGHT  •  LED MATRIX  •  ");
  return finish(bd, { target: [0, 0.55, 0], fit: 4.5, fitY: 1.75, phi: 1.5, theta: 0.12 }, 102, (base, kind, a, b) => (t, P, C) => {
    P.set(base);
    const scroll = Math.floor(t * 26);
    for (let i = 0; i < N; i++) {
      const k = kind[i];
      if (k === 1) {
        const col = a[i];
        const row = b[i];
        const mx = (((col + scroll) % mask.w) + mask.w) % mask.w;
        const on = mask.data[row * mask.w + mx];
        if (on) {
          palette(col / MX * 0.8 + t * 0.12, tmpA).lerp(WHITE, 0.15);
          write(C, i, tmpA.multiplyScalar(2.2));
        } else {
          const pl = Math.sin(col * 0.11 + t * 1.3) + Math.sin(row * 0.23 - t * 0.9) + Math.sin((col + row) * 0.07 + t * 0.6);
          const v = 0.035 + 0.04 * (0.5 + 0.5 * Math.sin(pl * 1.6));
          // Hai hàng viền trên / dưới: vệt sáng chạy.
          const edge = row === 0 || row === MY - 1 ? Math.pow(0.5 + 0.5 * Math.sin(col * 0.35 - t * 6), 6) : 0;
          write(C, i, tmpA.copy(PURPLE).lerp(BLUE, 0.5 + 0.5 * Math.sin(pl)).multiplyScalar(v + edge * 0.9));
        }
      } else if (k === 2) write(C, i, tmpA.copy(STEEL).multiplyScalar(0.2));
      else {
        const tw = 0.6 + 0.4 * Math.sin(t * 0.5 + a[i] * 30);
        const c = b[i] < 0.45 ? tmpA.copy(GOLD) : b[i] < 0.75 ? tmpA.copy(BLUE) : tmpA.copy(PINK);
        write(C, i, c.multiplyScalar(0.035 * tw));
      }
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------
// 06 · Ô tô: khung dây thân xe (2 bên + thanh ngang), cửa kính, 4 bánh, đèn pha / đèn hậu, LED gầm chạy màu và quầng
// sáng dưới sàn, dải LED táp-lô, vạch đường trôi về sau (xe đang chạy).
// ---------------------------------------------------------------------------------------------------------------
function carForm(): Form {
  const r = rng(111);
  const bd = new Builder();
  const PROFILE: [number, number][] = [
    [2.25, 0.32],
    [2.22, 0.62],
    [1.35, 0.82],
    [0.75, 0.88],
    [0.2, 1.32],
    [-0.9, 1.34],
    [-1.55, 0.92],
    [-2.15, 0.86],
    [-2.3, 0.62],
    [-2.28, 0.32],
  ];
  const ZS = 0.92;
  const poly = (pts: [number, number][], z: number, dens: number, kind: number, closed: boolean, bVal = 0) => {
    const list = closed ? [...pts, pts[0]] : pts;
    for (let i = 0; i < list.length - 1; i++) {
      const [x0, y0] = list[i];
      const [x1, y1] = list[i + 1];
      const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) * dens));
      line(bd, [x0, y0, z], [x1, y1, z], n, 0.036, kind, bVal, i / list.length, (i + 1) / list.length);
    }
  };
  // 1: thân xe: viền 2 bên (kín, có cạnh đáy) + thanh ngang tại các đỉnh.
  for (const z of [-ZS, ZS]) poly(PROFILE, z, 46, 1, true);
  PROFILE.forEach(([x, y]) => line(bd, [x, y, -ZS], [x, y, ZS], 34, 0.034, 1, 1));
  // 2: cửa kính 2 bên (mờ, xanh).
  const WIN: [number, number][] = [
    [0.72, 0.9],
    [0.22, 1.27],
    [-0.86, 1.29],
    [-1.47, 0.92],
  ];
  for (const z of [-ZS - 0.005, ZS + 0.005]) poly(WIN, z, 40, 2, true);
  // 3: bánh xe (vành ngoài + trong). a = góc, b = bánh.
  let wi = 0;
  for (const x of [1.35, -1.4])
    for (const z of [-ZS - 0.04, ZS + 0.04]) {
      for (let q = 0; q < 72; q++) bd.add(x + Math.cos((q / 72) * TAU) * 0.36, 0.36 + Math.sin((q / 72) * TAU) * 0.36, z, 0.036, 3, (q / 72) * TAU, wi);
      for (let q = 0; q < 36; q++) bd.add(x + Math.cos((q / 36) * TAU) * 0.18, 0.36 + Math.sin((q / 36) * TAU) * 0.18, z, 0.03, 3, (q / 36) * TAU, wi);
      wi++;
    }
  // 4: đèn pha (trắng) / 5: đèn hậu (đỏ).
  for (const z of [-0.6, 0.6]) {
    for (let q = 0; q < 50; q++) bd.add(2.24, 0.56 + gauss(r) * 0.035, z + gauss(r) * 0.1, 0.04, 4);
    line(bd, [-2.3, 0.72, z - 0.22], [-2.3, 0.72, z + 0.22], 60, 0.04, 5);
  }
  // 6: LED gầm: vòng chữ nhật quanh gầm xe. a = vị trí 0..1 quanh vòng.
  const U: V3[] = [
    [2.0, 0.06, -0.84],
    [2.0, 0.06, 0.84],
    [-2.05, 0.06, 0.84],
    [-2.05, 0.06, -0.84],
    [2.0, 0.06, -0.84],
  ];
  const ul = U.slice(1).map((p, i) => Math.hypot(p[0] - U[i][0], p[2] - U[i][2]));
  const ut = ul.reduce((s, x) => s + x, 0);
  let acc = 0;
  ul.forEach((L, i) => {
    line(bd, U[i], U[i + 1], Math.round(L * 72), 0.042, 6, 0, acc / ut, (acc + L) / ut);
    acc += L;
  });
  // 7: quầng sáng trên mặt đường dưới / quanh xe. a = góc quanh tâm (chọn màu theo LED gầm gần nhất), b = độ xa vòng.
  for (let q = 0; q < 1500; q++) {
    const x = gauss(r) * 1.25;
    const z = gauss(r) * 0.75;
    const ex = Math.max(0, Math.abs(x) - 2.0);
    const ez = Math.max(0, Math.abs(z) - 0.84);
    bd.add(x, 0.005, z, 0.04, 7, Math.atan2(z, x), Math.hypot(ex, ez));
  }
  // 8: dải LED táp-lô.
  line(bd, [0.8, 0.84, -0.72], [0.8, 0.84, 0.72], 60, 0.034, 8);
  // 9: vạch đường 2 bên (trôi về sau). a = vị trí gốc theo x.
  for (const z of [-2.1, 2.1]) for (let q = 0; q < 260; q++) bd.add(0, 0.0, z, 0.036, 9, lerp(-8, 8, q / 259), 0);
  fillDust(bd, r, [-10, 10, -1, 5, -9, -3]);
  const ringCol = (u: number, t: number, out: Color) => palette(u * 2 - t * 0.35, out).lerp(AMBER, 0.35);
  return finish(bd, { target: [0, 0.55, 0], fit: 3.4, fitY: 1.5, phi: 1.3, theta: 0.8 }, 112, (base, kind, a, b) => (t, P, C) => {
    P.set(base);
    const bob = 0.015 * Math.sin(t * 7);
    for (let i = 0; i < N; i++) {
      const k = kind[i];
      const i3 = i * 3;
      if (k <= 5 && k >= 1) P[i3 + 1] += bob;
      if (k === 1) write(C, i, tmpA.copy(AMBER).lerp(WHITE, 0.45).multiplyScalar(b[i] ? 0.3 : 0.6));
      else if (k === 2) write(C, i, tmpA.copy(BLUE).multiplyScalar(0.32));
      else if (k === 3) {
        const spin = Math.pow(0.5 + 0.5 * Math.sin(a[i] * 4 - t * 14), 4);
        write(C, i, tmpA.copy(STEEL).lerp(AMBER, spin).multiplyScalar(0.18 + 0.5 * spin));
      } else if (k === 4) writeRGB(C, i, 1.4, 1.35, 1.2);
      else if (k === 5) write(C, i, tmpA.copy(RED).multiplyScalar(1.1));
      else if (k === 6) {
        const chase = Math.pow(0.5 + 0.5 * Math.sin(a[i] * TAU * 6 - t * 6), 2);
        write(C, i, ringCol(a[i], t, tmpA).multiplyScalar(0.35 + 0.55 * chase));
      } else if (k === 7) {
        // Màu theo góc quanh tâm xe ≈ vị trí trên vòng LED gầm.
        const u = fract(0.125 - a[i] / TAU);
        write(C, i, ringCol(u, t, tmpA).multiplyScalar(0.2 * Math.exp(-b[i] * 2.2)));
      } else if (k === 8) {
        palette(t * 0.15, tmpA);
        write(C, i, tmpA.multiplyScalar(0.6));
      } else if (k === 9) {
        const x = (((a[i] - t * 4) % 16) + 16) % 16 - 8;
        P[i3] = x;
        const dash = fract(x / 1.1) < 0.5 ? 1 : 0;
        const fade = clamp(1 - Math.abs(x) / 8);
        write(C, i, tmpA.copy(GOLD).lerp(WHITE, 0.5).multiplyScalar((0.03 + 0.3 * dash) * fade));
      } else dustRGB(C, i, t, a[i]);
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------

export function createAppsEngine(opts: AppsEngineOptions): AppsEngine {
  // Không có hình mở đầu riêng: tiêu đề phần hiện cùng hình POI (mốc 1).
  return createMorphEngine(opts, {
    forms: () => [poiForm(), danceForm(), stageForm(), gamingForm(), matrixForm(), carForm()],
    intro: false,
    stops: APPS_STOPS,
    hold: APPS_HOLD,
    introEnd: APPS_INTRO,
  });
}
