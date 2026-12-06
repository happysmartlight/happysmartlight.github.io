import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Head } from "vite-react-ssg";
import { Antenna, ArrowRight, BatteryCharging, BatteryWarning, Check, CircuitBoard, Gauge, Loader2, Minus, Plane, Power, Rows3, ShieldCheck, Usb, Zap } from "lucide-react";
import ArticleLayout, { SectionHeading, InfoCard, FeatureCard, ArtQuote, Callout } from "../ArticleLayout";
import ArticleImageGallery from "../ArticleImageGallery";

// three.js chỉ được nạp qua lazy() (xem AI_CLAUDE.md, mục 6).
const Board3DViewer = lazy(() => import("../board3d/Board3DViewer"));

const SITE = "https://happysmartlight.com";
const PAGE_PATH = "/post-news/hsl-2x-pro-1s-pin-li-ion-sac-type-c/";
const IMG = "/img/post-news/hsl2x-pro-1s";
const BANNER = `${IMG}/banner.webp`;
const TITLE = "HSL 2X Pro 1S Sắp Ra Mắt Quý 1/2027: Mạch Điều Khiển LED Chạy Pin Li-ion 1S, Sạc Type-C, Ăng-ten Liền Mạch";
const DESCRIPTION =
  "HSL 2X Pro 1S ra mắt quý 1/2027: hàn một cell pin Li-ion 1S vào là dùng, sạc qua cổng Type-C, ăng-ten liền mạch, nút nguồn tắt hẳn mạch và LED, bảo vệ pin nhiều lớp, báo phần trăm pin. Giá dự kiến 1.800.000 VND đã gồm VAT. Có bảng so sánh ưu nhược điểm với 2X Pro và mô hình 3D xoay được ngay trên trang.";
const PRICE = "1.800.000 VND";

const VIEWER_CHIP = "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40";
const ICON = "w-4 h-4 text-emerald-400 shrink-0";

// Thông tin phần cứng lấy từ bản thiết kế r2.1-rc1 (netlist, BOM, chữ in trên bo).
// Phần báo pin là tính năng của firmware mới cho mạch 1S, ghi theo thông tin của chủ sản phẩm.
const FEATURES = [
  {
    icon: <BatteryCharging className={ICON} />,
    title: "Hàn pin 1S là chạy",
    desc: "Pad BAT+ / BAT- cỡ lớn có ở cả hai mặt bo. Hàn một cell pin 1S (3,7 V) vào là dùng, không cần mạch sạc hay mạch bảo vệ rời.",
  },
  {
    icon: <Usb className={ICON} />,
    title: "Sạc tích hợp qua cổng Type-C",
    desc: "Cắm cáp Type-C là sạc: IC sạc nằm ngay trên bo, đèn CHG sáng khi đang sạc. Cổng này cũng dùng để nạp firmware.",
  },
  {
    icon: <Power className={ICON} />,
    title: "Nút nguồn thông minh",
    desc: "Một nút để bật và tắt. Khi tắt, mạch và đường cấp LED được ngắt hẳn khỏi pin, nên cất lâu pin gần như không hao.",
  },
  {
    icon: <Antenna className={ICON} />,
    title: "Ăng-ten liền mạch, gọn gàng",
    desc: "Ăng-ten WiFi in sẵn trên module ESP32-S3. Không còn dây ăng-ten rời phải gắn và giữ chỗ trong đạo cụ.",
  },
  {
    icon: <ShieldCheck className={ICON} />,
    title: "Bảo vệ nhiều lớp",
    desc: "Chống sạc quá áp, xả cạn, quá dòng, ngắn mạch và hàn ngược cực pin. Thêm một cầu chì 15 A trên đường cấp LED.",
  },
  {
    icon: <Gauge className={ICON} />,
    title: "Báo phần trăm pin",
    desc: "Firmware mới cho mạch 1S báo mức pin ngay trên thanh LED lúc khởi động (xanh lá, vàng cam hoặc đỏ), hiện phần trăm pin trên ứng dụng và tool, cảnh báo khi pin sắp hết.",
  },
];

// Cách báo pin trên thanh LED lúc khởi động: ghi theo mô tả của chủ sản phẩm (2026-12-06). Firmware mới sẽ làm theo đúng bảng này.
const BATTERY_LEVELS = [
  { range: "Trên 70%", color: "Xanh lá, nháy", dot: "bg-emerald-400", leds: "Số LED sáng theo phần trăm pin: pin 85% thì sáng 85% số LED đã cấu hình." },
  { range: "30% đến 70%", color: "Vàng cam", dot: "bg-amber-400", leds: "Số LED sáng theo phần trăm pin: pin 50% thì sáng một nửa số LED đã cấu hình." },
  { range: "Dưới 30%", color: "Đỏ, nháy", dot: "bg-red-500", leds: "Số LED sáng theo phần trăm pin, tối thiểu 10% số LED để vẫn dễ thấy." },
];

// So sánh với 2X Pro đang bán. Số liệu 2X Pro lấy từ trang sản phẩm (ProductDetailsPage.tsx, mục "hsl2x-pro"): sửa ở đó thì sửa cả ở đây.
// Không ghi giá 2X Pro bằng số vì giá khuyến mãi thay đổi. Nhắc Ultra Power HSL thì luôn kèm nhắc tản nhiệt (AI_CLAUDE.md, mục 6).
const COMPARE = [
  {
    label: "Nguồn cấp",
    pro: "DC 5V từ nguồn ngoài, qua cổng Type-C hoặc pad +5V / GND",
    s1: "Một cell pin 1S hàn thẳng vào bo, sạc qua cổng Type-C",
  },
  {
    label: "Số LED tối đa",
    pro: "Tới 2.048 LED (2 cổng × 1.024), hoặc 4.096 LED ở chế độ Ultra Power HSL (cần tản nhiệt cho chip)",
    s1: "Giới hạn theo công suất của pin 1S và cầu chì 15 A: không chạy mức 2.048 / 4.096 LED",
  },
  {
    label: "Ngõ ra LED",
    pro: "2 cổng độc lập P15, P16, tín hiệu 5V: LED 1 dây (WS2812B, WS2811, SK6812) hoặc LED 2 dây (SK9822)",
    s1: "Pad DAT + CLK cho LED 2 dây (APA102, SK9822); nguồn LED và mức tín hiệu đều theo điện áp pin 1S, khoảng 3–4,2 V",
  },
  {
    label: "Pin và sạc",
    pro: "Không có mạch sạc trên bo: tự gắn pin, mạch sạc và mạch bảo vệ rời",
    s1: "Mạch sạc, mạch bảo vệ pin và chống ngược cực có sẵn trên bo",
  },
  {
    label: "Tắt nguồn",
    pro: "Không có mạch ngắt nguồn trên bo: ngắt bằng công tắc hoặc rút nguồn ngoài",
    s1: "Nút nguồn ngắt hẳn mạch và LED khỏi pin",
  },
  {
    label: "Báo pin",
    pro: "Không có",
    s1: "Thanh LED báo mức pin lúc khởi động, phần trăm pin trên ứng dụng và tool, cảnh báo pin sắp hết (firmware mới)",
  },
  {
    label: "Ăng-ten",
    pro: "Ăng-ten rời cổng IPEX, tầm xa, đặt được ở chỗ thoáng sóng ngoài vỏ đạo cụ",
    s1: "Ăng-ten PCB liền module, không phải gắn thêm gì",
  },
  { label: "Bộ nhớ", pro: "Flash 8 MB, PSRAM 8 MB", s1: "Flash 16 MB, PSRAM 8 MB" },
  { label: "Kích thước bo", pro: "37,5 × 20 mm", s1: "57,9 × 20 mm (63,9 mm tính cả ăng-ten)" },
  { label: "Giá", pro: "Thấp hơn, xem giá hiện tại ở trang sản phẩm", s1: `${PRICE} dự kiến (đã gồm VAT)` },
  { label: "Tình trạng", pro: "Đang bán", s1: "Ra mắt quý 1/2027" },
];

const VERDICTS = [
  {
    name: "2X Pro",
    nameClass: "text-neon-blue-bright",
    pros: [
      "Không bị giới hạn bởi pin: nguồn 5V ngoài đủ lớn là chạy tới 2.048 LED, hoặc 4.096 LED ở chế độ Ultra Power HSL (nhớ tản nhiệt cho chip).",
      "Giá thấp hơn.",
      "Hai cổng LED độc lập, dùng được nhiều loại LED 1 dây lẫn 2 dây.",
      "Bo ngắn hơn, ăng-ten rời đặt được ở chỗ thoáng sóng.",
    ],
    cons: [
      "Cần nguồn 5V ngoài. Muốn chạy pin phải tự thêm pin, mạch sạc và mạch bảo vệ.",
      "Không có nút nguồn ngắt pin và không có báo pin.",
      "Phải gắn và giữ chỗ cho ăng-ten rời trong đạo cụ.",
    ],
  },
  {
    name: "2X Pro 1S",
    nameClass: "text-emerald-400",
    pros: [
      "Mọi thứ cho đạo cụ chạy pin nằm sẵn trên một bo: sạc Type-C, bảo vệ pin, nút nguồn, đo pin.",
      "Hợp đạo cụ nhỏ gọn: không ăng-ten rời, không mạch sạc rời, ít mối hàn dây hơn.",
      "Các lớp an toàn do HSL thiết kế sẵn: quá áp, xả cạn, quá dòng, ngắn mạch, ngược cực, cầu chì.",
      "Báo mức pin ngay trên thanh LED và phần trăm pin trên ứng dụng; tắt là ngắt hẳn nên cất lâu pin gần như không hao.",
    ],
    cons: [
      "Giá cao hơn.",
      "Công suất giới hạn theo pin: nguồn LED lấy từ một cell 1S nên không chạy được mức tối đa 2.048 LED hay 4.096 LED của chế độ Ultra Power HSL.",
      "Thời gian dùng phụ thuộc dung lượng pin, hết pin phải sạc.",
      "Bo dài hơn 2X Pro khoảng 20 mm (26 mm tính cả ăng-ten), và đầu ăng-ten cần để thoáng, không bọc kim loại.",
    ],
  },
];

const PROTECTION = [
  { label: "Sạc quá áp", value: "Mạch bảo vệ ngắt đường sạc khi điện áp cell vượt ngưỡng an toàn." },
  { label: "Xả cạn", value: "Ngắt tải khi pin xuống quá thấp, tránh làm hỏng cell." },
  { label: "Quá dòng, ngắn mạch", value: "Ngắt khi dòng xả vượt ngưỡng hoặc khi đầu ra bị chập." },
  { label: "Hàn ngược cực pin", value: "MOSFET chống ngược cực chặn dòng nếu lỡ hàn nhầm BAT+ và BAT-." },
  { label: "Cầu chì 15 A", value: "Nằm trên đường cấp LED+, đứt để cắt dòng khi dây hoặc thanh LED bị chập." },
  { label: "Cổng Type-C", value: "Cầu chì tự phục hồi 2 A và IC chống tĩnh điện trên đường USB." },
];

const SPECS = [
  { label: "Kích thước", value: "57,9 × 20 mm, dài 63,9 mm tính cả ăng-ten, bo dày 1,6 mm" },
  { label: "Bản mạch", value: "4 lớp" },
  { label: "Vi điều khiển", value: "ESP32-S3 (module ESP32-S3-WROOM-1-N16R8), 2 nhân 240 MHz, WiFi 2,4 GHz" },
  { label: "Bộ nhớ", value: "Flash 16 MB, PSRAM 8 MB" },
  { label: "Ăng-ten", value: "Ăng-ten PCB liền trên module, không dùng ăng-ten rời" },
  { label: "Pin", value: "1 cell Li-ion / Li-poly 1S (3,7 V danh định, sạc đầy 4,2 V), hàn vào pad BAT+ / BAT-" },
  { label: "Sạc", value: "Cổng USB Type-C, IC sạc trên bo, dòng sạc khoảng 580 mA, đèn CHG báo đang sạc" },
  { label: "Ngõ ra LED", value: "2 dây DAT (P15) + CLK (P16) cho LED APA102 / SK9822; IC đệm đưa tín hiệu lên cùng mức với nguồn LED (điện áp pin)" },
  { label: "Nguồn LED", value: "Pad LED+ cấp điện áp pin 1S qua cầu chì 15 A, ngắt khi tắt nguồn" },
  { label: "Nút nhấn", value: "BTN (nguồn), RST, BOOT; có pad BTN / GND_BTN để hàn nút nguồn rời" },
  { label: "Bảo vệ", value: "Quá áp sạc, xả cạn, quá dòng, ngắn mạch, ngược cực pin; cầu chì LED 15 A; cầu chì 2 A và chống tĩnh điện ở cổng USB" },
  { label: "Giá dự kiến", value: `${PRICE} (đã gồm VAT)` },
  { label: "Ra mắt", value: "Dự kiến quý 1/2027" },
];

const WIRING = [
  { pad: "BAT+", to: "Cực dương pin 1S", note: "Có ở cả hai mặt bo, hàn mặt nào cũng được." },
  { pad: "BAT-", to: "Cực âm pin 1S", note: "Có ở cả hai mặt bo." },
  { pad: "LED+", to: "+5V của thanh LED", note: "Cấp bằng điện áp pin 1S, đi qua cầu chì 15 A." },
  { pad: "DAT", to: "DIN của thanh LED", note: "Dây dữ liệu, cổng P15. Tín hiệu cùng mức với LED+." },
  { pad: "CLK", to: "CIN của thanh LED", note: "Dây xung nhịp, cổng P16. Tín hiệu cùng mức với LED+." },
  { pad: "GND", to: "GND của thanh LED", note: "Mát chung." },
  { pad: "BTN", to: "Nút nhấn rời (tuỳ chọn)", note: "Hàn nút giữa BTN và GND_BTN để đưa nút nguồn ra vỏ đạo cụ." },
];

const IMAGES = [
  { src: `${IMG}/mat-tren-phoi-canh.webp`, alt: "Mạch HSL 2X Pro 1S nhìn phối cảnh mặt trên: module ESP32-S3 ăng-ten PCB, cổng USB Type-C, pad BAT+ BAT-", caption: "Mặt trên: ăng-ten, cổng Type-C, pad pin" },
  { src: `${IMG}/mat-duoi-phoi-canh.webp`, alt: "Mạch HSL 2X Pro 1S nhìn phối cảnh mặt dưới: nút BTN, RST, BOOT và đèn CHG", caption: "Mặt dưới: nút nguồn, đèn sạc" },
  { src: `${IMG}/mat-tren.webp`, alt: "Mặt trên mạch HSL 2X Pro 1S nhìn thẳng, pad LED+, DAT, CLK, GND ở đầu bo", caption: "Mặt trên, nhìn thẳng" },
  { src: `${IMG}/mat-duoi.webp`, alt: "Mặt dưới mạch HSL 2X Pro 1S nhìn thẳng, pad BAT+ BAT- và pad BTN, GND_BTN", caption: "Mặt dưới, nhìn thẳng" },
];

const PRODUCT_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "HSL 2X Pro 1S (mạch điều khiển LED chạy pin Li-ion 1S)",
  description: DESCRIPTION,
  image: [`${SITE}${BANNER}`, `${SITE}${IMG}/mat-tren-phoi-canh.webp`, `${SITE}${IMG}/mat-duoi-phoi-canh.webp`],
  brand: { "@type": "Brand", name: "Happy Smart Light" },
  url: `${SITE}${PAGE_PATH}`,
};

/** Chỉ nạp three.js + mô hình khi khung xem sắp lọt vào màn hình. */
function LazyBoardViewer() {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setShow(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const placeholder = (
    <div className="w-full aspect-[16/10] mt-2 rounded-2xl border border-white/5 flex flex-col items-center justify-center gap-2.5 text-[10px] font-mono text-slate-300 bg-slate-950/60" role="status">
      <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
      <span>Đang tải trình xem 3D…</span>
    </div>
  );

  return (
    <div ref={ref}>
      {show ? (
        <Suspense fallback={placeholder}>
          <Board3DViewer
            board="hsl2x-pro-1s"
            name="mạch HSL 2X Pro 1S"
            fallbackImage={`${IMG}/mat-tren-phoi-canh.webp`}
            fallbackNote="Thiết bị này chưa hiển thị được mô hình 3D. Bạn xem ảnh mạch ở phần dưới nhé."
            activeChipClass={VIEWER_CHIP}
          />
        </Suspense>
      ) : (
        placeholder
      )}
    </div>
  );
}

function SpecRows({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <div className="rounded-xl border border-white/10 overflow-hidden divide-y divide-white/5">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 p-3 bg-slate-900/30">
          <span className="text-[11px] font-mono text-emerald-400 font-bold uppercase tracking-wide sm:w-44 shrink-0">{row.label}</span>
          <span className="text-xs text-slate-300">{row.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function ArticleHsl2xPro1s() {
  return (
    <ArticleLayout
      title={TITLE}
      metaTitle="HSL 2X Pro 1S: Mạch Điều Khiển LED Chạy Pin 1S, Sạc Type-C | Happy Smart Light"
      description={DESCRIPTION}
      eyebrow="HAPPY SMART LIGHT — SẮP RA MẮT QUÝ 1/2027"
      bannerImg={BANNER}
      accent="emerald"
      path={PAGE_PATH}
      backPath="/post-news/"
      backLabel="TIN TỨC"
    >
      <Head>
        <script type="application/ld+json">{JSON.stringify(PRODUCT_JSON_LD)}</script>
      </Head>

      <Callout icon={<CircuitBoard className="w-5 h-5 text-emerald-400" />}>
        <p>
          <strong className="text-white">HSL 2X Pro 1S</strong> là bản chạy pin của mạch{" "}
          <Link to="/san-pham/hsl2x-pro/" className="text-emerald-400 hover:underline">
            ARGB HSL Controller 2X Pro
          </Link>
          , làm cho{" "}
          <Link to="/post-news/dao-cu-poi-led-happy-smart-light/" className="text-emerald-400 hover:underline">
            đạo cụ POI
          </Link>{" "}
          và các đạo cụ LED cầm tay. Bạn hàn <strong className="text-white">một cell pin Li-ion 1S</strong> vào hai pad BAT+ / BAT- là dùng
          được: mạch sạc qua cổng Type-C, mạch bảo vệ pin và nút nguồn đã nằm sẵn trên bo. Sản phẩm dự kiến ra mắt{" "}
          <strong className="text-emerald-400">quý 1/2027</strong>, giá dự kiến <strong className="text-white">{PRICE}</strong> (đã gồm VAT).
        </p>
      </Callout>

      <section className="space-y-3">
        <SectionHeading accent="emerald">Xem Mạch Ở Dạng 3D</SectionHeading>
        <p className="text-xs text-slate-400">
          Kéo để xoay, cuộn chuột hoặc chụm hai ngón để phóng to. Bấm <strong className="text-slate-200">Mặt sau</strong> để xem nút nguồn và
          đèn sạc, bấm <strong className="text-slate-200">Cổng sạc Type-C</strong> hoặc <strong className="text-slate-200">Ăng-ten</strong> để
          soi cận, bấm <strong className="text-slate-200">Tách linh kiện</strong> để nhấc linh kiện khỏi bo. Chạm vào các điểm sáng trên mạch
          để xem chú thích.
        </p>
        <LazyBoardViewer />
      </section>

      <section className="space-y-3">
        <SectionHeading accent="emerald">Điểm Mới Của Bản 1S</SectionHeading>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FEATURES.map((f) => (
            <FeatureCard key={f.title} icon={f.icon} title={f.title} desc={f.desc} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="emerald">Giá Dự Kiến Và Thời Gian Ra Mắt</SectionHeading>
        <div className="p-5 rounded-xl bg-slate-900/40 border border-emerald-400/30 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8">
          <div className="shrink-0">
            <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500">Giá dự kiến</div>
            <div className="font-display font-bold text-2xl sm:text-3xl bg-gradient-to-r from-emerald-400 to-neon-blue bg-clip-text text-transparent tabular-nums">
              {PRICE}
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-1">Đã gồm VAT · Ra mắt quý 1/2027</div>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Một chip điều khiển POI nhập khẩu cùng loại có giá khoảng 3,9 triệu đồng mỗi chiếc khi về đến Việt Nam, đã tính thuế nhập khẩu
            và VAT. Giá dự kiến của HSL 2X Pro 1S <strong className="text-white">chưa bằng một nửa</strong> mức đó. Giá và thời gian là
            dự kiến; Happy Smart Light sẽ thông báo chính thức khi mở bán. Bạn muốn được báo sớm thì nhắn Zalo ở cuối trang.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="emerald">2X Pro Hay 2X Pro 1S: Ưu Và Nhược Điểm Của Từng Bản</SectionHeading>
        <p className="text-xs text-slate-400 leading-relaxed">
          Hai bản dùng chung chip ESP32-S3 và cùng hệ sinh thái ARGB HSL. Khác nhau ở nguồn cấp:{" "}
          <Link to="/san-pham/hsl2x-pro/" className="text-neon-blue-bright hover:underline">
            2X Pro
          </Link>{" "}
          chạy bằng nguồn 5V ngoài nên kéo được rất nhiều LED, còn 2X Pro 1S gói sẵn mọi thứ cho đạo cụ chạy pin và đổi lại bằng công
          suất có giới hạn.
        </p>
        <div className="rounded-xl border border-white/10 overflow-hidden divide-y divide-white/5">
          <div className="grid grid-cols-2 sm:grid-cols-[8.5rem_1fr_1fr] gap-x-4 px-3 py-2 bg-slate-900/60 text-[10px] font-mono uppercase tracking-wide">
            <span className="hidden sm:block text-slate-500">Tiêu chí</span>
            <span className="text-neon-blue-bright font-bold">2X Pro</span>
            <span className="text-emerald-400 font-bold">2X Pro 1S</span>
          </div>
          {COMPARE.map((row) => (
            <div key={row.label} className="grid grid-cols-2 sm:grid-cols-[8.5rem_1fr_1fr] gap-x-4 gap-y-1.5 p-3 bg-slate-900/30">
              <span className="col-span-2 sm:col-span-1 text-[11px] font-mono text-slate-200 font-bold uppercase tracking-wide">{row.label}</span>
              <span className="text-xs text-slate-300">{row.pro}</span>
              <span className="text-xs text-slate-300">{row.s1}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {VERDICTS.map((v) => (
            <div key={v.name} className="p-4 rounded-xl bg-slate-900/40 border border-white/5 space-y-3">
              <h3 className={`font-display font-bold text-sm ${v.nameClass}`}>{v.name}</h3>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500 mb-1.5">Ưu điểm</div>
                <ul className="space-y-1.5">
                  {v.pros.map((text) => (
                    <li key={text} className="flex items-start gap-2 text-xs text-slate-300">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500 mb-1.5">Nhược điểm</div>
                <ul className="space-y-1.5">
                  {v.cons.map((text) => (
                    <li key={text} className="flex items-start gap-2 text-xs text-slate-400">
                      <Minus className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
        <InfoCard>
          <p className="text-xs text-slate-400 leading-relaxed">
            <strong className="text-white">Chọn 2X Pro</strong> khi bạn lắp cố định hoặc đã có nguồn 5V: sân khấu, nội thất, ma trận, trang
            phục dùng pin lớn cấp riêng, và mọi công trình cần thật nhiều LED. <strong className="text-white">Chọn 2X Pro 1S</strong> khi
            bạn làm đạo cụ cầm tay nhỏ gọn chạy pin như POI: hàn pin vào là dùng, an toàn pin và báo pin đã có sẵn, số LED ở mức một cell
            pin kéo được.
          </p>
        </InfoCard>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="emerald">Pin Và Sạc: Hàn Vào Là Dùng</SectionHeading>
        <InfoCard>
          <p className="text-xs text-slate-400 leading-relaxed">
            Mạch nhận <strong className="text-white">một cell pin 1S</strong> (Li-ion hoặc Li-poly, 3,7 V danh định, sạc đầy 4,2 V). Hai pad{" "}
            <strong className="text-white">BAT+</strong> và <strong className="text-white">BAT-</strong> cỡ lớn có ở cả hai mặt bo và nối
            thẳng với nhau, nên bạn hàn dây pin ở mặt nào thuận tay cũng được. Muốn sạc thì cắm cáp vào cổng{" "}
            <strong className="text-white">USB Type-C</strong> ngay trên mạch: IC sạc trên bo sạc với dòng khoảng 580 mA và tự dừng khi pin
            đầy, đèn <strong className="text-white">CHG</strong> ở mặt sau sáng trong lúc sạc.
          </p>
        </InfoCard>
        <Callout icon={<Zap className="w-4 h-4 text-amber-400" />} variant="warning">
          <p>
            Hàn đúng cực: dây dương của pin vào <strong className="text-white">BAT+</strong>, dây âm vào{" "}
            <strong className="text-white">BAT-</strong>, tên in ngay cạnh pad. Mạch có chống ngược cực, nhưng bạn vẫn nên kiểm tra kỹ trước khi
            hàn.
          </p>
        </Callout>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="emerald">Nút Nguồn Thông Minh: Tắt Là Ngắt Hẳn</SectionHeading>
        <InfoCard>
          <p className="text-xs text-slate-400 leading-relaxed">
            LED địa chỉ như APA102 vẫn tiêu thụ dòng chờ khi còn được cấp nguồn, kể cả lúc không sáng. Nếu chỉ tắt màu mà không ngắt nguồn, pin
            vẫn hao dần trong lúc cất. HSL 2X Pro 1S có một IC nút nguồn riêng: khi tắt, IC này ngắt cả nguồn của vi điều khiển lẫn đường{" "}
            <strong className="text-white">LED+</strong> ra thanh LED. Phần còn nối với pin chỉ là mạch nút nguồn và mạch bảo vệ pin, tiêu thụ
            cỡ vài micro-ampe theo thiết kế, nên <strong className="text-white">cất lâu pin gần như không hao</strong>.
          </p>
        </InfoCard>
        <p className="text-xs text-slate-400 leading-relaxed">
          Nhấn nút <strong className="text-white">BTN</strong> để bật mạch, giữ nút vài giây để tắt hẳn. Mặt sau có sẵn hai pad{" "}
          <strong className="text-white">BTN</strong> và <strong className="text-white">GND_BTN</strong> để bạn hàn một nút nhấn rời, đưa nút
          nguồn ra vỏ đạo cụ.
        </p>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="emerald">Bảo Vệ Pin, Chống Chập Cháy</SectionHeading>
        <p className="text-xs text-slate-400 leading-relaxed">
          Pin lithium cho dòng rất lớn khi bị chập, nên mạch có nhiều lớp bảo vệ, mỗi lớp chặn một kiểu sự cố:
        </p>
        <SpecRows rows={PROTECTION} />
        <p className="text-[11px] text-slate-500">
          Các lớp bảo vệ này giảm rủi ro khi có sự cố. Bạn vẫn nên dùng cell pin có nguồn gốc rõ ràng và không dùng cell đã phồng, móp.
        </p>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="emerald">Báo Phần Trăm Pin Ở Mọi Nơi Bạn Điều Khiển</SectionHeading>
        <InfoCard>
          <p className="text-xs text-slate-400 leading-relaxed mb-3">
            Mạch 1S có sẵn đường đo điện áp pin và đi kèm <strong className="text-white">firmware mới viết riêng cho bản này</strong>:
          </p>
          <ul className="space-y-2 text-xs text-slate-300">
            <li className="flex items-start gap-2">
              <Rows3 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 space-y-2">
                <span className="block">
                  <strong className="text-white">Báo pin ngay trên thanh LED</strong> mỗi lần khởi động mạch, không cần mở điện thoại. Màu
                  cho biết mức pin, số LED sáng cho biết phần trăm pin:
                </span>
                <div className="rounded-lg border border-white/10 overflow-hidden divide-y divide-white/5">
                  {BATTERY_LEVELS.map((b) => (
                    <div key={b.range} className="grid grid-cols-2 sm:grid-cols-[6.5rem_7.5rem_1fr] gap-x-3 gap-y-1 p-2.5 bg-slate-950/40 items-center">
                      <span className="text-[11px] font-mono text-slate-200 font-bold">{b.range}</span>
                      <span className="flex items-center gap-1.5 text-xs text-slate-200">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${b.dot}`} aria-hidden="true" />
                        {b.color}
                      </span>
                      <span className="text-xs text-slate-400 col-span-2 sm:col-span-1">{b.leds}</span>
                    </div>
                  ))}
                </div>
              </div>
            </li>
            <li className="flex items-start gap-2">
              <Gauge className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-white">Phần trăm pin</strong> hiện trên{" "}
                <Link to="/argb-hsl-tool-mobile/" className="text-emerald-400 hover:underline">
                  ứng dụng Android
                </Link>
                ,{" "}
                <Link to="/argb-hsl-tool-pc/" className="text-emerald-400 hover:underline">
                  Tool ARGB HSL
                </Link>{" "}
                và{" "}
                <Link to="/poi-hsl-studio-pc/" className="text-emerald-400 hover:underline">
                  POI HSL Studio
                </Link>
                .
              </span>
            </li>
            <li className="flex items-start gap-2">
              <BatteryWarning className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-white">Cảnh báo pin sắp hết</strong> để bạn kịp sạc trước giờ diễn.
              </span>
            </li>
          </ul>
        </InfoCard>
        <p className="text-[11px] text-slate-500">
          Các tính năng báo pin thuộc firmware mới dành cho mạch 1S, phát hành cùng sản phẩm. Cách hiển thị có thể được tinh chỉnh trước khi
          phát hành.
        </p>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="emerald">Mang Theo Khi Đi Máy Bay</SectionHeading>
        <InfoCard>
          <p className="text-xs text-slate-400 leading-relaxed">
            Quy định chung của IATA và của các hãng bay như Vietnam Airlines cho phép hành khách mang thiết bị gắn pin lithium-ion{" "}
            <strong className="text-white">không quá 100 Wh</strong>. Pin 1S nằm thấp hơn mức này rất nhiều. Năng lượng của pin tính bằng{" "}
            <span className="font-mono text-slate-200">3,7 V × dung lượng (Ah)</span>: cell 4.200 mAh là khoảng{" "}
            <strong className="text-white">15,5 Wh</strong>, cell 3.000 mAh là khoảng <strong className="text-white">11 Wh</strong>.
          </p>
        </InfoCard>
        <Callout icon={<Plane className="w-4 h-4 text-amber-400" />} variant="warning">
          <p>
            Trước khi lên máy bay, hãy tắt hẳn mạch bằng nút nguồn. Pin rời chưa hàn vào mạch chỉ được để trong hành lý xách tay và cần bọc
            cách điện hai cực. Nên dùng cell có ghi rõ dung lượng trên thân pin. Quy định có thể khác nhau theo từng hãng và từng thời điểm,
            nên bạn hỏi lại hãng bay trước chuyến đi.
          </p>
        </Callout>
        <p className="text-[11px] text-slate-500">
          Nguồn tham khảo (xem ngày 06/12/2026):{" "}
          <a href="https://www.iata.org/en/youandiata/travelers/batteries/" target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">
            IATA, hướng dẫn mang pin lithium
          </a>
          {" · "}
          <a
            href="https://www.vietnamairlines.com/vn/vi/travel-information/baggage/restricted-baggage/portable-electronic-devices"
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-400 hover:underline"
          >
            Vietnam Airlines, thiết bị điện tử chứa pin
          </a>
          .
        </p>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="emerald">Thông Số Kỹ Thuật</SectionHeading>
        <SpecRows rows={SPECS} />
        <p className="text-[11px] text-slate-500">Thông số theo bản thiết kế r2.1, có thể được tinh chỉnh trước khi sản xuất hàng loạt.</p>
      </section>

      <section className="space-y-3">
        <SectionHeading accent="emerald">Đấu Dây</SectionHeading>
        <p className="text-xs text-slate-400 leading-relaxed">
          Bốn pad ở đầu bo, từ trên xuống là <strong className="text-white">LED+, DAT, CLK, GND</strong>, nối sang thanh LED. Hai pad{" "}
          <strong className="text-white">BAT+</strong> và <strong className="text-white">BAT-</strong> ở giữa bo nối với pin. Tên từng pad in
          ngay trên mạch. Pad LED+ cấp thẳng điện áp pin, và hai dây tín hiệu DAT, CLK cũng ra ở đúng mức điện áp đó (không phải 5V) để khớp
          với thanh LED.
        </p>
        <div className="rounded-xl border border-white/10 overflow-hidden divide-y divide-white/5">
          <div className="grid grid-cols-[4.5rem_1fr] sm:grid-cols-[6rem_11rem_1fr] gap-2 sm:gap-4 px-3 py-2 bg-slate-900/60 text-[10px] font-mono uppercase tracking-wide text-slate-500">
            <span>Pad</span>
            <span>Nối tới</span>
            <span className="hidden sm:block">Ghi chú</span>
          </div>
          {WIRING.map((w) => (
            <div key={w.pad} className="grid grid-cols-[4.5rem_1fr] sm:grid-cols-[6rem_11rem_1fr] gap-2 sm:gap-4 p-3 bg-slate-900/30 items-center">
              <span className="text-[11px] font-mono text-emerald-400 font-bold">{w.pad}</span>
              <span className="text-xs text-slate-200">{w.to}</span>
              <span className="text-xs text-slate-400 col-start-2 sm:col-start-auto">{w.note}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500">
          Tên pad +5V, DIN, CIN, GND trong bảng là của{" "}
          <Link to="/post-news/thanh-led-super-led-apa102-hai-mat/" className="text-emerald-400 hover:underline">
            thanh LED hai mặt Super LED APA102
          </Link>
          .
        </p>
        <ArticleImageGallery images={IMAGES} columns={2} />
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/post-news/thanh-led-super-led-apa102-hai-mat/"
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-mono font-bold no-underline hover:scale-[1.02] transition-transform"
        >
          <Rows3 className="w-4 h-4" />
          Xem Thanh LED Super LED APA102
        </Link>
        <Link
          to="/san-pham/hsl2x-pro/"
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-900/60 border border-white/10 text-white text-xs font-mono font-bold no-underline hover:border-white/25 transition-colors"
        >
          <CircuitBoard className="w-4 h-4" />
          Xem HSL 2X Pro Đang Bán
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </section>

      <ArtQuote accent="emerald">
        Hàn một cell pin, cắm sạc Type-C, bấm một nút: đạo cụ của bạn sẵn sàng lên sân khấu.
      </ArtQuote>
    </ArticleLayout>
  );
}
