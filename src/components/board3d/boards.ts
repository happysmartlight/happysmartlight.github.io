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
};
