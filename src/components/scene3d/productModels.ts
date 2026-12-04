// Mô hình sản phẩm dựng bằng three.js cho cảnh trang chủ (phòng trưng bày) và ảnh sản phẩm (productShot.ts):
//  - Tấm ma trận LED 64 × 32 (Matrix Driver): tủ nhôm, hạt LED thật, nội dung động (phổ nhạc, biểu tượng, chữ chạy).
//  - LED sáng trên thanh Super LED APA102 hai mặt: bo là GLB thật "thanh-led-apa102" (boardModel.ts), file này chỉ
//    thêm 2 × 160 điểm sáng đúng vị trí LED.
// Chỉ được import từ các scene3d/* nạp bằng import() động, để three.js không vào gói chính.
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, type Object3D } from "three";
import type { Owned } from "./boardModel";
import { BLUE, PINK, PURPLE, WHITE, clamp, palette, type LedLayer } from "./common";

/** Tạo một lớp điểm LED gắn vào parent (mỗi cảnh tự quản lý vật liệu + danh sách lớp). */
export type LayerFactory = (n: number, parent: Object3D) => LedLayer;

/** Chữ vẽ bằng canvas 2D rồi lấy ngưỡng thành bit (1 = LED sáng). */
export function textBitmap(text: string, rows: number, fontPx = rows - 3): { w: number; bits: Uint8Array } {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d")!;
  const font = `bold ${fontPx}px "Space Grotesk", Arial, sans-serif`;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 4;
  c.width = w;
  c.height = rows;
  ctx.font = font;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 2, rows / 2 + 1);
  const d = ctx.getImageData(0, 0, w, rows).data;
  const bits = new Uint8Array(w * rows);
  for (let i = 0; i < w * rows; i++) bits[i] = d[i * 4 + 3] > 120 ? 1 : 0;
  return { w, bits };
}

// ---------------------------------------------------------------------------------------------------------------
// Tấm ma trận LED
// ---------------------------------------------------------------------------------------------------------------

export const MX = 64;
export const MY = 32;

/** Hình pixel tự vẽ: X = màu chính, W = điểm sáng trắng, K = điểm tắt bên trong hình. */
const SPRITES: { color: Color; rows: string[] }[] = [
  {
    color: PINK,
    rows: [
      "..XXX...XXX..",
      ".XXXXX.XXXXX.",
      "XXWXXXXXXXXXX",
      "XWXXXXXXXXXXX",
      "XXXXXXXXXXXXX",
      ".XXXXXXXXXXX.",
      "..XXXXXXXXX..",
      "...XXXXXXX...",
      "....XXXXX....",
      ".....XXX.....",
      "......X......",
    ],
  },
  {
    color: new Color("#fbbf24"),
    rows: [
      "...XXXXXX...",
      "..XXXXXXXX..",
      ".XXXXXXXXXX.",
      "XXXKKXXKKXXX",
      "XXXKKXXKKXXX",
      "XXXXXXXXXXXX",
      "XXXXXXXXXXXX",
      "XXKXXXXXXKXX",
      "XXXKXXXXKXXX",
      ".XXXKKKKXXX.",
      "..XXXXXXXX..",
      "...XXXXXX...",
    ],
  },
  {
    color: BLUE,
    rows: [
      ".....XXXXX",
      "....XXXXX.",
      "...XXXXX..",
      "..XXXXX...",
      ".XXXXXXXXX",
      "XXXXXXXXX.",
      "....XXXX..",
      "...XXXX...",
      "...XXX....",
      "..XXX.....",
      "..XX......",
      ".XX.......",
      ".X........",
    ],
  },
];
const BARS = 8;
const SPEC_H = 21;
const ICON_CX = 48.5;
const ICON_CY = 11;
const TEXT_ROW = 23;
const TEXT_ROWS = 9;

export interface MatrixPanel {
  /** Gốc ở giữa mặt đế, mặt LED hướng +Z. */
  group: Group;
  width: number;
  height: number;
  /** Độ cao tâm mặt LED so với mặt đế. */
  faceY: number;
  /** t = giây; dim 0..1 làm tối cả màn (bệ không được chọn); scroll = vị trí chữ chạy (bỏ trống = theo t). */
  update(t: number, dim: number, scroll?: number): void;
}

/** Màn LED 64 × 32 bước pitch (đơn vị cảnh), có chân đế kiểu màn để bàn và dải đèn viền dưới. */
export function buildMatrixPanel(pitch: number, layer: LayerFactory, owned: Owned): MatrixPanel {
  const p = pitch;
  const W = MX * p;
  const H = MY * p;
  const b = 1.5 * p;
  const D = 4.5 * p;
  const legH = 5 * p;
  const faceY = legH + b + H / 2;
  const group = new Group();
  const geo = <T extends Owned["geometries"][number]>(g: T) => (owned.geometries.push(g), g);
  const body = new MeshStandardMaterial({ color: "#0c0e14", roughness: 0.36, metalness: 0.7 });
  const face = new MeshStandardMaterial({ color: "#050609", roughness: 0.85, metalness: 0.1 });
  const pkg = new MeshStandardMaterial({ color: "#1d2027", roughness: 0.42, metalness: 0.15 });
  owned.materials.push(body, face, pkg);

  const box = (w: number, h: number, d: number, m: MeshStandardMaterial, x: number, y: number, z: number) => {
    const mesh = new Mesh(geo(new BoxGeometry(w, h, d)), m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  // Tủ + viền trước nhô ra một chút (che sáng như tủ LED thật) + mặt nạ đen.
  box(W + 2 * b, H + 2 * b, D, body, 0, faceY, -D / 2);
  box(W + 2 * b, b, 0.7 * p, body, 0, faceY + H / 2 + b / 2, 0.35 * p);
  box(W + 2 * b, b, 0.7 * p, body, 0, faceY - H / 2 - b / 2, 0.35 * p);
  box(b, H, 0.7 * p, body, -W / 2 - b / 2, faceY, 0.35 * p);
  box(b, H, 0.7 * p, body, W / 2 + b / 2, faceY, 0.35 * p);
  box(W, H, 0.1 * p, face, 0, faceY, 0.02 * p);
  // Chân đế: cổ sau lưng + bản đế.
  box(5 * p, legH + H / 2, 1.4 * p, body, 0, (legH + H / 2) / 2, -D - 0.7 * p);
  box(W * 0.42, 0.7 * p, 8 * p, body, 0, 0.35 * p, -D * 0.75);

  // Hạt LED (vỏ tối) — InstancedMesh: 2.048 hạt chỉ một lệnh vẽ.
  const pg = geo(new BoxGeometry(0.62 * p, 0.62 * p, 0.22 * p));
  const chips = new InstancedMesh(pg, pkg, MX * MY);
  const m4 = new Matrix4();
  const px = (i: number) => (i - (MX - 1) / 2) * p;
  const py = (j: number) => faceY + ((MY - 1) / 2 - j) * p;
  for (let j = 0; j < MY; j++) for (let i = 0; i < MX; i++) chips.setMatrixAt(j * MX + i, m4.makeTranslation(px(i), py(j), 0.13 * p));
  group.add(chips);

  const leds = layer(MX * MY, group);
  for (let j = 0; j < MY; j++)
    for (let i = 0; i < MX; i++) {
      const n = j * MX + i;
      leds.pos.set([px(i), py(j), 0.3 * p], n * 3);
      leds.size[n] = 1.05 * p;
    }
  leds.flush(true, true, true);

  // Dải đèn viền dưới mặt trước (màu thương hiệu).
  const STRIP = 96;
  const strip = layer(STRIP, group);
  for (let i = 0; i < STRIP; i++) {
    strip.pos.set([((i + 0.5) / STRIP - 0.5) * W * 0.96, faceY - H / 2 - b * 0.55, 0.75 * p], i * 3);
    strip.size[i] = 0.45 * p;
  }
  strip.flush(true, true, true);

  const msg = textBitmap("HAPPY SMART LIGHT  ✦  ARGB HSL  ✦  ", TEXT_ROWS, TEXT_ROWS);
  const peaks = new Float32Array(BARS);
  const tmp = new Color();
  const grad = new Color();
  let lastT = 0;
  const level = (k: number, t: number) =>
    clamp(0.42 + 0.3 * Math.sin(t * 3.1 + k * 1.7) + 0.2 * Math.sin(t * 7.3 + k * 2.9) + 0.12 * Math.sin(t * 11.0 + k * 0.6), 0.08, 1);
  const set = (n: number, c: Color, k: number) => {
    leds.col[n * 3] = c.r * k;
    leds.col[n * 3 + 1] = c.g * k;
    leds.col[n * 3 + 2] = c.b * k;
  };

  function update(t: number, dim: number, scroll?: number) {
    const dt = clamp(t - lastT, 0, 0.1);
    lastT = t;
    // Nền: xanh đêm rất tối để mặt màn không đen kịt.
    for (let n = 0; n < MX * MY; n++) {
      leds.col[n * 3] = 0.004;
      leds.col[n * 3 + 1] = 0.005;
      leds.col[n * 3 + 2] = 0.012;
    }
    // Trái: phổ nhạc 8 cột (hồng ở đáy → tím → xanh ở đỉnh), chấm đỉnh rơi chậm.
    for (let k = 0; k < BARS; k++) {
      const lv = level(k, t);
      peaks[k] = Math.max(lv, peaks[k] - dt * 0.45);
      const hRows = Math.round(lv * SPEC_H);
      const peakRow = Math.min(SPEC_H - 1, Math.round(peaks[k] * SPEC_H));
      for (let yy = 0; yy < SPEC_H; yy++) {
        const on = yy < hRows;
        const isPeak = yy === peakRow && !on;
        if (!on && !isPeak) continue;
        const u = yy / (SPEC_H - 1);
        if (u < 0.5) grad.copy(PINK).lerp(PURPLE, u * 2);
        else grad.copy(PURPLE).lerp(BLUE, (u - 0.5) * 2);
        if (isPeak) grad.copy(WHITE);
        const j = SPEC_H - yy;
        for (let dx = 0; dx < 3; dx++) set(j * MX + k * 4 + dx, grad, (isPeak ? 1.4 : 1.7) * dim);
      }
    }
    // Phải: hình pixel đổi mỗi 3 s (trái tim đập theo nhịp), vòng sáng chạy quanh.
    const cyc = t / 3;
    const which = Math.floor(cyc) % SPRITES.length;
    const phase = cyc - Math.floor(cyc);
    const fade = clamp(phase / 0.08) * clamp((1 - phase) / 0.08);
    const beat = which === 0 ? 0.75 + 0.5 * Math.pow(Math.max(0, Math.sin(t * 7.5)), 6) : 1;
    for (let a = 0; a < 72; a++) {
      const ang = (a / 72) * Math.PI * 2;
      const i = Math.round(ICON_CX + Math.cos(ang) * 10.5);
      const j = Math.round(ICON_CY + Math.sin(ang) * 10.5);
      const d = (((ang / (Math.PI * 2) - t * 0.3) % 1) + 1) % 1;
      palette(ang / (Math.PI * 2) + t * 0.1, tmp);
      set(j * MX + i, tmp, (0.15 + 1.3 * Math.exp(-d * 9)) * dim);
    }
    const sp = SPRITES[which];
    const sh = sp.rows.length;
    const sw = sp.rows[0].length;
    const i0 = Math.round(ICON_CX - sw / 2);
    const j0 = Math.round(ICON_CY - sh / 2 + 0.5);
    for (let r = 0; r < sh; r++)
      for (let c = 0; c < sw; c++) {
        const ch = sp.rows[r][c];
        if (ch === ".") continue;
        const n = (j0 + r) * MX + i0 + c;
        if (ch === "K") set(n, tmp.setRGB(0, 0, 0), 0);
        else set(n, ch === "W" ? WHITE : sp.color, 1.8 * beat * fade * dim);
      }
    // Dưới: chữ chạy, màu dải thương hiệu trôi theo cột.
    const off = Math.floor(scroll ?? t * 12);
    for (let j = 0; j < TEXT_ROWS; j++)
      for (let i = 0; i < MX; i++) {
        const bx = (i + off) % msg.w;
        if (!msg.bits[j * msg.w + bx]) continue;
        palette(i / MX - t * 0.15, tmp);
        set((TEXT_ROW + j) * MX + i, tmp, 1.9 * dim);
      }
    leds.flush();
    for (let i = 0; i < STRIP; i++) {
      palette(i / STRIP + t * 0.08, tmp).multiplyScalar(0.9 * (0.4 + 0.6 * dim));
      strip.col[i * 3] = tmp.r;
      strip.col[i * 3 + 1] = tmp.g;
      strip.col[i * 3 + 2] = tmp.b;
    }
    strip.flush();
  }
  update(0, 1);
  return { group, width: W + 2 * b, height: faceY + H / 2 + b, faceY, update };
}

// ---------------------------------------------------------------------------------------------------------------
// LED sáng trên thanh Super LED APA102 (GLB "thanh-led-apa102")
// ---------------------------------------------------------------------------------------------------------------

export const BAR_LEDS = 160;
/** Toạ độ LED theo KiCad (mm): LED k ở x = 10,675 + 2,6·k, y = 11,7 trên bo 430 × 23 mm. */
const BAR_W = 430;
const BAR_H = 23;

export interface BarLeds {
  layer: LedLayer;
  /** mode "flow": dải màu trôi + vệt trắng; dim 0..1. */
  update(t: number, dim: number): void;
}

/**
 * 2 × 160 điểm sáng trên hai mặt thanh LED, trong toạ độ trình xem (1 đơn vị = 10 mm, tâm bo ở gốc, mặt trước +Y)
 * — cùng hệ toạ độ với parent mà loadBoards gắn bo vào. worldScale = tỉ lệ của parent so với cảnh (cỡ điểm sáng
 * tính theo đơn vị cảnh); sizeK = cỡ điểm sáng (đơn vị trình xem).
 */
export function buildBarLeds(parent: Object3D, layer: LayerFactory, worldScale: number, sizeK = 0.4): BarLeds {
  const L = layer(BAR_LEDS * 2, parent);
  for (let s = 0; s < 2; s++)
    for (let k = 0; k < BAR_LEDS; k++) {
      const n = s * BAR_LEDS + k;
      // Mặt LED (đo từ GLB): mặt trước cao tới +0,155, mặt sau thấp tới −0,164 → điểm sáng nằm ngay trên mặt LED.
      L.pos.set([(10.675 + 2.6 * k - BAR_W / 2) / 10, s ? -0.18 : 0.172, (11.7 - BAR_H / 2) / 10], n * 3);
      // Điểm sáng to hơn thân LED 2 × 2 mm một chút, để LED sáng không lộ vỏ nhựa trắng (cảnh nhìn xa: sizeK lớn hơn).
      L.size[n] = sizeK * worldScale;
    }
  L.flush(true, true, true);
  const tmp = new Color();
  return {
    layer: L,
    update(t, dim) {
      const head = (t * 0.45) % 1.3;
      for (let k = 0; k < BAR_LEDS; k++) {
        const u = k / (BAR_LEDS - 1);
        const sp = Math.exp(-(((u - head) / 0.03) ** 2));
        palette(u * 1.3 - t * 0.35, tmp).multiplyScalar(dim).lerp(WHITE, sp * 0.5).multiplyScalar(1 + sp * 0.8);
        for (const n of [k, k + BAR_LEDS]) {
          L.col[n * 3] = tmp.r;
          L.col[n * 3 + 1] = tmp.g;
          L.col[n * 3 + 2] = tmp.b;
        }
      }
      L.flush();
    },
  };
}
