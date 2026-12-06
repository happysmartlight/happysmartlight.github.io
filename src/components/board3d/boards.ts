// Dữ liệu cho trình xem 3D (Board3DViewer). Mỗi mạch một mục: tệp GLB, kích thước và các điểm chú thích.
//
// Toạ độ trong trình xem: 1 đơn vị = 10 mm, gốc ở tâm bo, mặt trước hướng +Y.
// Tệp GLB lấy từ KiCad (kicad-cli pcb export glb) rồi qua scripts/prep_web_glb.mjs của dự án hsl-2x-pro-video:
// bản web KHÔNG chứa đường mạch / via (chỉ pad, linh kiện, chữ in, phủ hàn) để không công khai layout PCB.

export type Vec3 = [number, number, number];

export interface BoardHotspot {
  id: string;
  label: string;
  desc: string;
  at: Vec3;
  side: "top" | "bottom";
  /** Ký hiệu linh kiện trong GLB mà điểm này bám theo khi tách linh kiện. Bỏ trống = nằm trên bo. */
  part?: string;
}

/** Một phiên bản màu bo (đổi màu phủ hàn / chữ in ngay trong trình xem). */
export interface BoardVariant {
  id: string;
  label: string;
  mask: string;
  silk: string;
  /** Màu cạnh phíp; bỏ trống = giữ màu mặc định. */
  substrate?: string;
  /** Độ nhám / lớp bóng của phủ hàn (mặc định 0.42 / 0.35). Phủ đen nên nhám hơn để không ám màu đèn neon. */
  maskRoughness?: number;
  maskClearcoat?: number;
  /** Độ phản chiếu môi trường của phủ hàn (mặc định 1). Bo dài nhìn xiên dễ ám màu tấm sáng neon. */
  maskEnv?: number;
}

/** Góc nhìn thêm, có nút riêng dưới khung xem (vd soi cận đầu pad). */
export interface BoardView {
  id: string;
  label: string;
  theta: number;
  phi: number;
  /** Khoảng cách máy quay tới điểm nhìn (1 đơn vị = 10 mm). Bỏ trống = vừa cả bo. */
  distance?: number;
  /** Điểm nhìn trong toạ độ trình xem. Bỏ trống = tâm bo. */
  target?: Vec3;
}

export interface BoardConfig {
  src: string;
  /** Tâm bo trong toạ độ gốc của GLB (mét). */
  center: Vec3;
  /** Kích thước bo (mm). */
  size: { w: number; h: number; t: number };
  /** Linh kiện nhấc cao bao nhiêu khi tách (hệ số; linh kiện không ghi dùng 0.35). */
  lift: Record<string, number>;
  /** Linh kiện là đèn báo nguồn (thấu kính của nó sẽ phát sáng). */
  powerLed?: string;
  /** Màu đèn báo nguồn khi sáng (mặc định xanh lá). */
  powerLedColor?: string;
  /** Lớp Tailwind cho tỉ lệ khung xem (mặc định aspect-[4/3]). */
  frameClass?: string;
  /** Tự xoay khi chưa chạm vào (mặc định có). */
  autoRotate?: boolean;
  /** Có nút Tách linh kiện (mặc định có). */
  explode?: boolean;
  /** Màu trắng trên linh kiện là nhựa (thân LED), không phải kim loại. */
  whitePlastic?: boolean;
  /** Hệ số độ sáng 4 đèn viền neon (mặc định 1). Bo dài nhìn xiên bị ám màu neon ở đầu xa. */
  rimLight?: number;
  /** Bề mặt pad (mặc định #f3cf74, metalness 0.7, roughness 0.42). */
  padFinish?: { color: string; metalness: number; roughness: number };
  /** Tỉ lệ khung mà distance của hero / views được canh theo; khung hẹp hơn (điện thoại dọc, toàn màn hình) thì lùi máy quay theo tỉ lệ. */
  viewAspect?: number;
  /** Góc nhìn ban đầu riêng của bo (mặc định theta -0.55, phi 0.95, vừa cả bo, nhìn vào tâm). */
  hero?: Omit<BoardView, "id" | "label">;
  views?: BoardView[];
  /** Các phiên bản màu; mục đầu tiên là mặc định. */
  variants?: BoardVariant[];
  hotspots: BoardHotspot[];
}

const HSL2X = { w: 37.55, h: 20.05, t: 1.6 };
/** Khung bao Edge.Cuts của HSL 4X (tính cả nét vẽ) để khớp toạ độ KiCad; bo thật 41,6 × 29,6 mm. */
const HSL4X = { w: 41.8, h: 29.9, t: 1.6 };

/** Điểm trên bo tính bằng mm từ góc trên-trái (nhìn từ mặt trước), đúng toạ độ KiCad. */
const mmOf = (size: { w: number; h: number; t: number }) =>
  (x: number, y: number, side: "top" | "bottom" = "top", lift = 0): Vec3 => [
    (x - size.w / 2) / 10,
    (side === "top" ? 1 : -1) * (size.t / 20 + lift),
    (y - size.h / 2) / 10,
  ];
const mm = mmOf(HSL2X);
const mm4 = mmOf(HSL4X);

/**
 * HSL 2X PRO 1S r2.1 (bản pin Li-ion 1S). Khung bao tính cả ăng-ten của module: phíp 57,9 × 20 mm
 * (KiCad x 78,4..136,3), module nhô thêm 6 mm tới x 142,31. Toạ độ mm tính từ góc trên-trái của phíp (78,4 ; 51,6).
 */
const HSL2X_1S = { w: 63.91, h: 20, t: 1.6 };
const mm1s = mmOf(HSL2X_1S);

/** Thanh LED hai mặt 430 × 23 mm (dự án KiCad Thanh_poi_SK9822_EC20_C2909059, bản v2). */
const BAR = { w: 430, h: 23, t: 1.6 };
const mmBar = mmOf(BAR);
/** Tâm cụm 4 pad đấu dây (cùng vị trí ở hai mặt). */
const BAR_PADS = { x: 5.355, y: 12.145 };

export const BOARDS: Record<string, BoardConfig> = {
  "hsl2x-pro": {
    src: "/models/hsl2x-pro.glb",
    center: [0.118055, 0.0008, 0.0616],
    size: HSL2X,
    lift: { U4: 1.5, J1: 1.05, U14: 0.8, U3: 0.7, U5: 0.9, D1: 0.7, BOOT: 0.6, BTN: 0.6, RST: 0.6 },
    powerLed: "LED_POWER",
    hotspots: [
      { id: "mcu", label: "ESP32-S3", desc: "Vi điều khiển 2 nhân 240 MHz, WiFi 2,4 GHz, Flash 8 MB, PSRAM 8 MB.", at: [0.83, 0.5, -0.1], side: "top", part: "U4" },
      { id: "ant", label: "Cổng ăng-ten IPEX", desc: "Cắm ăng-ten rời 2,4 GHz vào đây.", at: [1.553, 0.42, 0.618], side: "top", part: "U4" },
      { id: "usb", label: "USB Type-C", desc: "Cấp nguồn 5 V và nạp firmware.", at: [-0.88, 0.34, 0.75], side: "top", part: "J1" },
      { id: "5v", label: "+5V", desc: "Điểm hàn nguồn vào 5 V.", at: mm(2.62, 6.62), side: "top" },
      { id: "p15", label: "P15", desc: "Cổng LED 1: chân dữ liệu (DATA), tín hiệu ra mức 5 V.", at: mm(2.62, 10.62), side: "top" },
      { id: "p16", label: "P16", desc: "Cổng LED 2. Với LED 2 dây tín hiệu (SK9822, APA102) đây là chân xung nhịp (CLK).", at: mm(2.62, 14.38), side: "top" },
      { id: "gnd", label: "GND", desc: "Điểm hàn mát chung.", at: mm(2.62, 17.88), side: "top" },
      { id: "led", label: "LED_POWER", desc: "Đèn báo nguồn, sáng khi mạch có điện.", at: mm(18.35, 9.58, "bottom", 0.06), side: "bottom", part: "LED_POWER" },
      { id: "btn", label: "Nút BTN", desc: "Nút chức năng, tự gán theo kiểu nhấn: nhấn ngắn, nhấn giữ, nhấn đôi.", at: mm(29.12, 14.62, "bottom", 0.2), side: "bottom", part: "BTN" },
      { id: "rst", label: "Nút RST", desc: "Khởi động lại mạch.", at: mm(32.62, 14.62, "bottom", 0.2), side: "bottom", part: "RST" },
      { id: "btnpad", label: "BTN / GND_BTN", desc: "Hai điểm hàn nút nhấn rời, chung tín hiệu với nút BTN trên mạch.", at: mm(22.92, 6.63, "bottom", 0.02), side: "bottom" },
    ],
  },
  // HSL 2X PRO 1S r2.1: bản chạy pin Li-ion 1S, nhúng trong bài /post-news/hsl-2x-pro-1s-pin-li-ion-sac-type-c/ (chưa có trang sản phẩm).
  // GLB: scripts/hsl2x-pro-1s (make_render_board.py -> kicad-cli pcb export glb chỉ pad + chữ in + phủ hàn -> prep_glb.mjs).
  // Chú thích lấy từ netlist và chữ in của bản r2.1-rc1; chưa ghi gì về firmware bản pin (lúc làm chưa có).
  "hsl2x-pro-1s": {
    src: "/models/hsl2x-pro-1s.glb",
    center: [0.110355, 0.0008, 0.0616],
    size: HSL2X_1S,
    lift: { U4: 1.5, J1: 1.05, F2: 0.9, Q10: 0.8, Q1: 0.8, U15: 0.8, U14: 0.8, U5: 0.9, U3: 0.7, D1: 0.7, BOOT1: 0.6, BTN1: 0.6, RST1: 0.6 },
    frameClass: "aspect-[16/10]",
    viewAspect: 1.6,
    // Nhìn từ phía đầu ăng-ten, cổng Type-C quay về người xem.
    hero: { theta: 0.5, phi: 0.95 },
    views: [
      { id: "usb", label: "Cổng sạc Type-C", theta: 0.12, phi: 1.12, distance: 4.6, target: mm1s(30.85, 15) },
      { id: "ant", label: "Ăng-ten", theta: 1.0, phi: 0.85, distance: 5, target: mm1s(56, 10) },
    ],
    hotspots: [
      { id: "mcu", label: "ESP32-S3", desc: "Vi điều khiển 2 nhân 240 MHz, WiFi 2,4 GHz, Flash 16 MB, PSRAM 8 MB.", at: mm1s(47, 10, "top", 0.33), side: "top", part: "U4" },
      { id: "ant", label: "Ăng-ten PCB", desc: "Ăng-ten WiFi 2,4 GHz in liền trên module, không cần gắn ăng-ten rời. Phần này nhô ra ngoài mép bo 6 mm.", at: mm1s(60.9, 10, "top", 0.1), side: "top", part: "U4" },
      { id: "usb", label: "USB Type-C", desc: "Cắm để sạc pin 1S và nạp firmware.", at: mm1s(30.85, 18, "top", 0.26), side: "top", part: "J1" },
      { id: "batp", label: "BAT+", desc: "Điểm hàn cực dương của pin Li-ion 1S. Có ở cả hai mặt bo.", at: mm1s(22.2, 3), side: "top" },
      { id: "batn", label: "BAT-", desc: "Điểm hàn cực âm của pin. Có ở cả hai mặt bo.", at: mm1s(23.05, 17), side: "top" },
      { id: "fuse", label: "Cầu chì 15 A", desc: "Nằm trên đường cấp nguồn ra LED+, đứt để ngắt dòng khi chập.", at: mm1s(7.8, 3, "top", 0.22), side: "top", part: "F2" },
      { id: "ledp", label: "LED+", desc: "Cực dương cấp cho thanh LED, lấy điện áp pin 1S qua cầu chì 15 A. Tắt nguồn thì đường này bị ngắt.", at: mm1s(2.2, 3), side: "top" },
      { id: "dat", label: "DAT", desc: "Chân dữ liệu của LED 2 dây (APA102, SK9822), cổng P15. Tín hiệu ra cùng mức với LED+ (điện áp pin), không phải 5 V.", at: mm1s(2.2, 8), side: "top" },
      { id: "clk", label: "CLK", desc: "Chân xung nhịp của LED 2 dây, cổng P16. Tín hiệu ra cùng mức với LED+ (điện áp pin), không phải 5 V.", at: mm1s(2.2, 12), side: "top" },
      { id: "gnd", label: "GND", desc: "Cực âm cấp cho thanh LED.", at: mm1s(2.2, 17), side: "top" },
      { id: "btn", label: "Nút BTN (nguồn)", desc: "Nhấn để bật mạch. Giữ lâu để tắt hẳn: mạch và LED được ngắt khỏi pin.", at: mm1s(50, 14.6, "bottom", 0.2), side: "bottom", part: "BTN1" },
      { id: "btnpad", label: "BTN / GND_BTN", desc: "Hai điểm hàn nút nguồn rời, chung tín hiệu với nút BTN trên mạch.", at: mm1s(43.8, 6.6, "bottom", 0.02), side: "bottom" },
      { id: "chg", label: "Đèn CHG", desc: "Đèn báo sạc, sáng khi pin đang được sạc.", at: mm1s(38.93, 9.6, "bottom", 0.06), side: "bottom", part: "D2" },
      { id: "rst", label: "Nút RST", desc: "Khởi động lại mạch.", at: mm1s(53.5, 14.6, "bottom", 0.2), side: "bottom", part: "RST1" },
      { id: "boot", label: "Nút BOOT", desc: "Đưa chip vào chế độ nạp firmware qua USB.", at: mm1s(41.6, 14.1, "bottom", 0.2), side: "bottom", part: "BOOT1" },
      { id: "batpB", label: "BAT+ mặt sau", desc: "Nối thẳng với BAT+ mặt trước: hàn pin ở mặt nào cũng được.", at: mm1s(22.2, 3, "bottom", 0.02), side: "bottom" },
      { id: "batnB", label: "BAT- mặt sau", desc: "Nối thẳng với BAT- mặt trước.", at: mm1s(23.05, 17, "bottom", 0.02), side: "bottom" },
    ],
  },
  // HSL 4X = bo ARGB IPEX V2.0. Hàng chân TTL có trên mô hình nhưng không chú thích (theo yêu cầu của chủ sản phẩm).
  "hsl4x": {
    src: "/models/hsl4x.glb",
    center: [0.0952, 0.0008, 0.09985],
    size: HSL4X,
    lift: { U4: 1.5, J1: 1.05, U14: 0.8, U15: 0.8, U3: 0.7, U5: 0.9, D1: 0.7, BOOT1: 0.6, BTN1: 0.6, RST1: 0.6, TTL1: 0.9 },
    powerLed: "D2",
    powerLedColor: "#ff4433",
    hotspots: [
      { id: "mcu", label: "ESP32-S3", desc: "Vi điều khiển 2 nhân 240 MHz, WiFi 2,4 GHz, Flash 8 MB, PSRAM 8 MB.", at: [0.705, 0.5, 0.4], side: "top", part: "U4" },
      { id: "ant", label: "Cổng ăng-ten IPEX", desc: "Cắm ăng-ten rời 2,4 GHz vào đây.", at: [1.3, 0.42, -0.16], side: "top", part: "U4" },
      { id: "usb", label: "USB Type-C", desc: "Cấp nguồn 5 V và nạp firmware.", at: [0.78, 0.34, -1.2], side: "top", part: "J1" },
      { id: "5v", label: "+5V", desc: "Điểm hàn nguồn 5 V. Không đưa điện áp cao hơn 5 V vào đây.", at: mm4(5.75, 15.81), side: "top" },
      { id: "p17", label: "P17", desc: "Cổng LED 3: chân dữ liệu (DATA), tín hiệu ra mức 5 V.", at: mm4(5.75, 19.78), side: "top" },
      { id: "p18", label: "P18", desc: "Cổng LED 4. Với LED 2 dây tín hiệu (SK9822, APA102) đây là chân xung nhịp (CLK) của cặp P17 + P18.", at: mm4(5.75, 23.75), side: "top" },
      { id: "gnd", label: "GND", desc: "Điểm hàn mát chung.", at: mm4(5.75, 27.72), side: "top" },
      { id: "btn", label: "Nút BTN", desc: "Nút chức năng, tự gán theo kiểu nhấn: nhấn ngắn, nhấn giữ, nhấn đôi.", at: mm4(11.3, 27.1, "top", 0.2), side: "top", part: "BTN1" },
      { id: "rst", label: "Nút RST", desc: "Khởi động lại mạch.", at: mm4(9.9, 10.9, "top", 0.2), side: "top", part: "RST1" },
      { id: "led", label: "Đèn nguồn", desc: "Đèn báo nguồn, sáng khi mạch có điện.", at: mm4(7.9, 5.5, "top", 0.06), side: "top", part: "D2" },
      { id: "hole", label: "Lỗ bắt vít", desc: "Lỗ bắt vít M2 để gắn cố định mạch.", at: mm4(2.7, 2.7, "top", 0.02), side: "top" },
      { id: "p15", label: "P15", desc: "Cổng LED 1: chân dữ liệu (DATA), tín hiệu ra mức 5 V.", at: mm4(5.75, 19.78, "bottom", 0.02), side: "bottom" },
      { id: "p16", label: "P16", desc: "Cổng LED 2. Với LED 2 dây tín hiệu (SK9822, APA102) đây là chân xung nhịp (CLK) của cặp P15 + P16.", at: mm4(5.75, 23.75, "bottom", 0.02), side: "bottom" },
      { id: "pwr", label: "+5V nguồn", desc: "Điểm hàn nguồn 5 V cỡ lớn ở mặt sau, cùng mạch với điểm +5V ở cạnh bo.", at: mm4(19.8, 4.3, "bottom", 0.02), side: "bottom" },
      { id: "pgnd", label: "GND nguồn", desc: "Điểm hàn mát cỡ lớn ở mặt sau.", at: mm4(37.7, 4.3, "bottom", 0.02), side: "bottom" },
    ],
  },
  // Thanh LED hai mặt 2 × 160 Super LED APA102. GLB xuất bằng kicad-cli pcb export glb CHỈ với
  // --include-pads --include-silkscreen --include-soldermask (không có đường mạch, vùng đồng, via),
  // rồi gộp lưới + instancing + Meshopt: 320 LED + 320 tụ còn khoảng 11 lệnh vẽ.
  "thanh-led-apa102": {
    src: "/models/thanh-led-apa102.glb",
    center: [0.234325, 0.0008, 0.0319],
    size: BAR,
    lift: {},
    frameClass: "aspect-[16/10]",
    viewAspect: 1.6,
    autoRotate: false,
    explode: false,
    whitePlastic: true,
    rimLight: 0.3,
    // Pad mạ vàng ENIG là điểm bán hàng chính: sáng và vàng hơn mặc định.
    padFinish: { color: "#ffcf5c", metalness: 0.45, roughness: 0.32 },
    // Nhìn từ phía đầu pad, thanh chạy xa dần về bên phải (giống ảnh banner).
    hero: { theta: -0.45, phi: 0.96, distance: 19, target: mmBar(55, 11.5) },
    views: [
      { id: "padTop", label: "Đầu pad mặt trước", theta: -0.32, phi: 0.62, distance: 6.2, target: mmBar(24, 11.5) },
      { id: "padBottom", label: "Đầu pad mặt sau", theta: Math.PI + 0.32, phi: Math.PI - 0.62, distance: 6.2, target: mmBar(12, 12.5, "bottom") },
    ],
    variants: [
      { id: "black", label: "PCB Đen", mask: "#16171a", silk: "#f2f2ee", substrate: "#34322b", maskRoughness: 0.62, maskClearcoat: 0.08, maskEnv: 0.25 },
      { id: "white", label: "PCB Trắng", mask: "#f4f3ee", silk: "#0b0b0d", substrate: "#e9e6da", maskEnv: 0.6 },
    ],
    hotspots: [
      { id: "pads", label: "Pad đấu dây", desc: "4 pad mạ vàng, từ trên xuống: +5V, DIN (dữ liệu), CIN (xung nhịp), GND. Tên in ngay cạnh từng pad.", at: mmBar(BAR_PADS.x, BAR_PADS.y), side: "top" },
      { id: "led", label: "Super LED APA102", desc: "160 LED mỗi mặt, đặt cách nhau 2,6 mm. LED nhận màu qua 2 dây: dữ liệu (DIN) và xung nhịp (CIN).", at: mmBar(114.675, 11.7, "top", 0.075), side: "top" },
      { id: "cap", label: "Tụ 100nF", desc: "Mỗi LED có một tụ lọc nguồn 100nF đặt sát bên.", at: mmBar(270.675, 15.26, "top", 0.08), side: "top" },
      { id: "padsB", label: "Pad mặt sau", desc: "Cùng thứ tự +5V, DIN, CIN, GND và trùng vị trí với pad mặt trước, hai mặt nối thẳng với nhau: hàn dây ở mặt nào cũng được.", at: mmBar(BAR_PADS.x, BAR_PADS.y, "bottom"), side: "bottom" },
      { id: "ledB", label: "LED mặt sau", desc: "160 LED mặt sau nối song song với mặt trước, nên hai mặt luôn hiện cùng một hình.", at: mmBar(166.675, 11.7, "bottom", 0.08), side: "bottom" },
    ],
  },
};
