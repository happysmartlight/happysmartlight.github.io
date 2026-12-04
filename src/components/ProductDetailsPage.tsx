import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { ArrowLeft, Cpu, Layers, Radio, Sliders, Play, Check, Sparkles, Battery, Monitor, Code, Settings, AlertTriangle, Hammer, Zap, Wifi, Eye, X, ZoomIn, ZoomOut, ChevronLeft, ChevronRight, RotateCcw, Share2, Rotate3d, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { discountPercent } from "../price";
// Sản phẩm có mô hình 3D (khớp trường `model3d` bên dưới).
import { PRODUCTS_WITH_3D } from "./board3d/products3d";

// three.js nặng (~200 KB gzip) nên chỉ tải khi người xem mở tab 3D.
const Board3DViewer = lazy(() => import("./board3d/Board3DViewer"));

interface ProductDetailsPageProps {
  productId: string;
  onBack: () => void;
  onQuoteRequested: (productName: string) => void;
  onNavigateToProduct: (id: string) => void;
}

export default function ProductDetailsPage({ productId, onBack, onQuoteRequested, onNavigateToProduct }: ProductDetailsPageProps) {
  const [activeView, setActiveView] = useState<"product" | "model3d" | "wiring">("product");
  const [selectedImageIndex, setSelectedImageIndex] = useState<number>(0);
  const [selectedWiringIndex, setSelectedWiringIndex] = useState<number>(0);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  // "copied" hiển thị khi máy không hỗ trợ Web Share API và ta fallback copy link.
  const [shareStatus, setShareStatus] = useState<"idle" | "copied">("idle");
  // Zoom modal pan/scale state
  const [scale, setScale] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  // Scroll to top on load & reset state
  useEffect(() => {
    // Link dạng /san-pham/hsl2x-pro/#3d mở thẳng tab 3D (để gửi khách xem mô hình).
    const open3d = window.location.hash === "#3d" && PRODUCTS_WITH_3D.has(productId);
    if (open3d) {
      requestAnimationFrame(() => document.getElementById("detail-visual-chassis")?.scrollIntoView({ block: "center" }));
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    setActiveView(open3d ? "model3d" : "product");
    setSelectedImageIndex(0);
    setSelectedWiringIndex(0);
    setIsZoomed(false);
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, [productId]);

  // Handle Escape key + lock background scroll while zoom modal is open
  useEffect(() => {
    if (!isZoomed) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsZoomed(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isZoomed]);

  const productsDetailedData: Record<string, {
    name: string;
    price: string;
    /** Giá gốc khi đang khuyến mãi — hiển thị gạch ngang cạnh `price`. */
    originalPrice?: string;
    tagline: string;
    description: string;
    badge: string;
    glowColor: "pink" | "blue" | "purple" | "yellow";
    heroSpecs: { label: string; value: string }[];
    fullSpecs: { category: string; list: { label: string; value: string }[] }[];
    architectures: string[];
    technicalPoints: { title: string; desc: string; icon: string }[];
    connectionSteps: { step: string; title: string; desc: string }[];
    changelog: string[];
    images?: string[];
    /** Khoá mô hình 3D trong board3d/boards.ts — có thì hiện tab "3D Tương Tác". */
    model3d?: string;
    wiringDiagram?: string;
    wiringDiagrams?: { label: string; url: string }[];
  }> = {
    "hsl2x-pro": {
      name: "Bộ Điều Khiển ARGB Happy Smart Light 2X PRO",
      price: "850.000 VND",
      originalPrice: "1.200.000 VND",
      tagline: "Ông vua phân phối tín hiệu LED pixel đa cực cho sân khấu, nội thất và mạch POI chuyên dụng",
      description: "Thoát ly hoàn toàn khỏi giới hạn của firmware cũ, dòng 2X PRO được kỹ sư Happy Smart Light tái kiến trúc nguyên bản phần cứng lẫn firmware dựa trên cốt lõi giao thức truyền thông ARGB HSL độc quyền. Phiên bản này được tối ưu đặc biệt hỗ trợ thiết kế mạch POI biểu diễn nghệ thuật mạnh mẽ, hoạt động với điện áp 5V ổn định qua cổng USB Type-C hoặc điểm hàn trên mạch. Ưu điểm cốt lõi: PCB 4 lớp chất liệu cao cấp, anten rời truyền nhận sóng cực xa và ổn định, thiết kế nhỏ gọn phù hợp mọi đạo cụ cần tối ưu kích thước. Đạo cụ dùng pin chỉ cần gắn thêm một mạch sạc mini.",
      badge: "Flagship POI",
      glowColor: "yellow",
      heroSpecs: [
        { label: "Chip xử lý", value: "ESP32-S3 Dual Core LX7 240MHz, Flash 8MB + PSRAM 8MB" },
        { label: "Số cổng ARGB", value: "2 cổng độc lập (P15, P16), tín hiệu ra mức 5V" },
        { label: "Tải pixel tối đa", value: "4,096 Pixels @ 15 FPS (Ultra Power HSL) / 2,048 @ 30 FPS / 1,024 @ 60 FPS" },
        { label: "Giao thức truyền", value: "ARGB HSL Sync (Độc quyền) / xLights DDP / Art-Net" },
        { label: "Cấu trúc bo mạch", value: "PCB 4 lớp chất liệu cao cấp, bền bỉ và ổn định tín hiệu" },
        { label: "Anten rời tầm xa", value: "Anten rời truyền nhận sóng cực xa và ổn định" },
        { label: "Nguồn cấp", value: "DC 5V qua USB Type-C hoặc điểm hàn +5V / GND" },
        { label: "Thiết kế nhỏ gọn", value: "37,5 × 20 mm, phù hợp mọi đạo cụ cần gọn nhẹ" }
      ],
      fullSpecs: [
        {
          category: "Thông số Nguồn & Điện áp",
          list: [
            { label: "Điện áp danh định đầu vào", value: "DC 5V, cấp qua cổng USB Type-C hoặc hai điểm hàn +5V / GND" },
            { label: "Bảo vệ nguồn", value: "Cầu chì tự phục hồi 0,5A cho phần điều khiển, diode chống cấp ngược cực" },
            { label: "Lưu ý khi cắm USB", value: "Điểm hàn +5V nối thẳng với nguồn của cổng USB: ngắt nguồn ngoài trước khi cắm USB" }
          ]
        },
        {
          category: "Cổng giao tiếp & Tín hiệu",
          list: [
            { label: "Bộ chuyển mức Logic (Level Shifter)", value: "IC chuyển mức chuẩn công nghiệp, nâng tín hiệu 3.3V lên mức 5V" },
            { label: "Chống nhiễu tín hiệu", value: "Điện trở nối tiếp 100 Ohm trên mỗi cổng, hạn chế sóng phản xạ" },
            { label: "Loại LED hỗ trợ", value: "WS2812B, WS2811, SK6812; LED 2 dây tín hiệu như SK9822 (P15 là DATA, P16 là CLK)" },
            { label: "Số LED mỗi cổng", value: "Tới 1.024 LED mỗi cổng ở chế độ thường. Từ 1.025 đến 2.048 LED một cổng là chế độ Ultra Power HSL: tối đa 4.096 LED cho 2 cổng, chip nóng hơn một chút nên cần thiết kế tản nhiệt hoặc dán miếng nhôm tản nhiệt lên chip ESP32-S3; cổng dài chạy chậm hơn (khoảng 15 khung hình/giây ở 2.048 LED)." }
          ]
        },
        {
          category: "Khả năng truyền thông không dây",
          list: [
            { label: "Anten rời tầm xa", value: "Anten rời truyền nhận sóng cực xa và ổn định, giữ kết nối tốt cả trong môi trường nhiễu hoặc khoảng cách lớn" },
            { label: "Wi-Fi", value: "Wi-Fi 2.4GHz tích hợp trong chip ESP32-S3, cổng anten IPEX" },
            { label: "Cài đặt lần đầu", value: "Mạch mới tự phát Wi-Fi ARGB-AP; kết nối rồi mở địa chỉ 4.3.2.1 để cài đặt, hoặc gửi Wi-Fi qua USB bằng Tool ARGB HSL" }
          ]
        },
        {
          category: "Cấu trúc phần cứng & Nguồn",
          list: [
            { label: "PCB 4 lớp cao cấp", value: "Bo mạch PCB 4 lớp chất liệu cao cấp cho độ bền cơ học và độ ổn định tín hiệu cao" },
            { label: "Thiết kế siêu nhỏ gọn", value: "37,5 × 20 mm, dày 1,6 mm: gá lắp vừa mọi đạo cụ cần gọn nhẹ như gậy POI, trang phục biểu diễn" },
            { label: "Dùng với pin", value: "Mạch không tự sạc pin. Đạo cụ nhỏ gắn thêm một mạch sạc mini; đạo cụ lớn dùng nguồn hoặc pin lớn cấp riêng, sạc riêng" },
            { label: "Nút nhấn", value: "RST, BTN trên mạch và hai điểm hàn BTN / GND_BTN để gắn nút nhấn rời" }
          ]
        }
      ],
      architectures: [
        "Sơ đồ chân ra: +5V | P15 (Cổng 1) | P16 (Cổng 2) | GND",
        "Nút BTN: giữ hơn 5 giây rồi thả để mạch phát Wi-Fi ARGB-AP / giữ hơn 10 giây sẽ xoá sạch cài đặt / nhấn ngắn, nhấn giữ, nhấn đôi tự gán chức năng"
      ],
      technicalPoints: [
        {
          title: "Giao thức truyền ARGB HSL",
          desc: "Tự phát triển tại Việt Nam để tối giản gói dữ liệu mạng UDP truyền tải. Khối lượng gói giảm 45% so với giao thức cũ, khắc phục đứt gãy khung hình lúc nhảy EDM độ phân giải lớn.",
          icon: "code"
        },
        {
          title: "Hỗ Trợ Làm Mạch POI Biểu Diễn",
          desc: "Sơ mạch 2X PRO cực kỳ nhỏ gọn, dễ dàng gá lắp vào các ống gậy POI. Có sẵn hai điểm hàn nút nhấn rời để đặt nút ở vị trí thuận tay trên đạo cụ.",
          icon: "cpu"
        },
        {
          title: "Hai Cổng LED Độc Lập, Tín Hiệu 5V",
          desc: "IC chuyển mức nâng tín hiệu từ 3.3V lên mức 5V, mỗi cổng có điện trở nối tiếp 100 Ohm hạn chế sóng phản xạ. Dùng được WS2812B, WS2811, SK6812 và LED 2 dây tín hiệu như SK9822.",
          icon: "layers"
        },
        {
          title: "PCB 4 Lớp & Anten Rời Tầm Xa",
          desc: "Bo mạch PCB 4 lớp chất liệu cao cấp cho độ bền và độ ổn định tín hiệu cao. Anten rời giúp truyền nhận sóng cực xa và ổn định, giữ kết nối tốt ngay cả ở khoảng cách lớn hay môi trường nhiễu.",
          icon: "radio"
        },
        {
          title: "Nhỏ Gọn & Cấp Nguồn Linh Hoạt",
          desc: "Thiết kế siêu nhỏ gọn tối ưu kích thước, phù hợp gá lắp vào mọi đạo cụ cần gọn nhẹ. Cấp 5V qua USB Type-C hoặc điểm hàn; đạo cụ dùng pin gắn thêm một mạch sạc mini.",
          icon: "settings"
        }
      ],
      connectionSteps: [
        { step: "01", title: "Cấp Nguồn Cho Thiết bị", desc: "Cấp nguồn DC 5V qua cổng USB Type-C, hoặc hàn dây nguồn vào hai điểm +5V và GND trên mạch." },
        { step: "02", title: "Kết Nối LED Pixel/POI", desc: "Hàn dây tín hiệu (Data) vào điểm P15 hoặc P16 trên mạch. Bọc gen co nhiệt để phòng tránh đoản mạch làm cháy dải led." },
        { step: "03", title: "Kết Nối Wi-Fi", desc: "Mạch mới tự phát Wi-Fi ARGB-AP: kết nối rồi mở địa chỉ 4.3.2.1 để nhập tên và mật khẩu Wi-Fi của bạn, hoặc gửi Wi-Fi qua USB bằng Tool ARGB HSL." },
        { step: "04", title: "Kích Hoạt & Trình Diễn", desc: "Giờ bạn có thể thoải mái chọn hàng trăm hiệu ứng có sẵn hoặc mở máy PC sử dụng thiết kế timeline kịch bản nhạc trên xLights phát sóng đồng bộ mượt mà." }
      ],
      changelog: [
        "v4.3.0-release: Nâng cấp bo mạch PCB 4 lớp cao cấp, anten rời tầm xa, thiết kế nhỏ gọn hơn.",
        "v4.0.0-release: Chuyển đổi toàn diện sang độc quyền giao thức ARGB HSL và tích hợp app di động mới"
      ],
      images: [
        "/img/products/hsl2x-pro/hsl2x-3d-hero.webp",
        "/img/products/hsl2x-pro/hsl2x-3d-side.webp",
        "/img/products/hsl2x-pro/hsl2x-3d-top.webp",
        "/img/products/hsl2x-pro/hsl2x-3d-bottom.webp",
        "/img/products/hsl2x-pro/hsl2x-3d-pads.webp",
        "/img/products/hsl2x-pro/hsl2x-3d-back.webp"
      ],
      model3d: "hsl2x-pro",
      wiringDiagrams: [
        { label: "Sơ đồ chân (Pinout)", url: "/img/products/hsl2x-pro/hsl2x-pinout.webp" },
        { label: "Kết nối 2 cổng ARGB", url: "/img/products/hsl2x-pro/hsl2x-wiring-2port.webp" },
        { label: "Kết nối LED 4 dây (SPI)", url: "/img/products/hsl2x-pro/hsl2x-wiring-spi.webp" },
        { label: "Nguồn cho LED 5V", url: "/img/products/hsl2x-pro/hsl2x-power-5v.webp" },
        { label: "Nguồn cho LED 12V / 24V", url: "/img/products/hsl2x-pro/hsl2x-power-12v.webp" }
      ]
    },
    matrix: {
      name: "Happy Smart LED Matrix Driver Pro",
      price: "Tùy thời giá linh kiện",
      tagline: "Bộ lái ma trận LED chuyên dụng cho các tấm Panel LED, Cabin LED lớn",
      description: "Không đơn giản là hiển thị dải màu chạy đuổi, Happy Smart LED Matrix Driver Pro tương đương một card máy tính mini hóa, hỗ trợ lập sơ đồ tọa độ và điều khiển trực tiếp các tấm Panel LED (LED Cabin) ghép nối để tạo thành những bức tường LED đa sắc khổng lồ chất lượng cao, đồng bộ mạnh mẽ và mượt mà.",
      badge: "Ông Vua Panel LED",
      glowColor: "blue",
      // Ảnh dựng 3D (mô hình màn ma trận LED 64 × 32 của trang chủ, scene3d/productModels.ts).
      images: [
        "/img/products/matrix/matrix-3d-hero.webp",
        "/img/products/matrix/matrix-3d-front.webp",
        "/img/products/matrix/matrix-3d-side.webp"
      ],
      heroSpecs: [
        { label: "Vi xử lý", value: "ESP32-S3 High-Speed 32-bit MCU với 8MB PSRAM" },
        { label: "Loại LED hỗ trợ", value: "Điều khiển Panel LED ma trận (LED Cabin) ghép chuỗi" },
        { label: "Bộ lưu trữ cứng", value: "Thẻ nhớ MicroSD FAT32 tích hợp sẵn (Lắp kèm thẻ 16GB)" },
        { label: "Giao thức truyền", value: "ARGB HSL Matrix stream / xLights DDP / TCP Ethernet" }
      ],
      fullSpecs: [
        {
          category: "Công năng hiển thị",
          list: [
            { label: "Đối tượng điều khiển", value: "Các tấm Panel LED ma trận (LED Cabin) chuyên dụng" },
            { label: "Định dạng ảnh POV/Matrix", value: "Xử lý trực tiếp ảnh kịch bản BMP, GIF động, Video cắt phân đoạn" },
            { label: "Chế độ đồng bộ", value: "Tự động phát hiện kịch bản lưu trong thẻ nhớ SD khi ngắt Wi-Fi mạng" }
          ]
        },
        {
          category: "Vận hành phần cứng",
          list: [
            { label: "Cầu đấu phân dòng nguồn", value: "Cầu đấu đồng khối mạ đồng chịu dòng cực lớn lên tới 40A liên tục" },
            { label: "Bộ điều ổn dòng điện", value: "Hạn dòng kỹ thuật số thông minh (Amps Limiter) thông qua trang quản trị" },
            { label: "Cổng mạng dây mở rộng", value: "Hỗ trợ chân kết nối module Ethernet LAN RJ45 cho độ trễ phản hồi thấp và ổn định" }
          ]
        }
      ],
      architectures: [
        "Sơ đồ ghép: Ghép ngang và ghép đứng nhiều tấm cabin LED (config qua app điện thoại dễ dàng)",
        "Nạp kịch bản: Xuất file kịch bản trực tiếp từ Công cụ Windows ARGB HSL Control Tool nạp thẳng vào thẻ nhớ"
      ],
      technicalPoints: [
        {
          title: "Bộ Nhớ Đệm PSRAM 8MB",
          desc: "Giúp xử lý lưu trữ các khung hình ma trận cực lớn tạm thời mà không sợ tràn bộ nhớ của MCU, đảm bảo tốc độ chạy hiệu ứng chuyển đổi mượt không hề bị giật cục.",
          icon: "layers"
        },
        {
          title: "Tích Hợp Khe MicroSD Tiện Lợi",
          desc: "Tải toàn bộ kịch bản biểu diễn nghệ thuật thời lượng dài trực tiếp lên thẻ nhớ. Khi mất sóng mạng, thiết bị tự động chuyển qua chế độ chạy offline mượt mà.",
          icon: "database"
        },
        {
          title: "Bảo Vệ Quá Dòng Kỹ Thuật Số",
          desc: "Matrix Driver Pro tính toán tổng điện năng tiêu thụ thời gian thực, chủ động can thiệp giảm độ sáng hoặc tự động ngắt tải trong 10ms nếu phát hiện chập mạch rò điện.",
          icon: "settings"
        }
      ],
      connectionSteps: [
        { step: "01", title: "Cấp Nguồn Công Suất Lớn", desc: "Các tấm Panel LED tiêu thụ dòng điện rất lớn (đặc biệt khi hiển thị màu trắng tối đa). Cấp nguồn 5V ampere tương ứng vào gá kẹp đồng." },
        { step: "02", title: "Đấu Nối Panel LED", desc: "Kết nối cáp tín hiệu phẳng từ Driver Pro vào chân Data In trên tấm ma trận LED Panel/Cabin đầu tiên." },
        { step: "03", title: "Cấu Hình Tọa Độ", desc: "Mở app trên điện thoại Android, cấu hình số lượng tấm cabin LED ghép nối ngang dọc và quét tọa độ để căn chỉnh màn hình." },
        { step: "04", title: "Truyền Hoạt Ảnh & Đồng Bộ", desc: "Đón nhận ảnh GIF động hoặc luồng video streaming từ PC điều khiển trực quan qua mạng hoặc chạy tệp tin nạp sẵn từ thẻ nhớ SD." }
      ],
      changelog: [
        "v2.12-stable: Bổ sung công cụ xoay xoay góc 90, 180, 270 trực quan ngay trên Dashboard",
        "v2.0.0-release: Thiết kế lại toàn bộ vi xử lý để tích hợp khe SD siêu tốc và ESP32-S3 thế hệ mới"
      ]
    },
    hsl4x: {
      name: "Bộ Điều Khiển ARGB Happy Smart Light 4X",
      price: "930.000 VND",
      tagline: "Bộ điều khiển ARGB 4 cổng, tới 8.192 LED cho pixel matrix, trống led matrix, cờ led matrix sự kiện",
      description: "Bộ điều khiển 4 cổng LED dành cho các công trình nhiều điểm sáng như Trống LED matrix, Cờ LED matrix sự kiện hay các mảng matrix pixel lớn. Mạch dùng chip ESP32-S3 (Flash 8 MB, PSRAM 8 MB), điều khiển tối đa 8.192 LED chia cho 4 cổng P15 – P18 (mỗi cổng tới 1.024 LED, tới 2.048 LED ở chế độ Ultra Power HSL). Mỗi cổng có IC chuyển mức nâng tín hiệu lên 5V và điện trở nối tiếp 100 Ohm, giúp tín hiệu ổn định, sắc nét. Mạch cấp nguồn 5V qua USB Type-C hoặc điểm hàn, có cổng anten rời và lỗ bắt vít để gắn cố định.",
      badge: "4 Cổng · 8.192 LED",
      glowColor: "purple",
      heroSpecs: [
        { label: "Vi điều khiển", value: "ESP32-S3 Dual Core LX7 240MHz · Flash 8 MB · PSRAM 8 MB" },
        { label: "Số lượng LED điều khiển", value: "Tối đa 8.192 LED cho cả mạch: 4 cổng × 2.048 LED ở chế độ Ultra Power HSL, hoặc 4 cổng × 1.024 LED ở chế độ thường. Cần firmware build 2611293 và Tool ARGB HSL 4.2.4 trở lên (firmware cũ: tối đa 4.096 LED)" },
        { label: "Cổng ra LED", value: "4 cổng độc lập: P15, P16 (mặt sau) và P17, P18 (mặt trước), tín hiệu ra mức 5V" },
        { label: "Điện áp hoạt động", value: "DC 5V qua USB Type-C hoặc điểm hàn +5V / GND" },
        { label: "LED 12V / 24V", value: "Dùng nguồn riêng của LED; mạch chỉ nối dây tín hiệu và GND" },
        { label: "IC chuyển mức logic", value: "Level Shifter 3.3V lên 5V, điện trở nối tiếp 100 Ohm mỗi cổng" },
        { label: "Bảo vệ phần điều khiển", value: "Cầu chì tự phục hồi 0.5A và diode chống ngược cực" },
        { label: "Giám sát nhiệt độ", value: "Firmware báo nhiệt độ chip theo thời gian thực" },
        { label: "Lắp đặt", value: "Lỗ bắt vít M2, cổng anten rời IPEX, kích thước 41,6 × 29,6 mm" }
      ],
      fullSpecs: [
        {
          category: "Thông số Nguồn & Điện áp",
          list: [
            { label: "Nguồn cấp cho mạch", value: "DC 5V qua cổng USB Type-C hoặc hàn vào điểm +5V / GND. Mặt sau có thêm hai điểm hàn nguồn lớn +5V và GND." },
            { label: "Không quá 5V vào điểm +5V", value: "Điểm +5V nối thẳng với phần điều khiển và cổng USB. LED 12V / 24V phải dùng nguồn riêng của LED, chỉ nối dây tín hiệu và GND về mạch." },
            { label: "Dải LED dài, nhiều bóng", value: "Cấp nguồn riêng cho LED theo tổng số bóng và luôn nối chung GND với mạch." },
            { label: "Bảo vệ phần điều khiển", value: "Cầu chì tự phục hồi 0.5A và diode chống ngược cực bảo vệ nhánh điều khiển. Ngắt nguồn ngoài trước khi cắm USB." }
          ]
        },
        {
          category: "Cổng ra & Tín hiệu",
          list: [
            { label: "4 cổng LED độc lập", value: "P15, P16 ở mặt sau; P17, P18 ở mặt trước. Mỗi mặt có đủ điểm hàn +5V và GND." },
            { label: "Level Shifter IC chuyên dụng", value: "Nâng tín hiệu từ 3.3V lên mức 5V trên cả 4 cổng, kèm điện trở nối tiếp 100 Ohm hạn chế sóng phản xạ." },
            { label: "Loại LED hỗ trợ", value: "LED 3 dây WS2812B, WS2811, SK6812 (4 cổng). LED 4 dây SK9822, APA102 (2 cổng: P15 dữ liệu + P16 xung nhịp, P17 dữ liệu + P18 xung nhịp)." },
            { label: "Chế độ Ultra Power HSL", value: "Một cổng dài hơn 1.024 LED (tới 2.048 LED; cả 4 cổng như vậy là 8.192 LED): chip nóng hơn một chút, cần thiết kế tản nhiệt hoặc dán miếng nhôm tản nhiệt lên chip ESP32-S3. Cổng dài chạy chậm hơn: khoảng 21 khung hình/giây ở 1.500 LED, 15 khung hình/giây ở 2.048 LED (1.024 LED khoảng 28). Tool ARGB HSL và trang cài đặt LED của mạch đều báo khi có cổng ở chế độ này." },
            { label: "Ứng dụng thi công chuyên biệt", value: "Chuyên dụng thi công Trống LED Matrix, Cờ LED Matrix, các dự án Pixel Matrix mật độ dày" }
          ]
        },
        {
          category: "Bộ nhớ, Kết nối & Lắp đặt",
          list: [
            { label: "Bộ nhớ", value: "Flash 8 MB và PSRAM 8 MB, lưu preset, hình ảnh và kịch bản hiệu ứng ngay trên thiết bị" },
            { label: "Wi-Fi & anten rời", value: "Wi-Fi 2.4GHz, cổng anten rời IPEX cho sóng xa và ổn định" },
            { label: "Cài đặt lần đầu", value: "Mạch mới tự phát Wi-Fi ARGB-AP, mở địa chỉ 4.3.2.1 để nhập Wi-Fi; hoặc gửi Wi-Fi qua USB bằng Tool ARGB HSL" },
            { label: "Nút bấm", value: "Nút BTN và RST ở mặt trước. Giữ BTN hơn 5 giây rồi thả để mạch phát lại Wi-Fi ARGB-AP; giữ hơn 10 giây mạch xoá sạch cài đặt." },
            { label: "Giám sát nhiệt độ", value: "Firmware báo nhiệt độ chip theo thời gian thực, giúp theo dõi và vận hành an toàn" },
            { label: "Lắp đặt", value: "PCB 4 lớp 41,6 × 29,6 mm, có lỗ bắt vít M2 để gắn cố định" }
          ]
        }
      ],
      architectures: [
        "Sơ đồ chân ra: mặt trước +5V | P17 | P18 | GND · mặt sau +5V | P15 | P16 | GND",
        "Nguồn: USB Type-C hoặc điểm hàn +5V / GND (5V). Cầu chì tự phục hồi 0.5A và diode chống ngược cực cho phần điều khiển",
        "Tín hiệu: IC chuyển mức 3.3V lên 5V, điện trở nối tiếp 100 Ohm trên cả 4 cổng"
      ],
      technicalPoints: [
        {
          title: "4 Cổng LED Độc Lập",
          desc: "Bốn cổng P15 – P18 chạy riêng từng nhánh LED, mỗi cổng tới 1.024 bóng (tới 2.048 bóng ở chế độ Ultra Power HSL, cần tản nhiệt cho chip), tổng tới 8.192 LED. Điểm hàn bố trí ở cả hai mặt bo để đi dây gọn.",
          icon: "cpu"
        },
        {
          title: "IC Chuyển Mức Level Shifter",
          desc: "Tín hiệu ra mức 5V trên cả 4 cổng, kèm điện trở nối tiếp 100 Ohm, giúp LED pixel chạy ổn định, hạn chế nhiễu và chớp sai màu.",
          icon: "code"
        },
        {
          title: "LED 3 Dây Và LED 4 Dây",
          desc: "Dùng được WS2812B, WS2811, SK6812 trên cả 4 cổng. Với LED 4 dây như SK9822, mạch chạy 2 cổng: P15 dữ liệu + P16 xung nhịp, P17 dữ liệu + P18 xung nhịp.",
          icon: "layers"
        },
        {
          title: "ESP32-S3, Flash 8 MB, PSRAM 8 MB",
          desc: "Chip hai nhân 240MHz với bộ nhớ lớn để lưu preset, hình ảnh và kịch bản hiệu ứng ngay trên mạch.",
          icon: "database"
        },
        {
          title: "Nguồn 5V, LED 12V/24V Dùng Nguồn Riêng",
          desc: "Mạch chạy 5V qua USB Type-C hoặc điểm hàn. Với LED 12V / 24V, cấp nguồn riêng cho LED và chỉ nối tín hiệu cùng GND về mạch; không đưa quá 5V vào điểm +5V.",
          icon: "settings"
        },
        {
          title: "Giám Sát Nhiệt Độ Thời Gian Thực",
          desc: "Firmware của mạch báo nhiệt độ chip theo thời gian thực, giúp theo dõi tình trạng vận hành và đảm bảo an toàn cho công trình.",
          icon: "radio"
        }
      ],
      connectionSteps: [
        { step: "01", title: "Cấp Nguồn 5V Cho Mạch", desc: "Cấp DC 5V qua cổng USB Type-C, hoặc hàn dây nguồn vào điểm +5V và GND. Dải LED dài thì cấp nguồn riêng cho LED và nối chung GND." },
        { step: "02", title: "Đấu Nối 4 Cổng LED", desc: "Hàn dây tín hiệu từ các mảng matrix, trống led hoặc cờ led vào các điểm P15 – P18. Mỗi cổng chạy độc lập một nhánh LED." },
        { step: "03", title: "Kết Nối Wi-Fi & Cấu Hình", desc: "Mạch mới tự phát Wi-Fi ARGB-AP: kết nối rồi mở 4.3.2.1 để nhập Wi-Fi. Sau đó mở Tool ARGB HSL, Tab Cấu hình phần cứng, chọn loại LED, chân và số LED cho từng port." },
        { step: "04", title: "Đồng Bộ Trình Chiếu", desc: "Kết nối xLights hoặc LedFx để đồng bộ dữ liệu trình chiếu mượt mà trực quan hoặc chạy kịch bản offline lập trình sẵn." }
      ],
      changelog: [
        "ARGB IPEX V2.0: chip ESP32-S3 (Flash 8 MB, PSRAM 8 MB), 4 cổng LED P15 – P18, USB Type-C, cổng anten rời IPEX, lỗ bắt vít.",
        "Firmware: báo nhiệt độ chip theo thời gian thực."
      ],
      images: [
        "/img/products/hsl4x/hsl4x-3d-hero.webp",
        "/img/products/hsl4x/hsl4x-3d-side.webp",
        "/img/products/hsl4x/hsl4x-3d-top.webp",
        "/img/products/hsl4x/hsl4x-3d-bottom.webp",
        "/img/products/hsl4x/hsl4x-3d-pads.webp",
        "/img/products/hsl4x/hsl4x-3d-back.webp"
      ],
      model3d: "hsl4x",
      wiringDiagrams: [
        { label: "Sơ đồ chân (Pinout)", url: "/img/products/hsl4x/hsl4x-pinout.webp" },
        { label: "Kết nối 4 cổng ARGB", url: "/img/products/hsl4x/hsl4x-wiring-4port.webp" },
        { label: "Kết nối LED 4 dây (SPI)", url: "/img/products/hsl4x/hsl4x-wiring-spi.webp" },
        { label: "Nguồn cho LED 5V", url: "/img/products/hsl4x/hsl4x-power-5v.webp" },
        { label: "Nguồn cho LED 12V / 24V", url: "/img/products/hsl4x/hsl4x-power-12v.webp" }
      ]
    },
    poi: {
      name: "Happy POI Performance Wand (Gậy LED Biểu Diễn)",
      price: "Tùy thời giá linh kiện",
      tagline: "Bộ sản phẩm múa lửa ảo ảnh cao cấp chuyên sâu với chip LED siêu tần PWM",
      description: "Dành riêng cho nghệ sĩ xiếc ảo thuật, kịch nghệ, múa lửa ảo ảnh POV (Persistance of Vision). Gậy POI của chúng tôi được đóng gọn trong vỏ ống polycarbonate chống nứt vỡ chịu lực quăng quật va đập đập cực cao. Nghệ nhân quay bằng tay và chỉnh tốc độ (RPM) cho từng ảnh bằng app POI HSL Studio để logo, hình ảnh hiện rõ giữa không trung.",
      badge: "Nghệ Thuật Độc Bản",
      glowColor: "pink",
      // Ảnh dựng 3D từ thanh Super LED APA102 thật (GLB của trình xem 3D, bản mạch đen), LED đang sáng.
      images: [
        "/img/products/poi/poi-3d-hero.webp",
        "/img/products/poi/poi-3d-pads.webp",
        "/img/products/poi/poi-3d-back.webp"
      ],
      model3d: "thanh-led-apa102",
      heroSpecs: [
        { label: "Mật độ bóng LED", value: "Super LED APA102 siêu dày đặc (tần số quét PWM tới 4.7KHz)" },
        { label: "Tốc độ quay", value: "Nghệ nhân quay tay, chỉnh RPM cho từng ảnh bằng POI HSL Studio" },
        { label: "Bộ nguồn lưu trữ pin", value: "Pin sạc Lithium Cobalt Oxide 4200mAh chạy 5-8 giờ" },
        { label: "Sức chịu đựng va đập", value: "Ống kính bọc Polycarbonate chống rơi đập tầm cao 3 mét" }
      ],
      fullSpecs: [
        {
          category: "Linh kiện hiển thị kịch trần",
          list: [
            { label: "Mạch điều khiển", value: "ARGB HSL Controller 2X Pro (ESP32-S3)" },
            { label: "Góc hiển thị POV kép", value: "Dải LED gắn mặt trước và mặt sau đối xứng góc 180 độ hoàn hảo" },
            { label: "Tốc độ quét", value: "Khoảng 2.190 dòng ảnh mỗi giây (đo trên dải 72 LED), cho hình ảnh mượt và ổn định" },
            { label: "Dung lượng bộ nhớ lưu ảnh", value: "Flash 8MB, vùng lưu file khoảng 4,9MB, tối đa 59 ảnh mỗi gậy, nạp từ PC qua Wi-Fi" }
          ]
        },
        {
          category: "Thuật toán truyền thông & đồng bộ vô tuyến",
          list: [
            { label: "Sóng đồng bộ không dây nội bộ Wifi AP", value: "Các gậy múa tự tạo liên minh truyền sóng đồng bộ 10ms mốc đầu" },
            { label: "Cổng sạc pin tiện dụng", value: "Sạc nhanh USB Type-C tích hợp bảo vệ dòng sạc thông minh ngắt khi đầy" }
          ]
        }
      ],
      architectures: [
        "Chiều dài gậy: Bản tiêu chuẩn 45cm / Bản nâng cấp 65cm tùy theo vóc dáng nghệ sĩ",
        "Kịch bản biểu diễn: Biên tập timeline đổi bài nhạc, phối hình đồng bộ hoàn hảo cùng hệ thống xLights pc thông qua timeline"
      ],
      technicalPoints: [
        {
          title: "Super LED APA102 Tần Quét 4.7KHz",
          desc: "Chi phí cao hơn nhưng tần số PWM lớn hơn nhiều lần so với WS2812B. Nhờ đó hình ảnh múa POV hạn chế tối đa sọc quét dọc và vệt đen khi quay video phơi sáng dài.",
          icon: "sparkles"
        },
        {
          title: "Chỉnh Tốc Độ Theo Tay Nghệ Nhân",
          desc: "Gậy quay bằng tay, không dùng cảm biến xoay. Đặt RPM cho từng ảnh trên POI HSL Studio, đang chạy là mạch đổi ngay. Tay giữ nhịp đều và gần đúng RPM đã đặt thì hình càng ổn định; lệch nhiều thì hình sẽ trôi.",
          icon: "sliders"
        },
        {
          title: "Đồng Bộ Sóng AP Không Dây Nhóm",
          desc: "Không cần router mạng phức tạp. Một gậy đóng vai trò chủ phát sóng, tất cả gậy còn lại của vũ công tự động nối đuôi đồng bộ kịch bản kỉ luật kịch tính.",
          icon: "cpu"
        }
      ],
      connectionSteps: [
        { step: "01", title: "Nạp Ảnh Bitmap Bằng Máy Tính", desc: "Nối gậy POI vào máy tính Windows bằng cáp Type-C. Mở Windows ARGB HSL Control Tool nạp ảnh kịch bản biểu diễn." },
        { step: "02", title: "Cấu Hình Đồng Bộ Nhóm", desc: "Bật nút nguồn đồng thời. Gậy sẽ tự bắt sóng nội bộ tầm xa 2.4Ghz nhận diện vị trí đội múa." },
        { step: "03", title: "Sạc Đầy Pin Biểu Diễn", desc: "Cắm nguồn sạc điện thoại thông thường vào gậy múa. Đèn led đỏ nháy báo hiệu đang sạc và tự ngắt đổi màu xanh lá khi đầy pin." },
        { step: "04", title: "Biểu Diễn Thăng Hoa", desc: "Nghệ sĩ cầm nắm chắc chắn dải vòng quay gậy, múa xoay vòng tròn theo âm nhạc để cảm nhận vẻ đẹp rực rỡ ảo ảnh múa lửa vây quanh." }
      ],
      changelog: [
        "Firmware build 2611050: Quét theo RPM, đảo chiều, đệm ảnh trong PSRAM để đổi ảnh đã nạp gần như tức thì",
        "v5.0.0-stable: Phiên bản gậy múa ảo ảnh chuyên dụng hợp lực kỹ nghệ biểu diễn ánh sáng Việt Nam"
      ]
    }
  };

  const selectedProduct = productsDetailedData[productId] || productsDetailedData["hsl2x-pro"];

  // Centralized glow-color styling (tránh lặp ternary 4 nhánh ở nhiều nơi)
  const glowStyles = {
    pink: {
      card: "shadow-glow-pink/10 border-neon-pink/25",
      thumb: "border-neon-pink shadow-glow-pink/30 scale-105",
      chip: "bg-neon-pink/20 text-neon-pink-bright border border-neon-pink/40",
    },
    yellow: {
      card: "shadow-glow-yellow/10 border-neon-yellow/25",
      thumb: "border-neon-yellow shadow-glow-yellow/30 scale-105",
      chip: "bg-neon-yellow/20 text-neon-yellow-bright border border-neon-yellow/40",
    },
    blue: {
      card: "shadow-glow-blue/10 border-neon-blue/25",
      thumb: "border-neon-blue shadow-glow-blue/30 scale-105",
      chip: "bg-neon-blue/20 text-neon-blue-bright border border-neon-blue/40",
    },
    purple: {
      card: "shadow-glow-dual/20 border-purple-500/25",
      thumb: "border-purple-500 shadow-glow-dual/30 scale-105",
      chip: "bg-purple-500/20 text-purple-300 border border-purple-500/40",
    },
  } as const;
  const glow = glowStyles[selectedProduct.glowColor] ?? glowStyles.purple;

  // Danh sách ảnh cho modal phóng to — dùng chung cho cả ảnh sản phẩm & sơ đồ đấu nối
  const galleryItems: { label: string; url: string | undefined }[] =
    activeView === "wiring"
      ? selectedProduct.wiringDiagrams
        ? selectedProduct.wiringDiagrams
        : selectedProduct.wiringDiagram
          ? [{ label: "Sơ đồ đấu nối", url: selectedProduct.wiringDiagram }]
          : []
      : (selectedProduct.images ?? []).map((url, i) => ({ label: `Ảnh ${i + 1}`, url }));

  const viewTitle = activeView === "wiring" ? "Sơ Đồ Đấu Nối" : "Ảnh Sản Phẩm";
  const currentIndex = activeView === "wiring" ? selectedWiringIndex : selectedImageIndex;
  const currentItem = galleryItems[currentIndex];

  const MIN_SCALE = 1;
  const MAX_SCALE = 4;
  const resetZoom = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };
  const zoomIn = () => setScale((s) => Math.min(s + 0.5, MAX_SCALE));
  const zoomOut = () =>
    setScale((s) => {
      const next = Math.max(s - 0.5, MIN_SCALE);
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  const changeSlide = (dir: number) => {
    const len = galleryItems.length;
    if (len <= 1) return;
    const next = (currentIndex + dir + len) % len;
    if (activeView === "wiring") setSelectedWiringIndex(next);
    else setSelectedImageIndex(next);
  };

  // Reset zoom mỗi khi đổi ảnh / đổi tab / mở-đóng modal
  useEffect(() => {
    resetZoom();
  }, [selectedImageIndex, selectedWiringIndex, activeView, isZoomed]);

  // Phím mũi tên để chuyển ảnh, +/- để zoom trong modal
  useEffect(() => {
    if (!isZoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") changeSlide(-1);
      else if (e.key === "ArrowRight") changeSlide(1);
      else if (e.key === "+" || e.key === "=") zoomIn();
      else if (e.key === "-" || e.key === "_") zoomOut();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isZoomed, activeView, selectedImageIndex, selectedWiringIndex, galleryItems.length]);

  // Focus trap: giữ tiêu điểm trong modal + khôi phục khi đóng
  useEffect(() => {
    if (!isZoomed) return;
    const modal = modalRef.current;
    if (!modal) return;
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    modal.focus();
    const getFocusable = (): HTMLElement[] =>
      (Array.from(
        modal.querySelectorAll(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      ) as HTMLElement[]).filter((el) => el.offsetParent !== null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = getFocusable();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    modal.addEventListener("keydown", onKeyDown);
    return () => {
      modal.removeEventListener("keydown", onKeyDown);
      lastFocusedRef.current?.focus?.();
    };
  }, [isZoomed]);

  // Render correct icon based on name
  const renderIconComponent = (iconName: string) => {
    switch (iconName) {
      case "code": return <Code className="w-5 h-5 text-neon-pink-bright" />;
      case "cpu": return <Cpu className="w-5 h-5 text-neon-blue-bright" />;
      case "layers": return <Layers className="w-5 h-5 text-purple-400" />;
      case "sparkles": return <Sparkles className="w-5 h-5 text-yellow-400" />;
      case "radio": return <Radio className="w-5 h-5 text-emerald-400" />;
      case "settings": return <Settings className="w-5 h-5 text-slate-400" />;
      case "database": return <Monitor className="w-5 h-5 text-[#00e5ff]" />;
      default: return <Sliders className="w-5 h-5 text-white" />;
    }
  };

  // Chia sẻ sản phẩm: ưu tiên Web Share API (mở khay chia sẻ gốc trên điện thoại —
  // Zalo, Messenger, SMS, Facebook…). Máy tính không hỗ trợ thì fallback copy link.
  const handleShare = async () => {
    if (typeof window === "undefined") return;
    const shareData = {
      title: selectedProduct.name,
      text: `${selectedProduct.name} — ${selectedProduct.tagline}`,
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        // Người dùng đóng khay chia sẻ → không làm gì thêm.
        if ((err as Error)?.name === "AbortError") return;
        // Lỗi khác → rơi xuống fallback copy link bên dưới.
      }
    }
    // Fallback copy link. clipboard API chỉ chạy ở secure context (https/localhost),
    // nên có thêm fallback execCommand cho trường hợp mở qua http (IP mạng LAN…).
    const flash = () => {
      setShareStatus("copied");
      setTimeout(() => setShareStatus("idle"), 2000);
    };
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareData.url);
        flash();
        return;
      }
    } catch {
      /* clipboard API thất bại → thử execCommand bên dưới */
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = shareData.url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) flash();
    } catch {
      /* không copy được thì bỏ qua */
    }
  };

  return (
    <div className="relative min-h-screen bg-[#020204] text-[#f8fafc] font-sans pt-24 pb-16 relative overflow-hidden" id="product-detail-subpage-container">
      {/* Decorative large blurry glowing bulbs */}
      <div className={`absolute -top-40 -left-40 w-96 h-96 rounded-full blur-[140px] pointer-events-none -z-10 ${
        selectedProduct.glowColor === 'pink' 
          ? "bg-neon-pink/15" 
          : selectedProduct.glowColor === 'yellow'
            ? "bg-neon-yellow/15"
            : selectedProduct.glowColor === 'blue' 
              ? "bg-neon-blue/15" 
              : "bg-purple-500/15"
        }`} />
      <div className={`absolute bottom-0 right-0 w-[500px] h-[500px] rounded-full blur-[160px] pointer-events-none -z-10 bg-slate-900/40`} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* Back Button & Nav */}
        <div className="mb-8" id="detail-nav-back">
          <button
            onClick={onBack}
            className="flex items-center space-x-2.5 py-2.5 px-5 rounded-full bg-slate-900/60 hover:bg-slate-900 border border-white/10 hover:border-white/20 text-xs font-mono uppercase tracking-wider text-slate-300 hover:text-white transition-all cursor-pointer shadow-md inline-flex"
            id="back-to-home-btn"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay Lại Trang Chủ</span>
          </button>
        </div>

        {/* Hero Section of this Product */}
        <div className="grid lg:grid-cols-12 gap-8 items-center mb-16" id="detail-hero-layout">

          {/* Left Columns - Detail info text */}
          <div className="lg:col-span-7 space-y-6" id="detail-left-narrative">
            <div className="flex items-center space-x-3">
              <span className={`px-3.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-widest uppercase border ${
                selectedProduct.glowColor === 'pink'
                  ? "bg-neon-pink/20 text-neon-pink-bright border-neon-pink/30"
                  : selectedProduct.glowColor === 'yellow'
                    ? "bg-gradient-to-r from-neon-yellow/20 to-amber-500/10 text-neon-yellow-bright border-neon-yellow/40 shadow-glow-yellow/10"
                    : selectedProduct.glowColor === 'blue'
                      ? "bg-neon-blue/20 text-neon-blue-bright border-neon-blue/30"
                      : "bg-purple-500/20 text-purple-300 border-purple-400/30"
                }`}>
                {selectedProduct.badge}
              </span>
              <span className="text-slate-500 text-xs font-mono">
                MODEL ID: {productId.toUpperCase()}-ARGB_HSL
              </span>
            </div>

            <h1 className="font-display font-extrabold text-3xl sm:text-4xl md:text-5xl text-white tracking-tight leading-tight">
              {selectedProduct.name}
            </h1>

            <p className="font-display text-lg sm:text-xl text-[#00e5ff] font-medium leading-relaxed">
              {selectedProduct.tagline}
            </p>

            <p className="font-sans text-sm sm:text-base text-slate-400 font-light leading-relaxed">
              {selectedProduct.description}
            </p>

            {/* Price display */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
              <span className="text-slate-400 text-xs font-mono uppercase tracking-wider">
                {selectedProduct.originalPrice ? "Giá khuyến mãi:" : "Giá bán lẻ đề xuất:"}
              </span>
              <span className="text-xl sm:text-2xl font-display font-bold text-[#00f0ff] tracking-wide">
                {selectedProduct.price}
              </span>
              {selectedProduct.originalPrice && (
                <>
                  <s className="text-sm sm:text-base font-mono text-slate-500">
                    <span className="sr-only">Giá gốc </span>
                    {selectedProduct.originalPrice}
                  </s>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-neon-pink/20 text-neon-pink-bright border border-neon-pink/40">
                    -{discountPercent(selectedProduct.price, selectedProduct.originalPrice)}%
                  </span>
                </>
              )}
            </div>

            {/* Core Stats highlights badge row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-900/50 border border-white/10" id="detail-core-stats">
              {selectedProduct.heroSpecs.map((spec, sIdx) => (
                <div key={sIdx} className="space-y-1">
                  <span className="block text-[9px] font-mono text-slate-500 uppercase tracking-widest">{spec.label}</span>
                  <span className="block text-xs font-semibold text-white leading-snug">{spec.value}</span>
                </div>
              ))}
            </div>

            {/* Quick Order trigger */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-4" id="detail-actions-tray">
              <button
                onClick={() => onQuoteRequested(selectedProduct.name)}
                className={`py-4 px-8 rounded-2xl text-center font-display text-xs font-bold uppercase tracking-wider text-white transition-all duration-300 hover:scale-103 cursor-pointer ${
                  selectedProduct.glowColor === 'pink'
                    ? "bg-gradient-to-r from-neon-pink to-purple-600 shadow-glow-pink"
                    : selectedProduct.glowColor === 'yellow'
                      ? "bg-gradient-to-r from-neon-yellow to-amber-600 shadow-glow-yellow"
                      : selectedProduct.glowColor === 'blue'
                        ? "bg-gradient-to-r from-neon-blue to-teal-600 shadow-glow-blue"
                        : "bg-gradient-to-r from-purple-600 to-indigo-600 shadow-glow-dual"
                }`}
                id="btn-detail-order-quote"
              >
                Nhận Báo Giá & Bản Vẽ Thiết Kế Đấu Nối ➔
              </button>

              <button
                onClick={handleShare}
                className="py-4 px-6 rounded-2xl text-center font-display text-xs font-bold uppercase tracking-wider text-white bg-slate-900/60 border border-white/10 hover:border-white/30 hover:bg-slate-900 transition-all duration-300 cursor-pointer inline-flex items-center justify-center gap-2"
                id="btn-detail-share"
                aria-label={`Chia sẻ ${selectedProduct.name}`}
              >
                {shareStatus === "copied" ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Share2 className="w-4 h-4" />
                )}
                <span>{shareStatus === "copied" ? "Đã copy link" : "Chia sẻ"}</span>
              </button>
            </div>
          </div>

          {/* Right Columns - Visual circuit mockup or diagram simulation */}
          <div className="lg:col-span-5 flex justify-center" id="detail-visual-chassis">
            {selectedProduct.images && selectedProduct.images.length > 0 ? (
              <div className="w-full max-w-lg flex flex-col space-y-4">
                {/* View Tabs Selector */}
                <div role="tablist" aria-label="Chế độ xem hình ảnh" className="flex bg-slate-900/60 p-1 rounded-xl border border-white/5 self-center">
                  <button
                    role="tab"
                    aria-selected={activeView === "product"}
                    onClick={() => setActiveView("product")}
                    className={`px-2.5 sm:px-4 py-2 rounded-lg text-[10px] sm:text-xs font-mono uppercase tracking-wider whitespace-nowrap transition-all duration-200 cursor-pointer ${
                      activeView === "product"
                        ? "bg-white/10 text-white font-semibold shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Ảnh Sản Phẩm
                  </button>
                  {selectedProduct.model3d && (
                    <button
                      role="tab"
                      aria-selected={activeView === "model3d"}
                      onClick={() => setActiveView("model3d")}
                      className={`px-2.5 sm:px-4 py-2 rounded-lg text-[10px] sm:text-xs font-mono uppercase tracking-wider whitespace-nowrap transition-all duration-200 cursor-pointer flex items-center gap-1.5 ${
                        activeView === "model3d"
                          ? "bg-white/10 text-white font-semibold shadow-sm"
                          : "text-neon-blue-bright hover:text-white"
                      }`}
                    >
                      <Rotate3d className="w-3.5 h-3.5" />
                      3D Tương Tác
                    </button>
                  )}
                  {(selectedProduct.wiringDiagram || selectedProduct.wiringDiagrams) && (
                    <button
                      role="tab"
                      aria-selected={activeView === "wiring"}
                      onClick={() => setActiveView("wiring")}
                      className={`px-2.5 sm:px-4 py-2 rounded-lg text-[10px] sm:text-xs font-mono uppercase tracking-wider whitespace-nowrap transition-all duration-200 cursor-pointer ${
                        activeView === "wiring"
                          ? "bg-white/10 text-white font-semibold shadow-sm"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Sơ Đồ Đấu Nối
                    </button>
                  )}
                </div>

                {/* Main Visual Display Card */}
                <div className={`w-full rounded-3xl bg-slate-950 border p-4 sm:p-5 flex flex-col items-center justify-between min-h-[380px] relative overflow-hidden ${glow.card}`}>
                  {activeView === "product" ? (
                    <div className="w-full flex flex-col items-center justify-between h-full flex-1">
                      <div className="absolute top-2 right-3 flex items-center space-x-1.5 opacity-40 font-mono text-[8px] z-10">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-ping" />
                        <span>3D MODEL VIEW</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsZoomed(true)}
                        aria-label="Phóng to ảnh sản phẩm"
                        className="group/zoom w-full relative aspect-[1.85/1] overflow-hidden rounded-2xl border border-white/5 bg-slate-900/40 flex items-center justify-center cursor-zoom-in mt-2"
                      >
                        <img
                          src={selectedProduct.images[selectedImageIndex]}
                          alt={`${selectedProduct.name} - Góc nhìn ${selectedImageIndex + 1}`}
                          loading="eager"
                          decoding="async"
                          className="w-full h-full object-contain group-hover/zoom:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/zoom:opacity-100 transition-opacity duration-300 flex items-center justify-center rounded-2xl">
                          <span className="px-3.5 py-1.5 bg-slate-900/90 border border-white/10 rounded-lg text-[10px] font-mono text-white flex items-center space-x-1.5 shadow-lg">
                            <Eye className="w-3 h-3 text-neon-blue-bright" />
                            <span>CLICK ĐỂ PHÓNG TO</span>
                          </span>
                        </div>
                      </button>

                      {/* Thumbnails Row */}
                      <div className="flex flex-wrap justify-center gap-2 mt-4 max-h-[80px] overflow-y-auto py-1 w-full">
                        {selectedProduct.images.map((img, idx) => (
                          <button
                            key={img}
                            onClick={() => setSelectedImageIndex(idx)}
                            aria-label={`Xem ảnh ${idx + 1}`}
                            aria-pressed={selectedImageIndex === idx}
                            className={`w-11 h-11 sm:w-12 sm:h-12 rounded-lg overflow-hidden border bg-slate-900 transition-all duration-200 cursor-pointer flex-shrink-0 ${
                              selectedImageIndex === idx
                                ? glow.thumb
                                : "border-white/10 hover:border-white/30"
                            }`}
                          >
                            <img src={img} alt={`${selectedProduct.name} thumbnail ${idx + 1}`} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : activeView === "model3d" && selectedProduct.model3d ? (
                    <Suspense
                      fallback={
                        <div className="w-full flex-1 min-h-[300px] flex flex-col items-center justify-center gap-2.5 text-[10px] font-mono text-slate-300" role="status">
                          <Loader2 className="w-5 h-5 animate-spin text-neon-blue-bright" />
                          <span>Đang tải trình xem 3D…</span>
                        </div>
                      }
                    >
                      <Board3DViewer
                        board={selectedProduct.model3d}
                        name={selectedProduct.name}
                        fallbackImage={selectedProduct.images[0]}
                        activeChipClass={glow.chip}
                      />
                    </Suspense>
                  ) : (
                    <div className="w-full flex flex-col items-center justify-between flex-1 h-full">
                      <div className="absolute top-2 right-3 flex items-center space-x-1.5 opacity-40 font-mono text-[8px] z-10">
                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 animate-pulse" />
                        <span>WIRING DIAGRAM</span>
                      </div>

                      {/* Sub-selector for multiple wiring diagrams */}
                      {selectedProduct.wiringDiagrams && selectedProduct.wiringDiagrams.length > 0 && (
                        <div className="flex flex-wrap justify-center gap-1.5 mt-2 mb-2 w-full z-10">
                          {selectedProduct.wiringDiagrams.map((diag, idx) => (
                            <button
                              key={diag.url}
                              onClick={() => setSelectedWiringIndex(idx)}
                              aria-pressed={selectedWiringIndex === idx}
                              className={`px-2.5 py-1 rounded-md text-[9px] font-mono transition-all duration-150 cursor-pointer ${
                                selectedWiringIndex === idx
                                  ? glow.chip
                                  : "bg-slate-900/60 text-slate-400 border border-white/5 hover:text-slate-200"
                              }`}
                            >
                              {diag.label}
                            </button>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setIsZoomed(true)}
                        aria-label="Phóng to sơ đồ đấu nối"
                        className="group/zoom w-full relative aspect-[1.41/1] overflow-hidden rounded-2xl border border-white/5 bg-slate-900/40 flex items-center justify-center cursor-zoom-in mt-1"
                      >
                        <img
                          src={
                            selectedProduct.wiringDiagrams
                              ? selectedProduct.wiringDiagrams[selectedWiringIndex].url
                              : selectedProduct.wiringDiagram
                          }
                          alt={`Sơ đồ đấu nối ${selectedProduct.name}`}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-contain"
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/zoom:opacity-100 transition-opacity duration-300 flex items-center justify-center rounded-2xl">
                          <span className="px-3.5 py-1.5 bg-slate-900/90 border border-white/10 rounded-lg text-[10px] font-mono text-white flex items-center space-x-1.5 shadow-lg">
                            <Eye className="w-3 h-3 text-neon-blue-bright" />
                            <span>CLICK ĐỂ PHÓNG TO</span>
                          </span>
                        </div>
                      </button>

                      <button
                        onClick={() => setIsZoomed(true)}
                        className="mt-2 text-[9px] font-mono text-slate-500 hover:text-white flex items-center space-x-1 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Xem Sơ Đồ Toàn Màn Hình</span>
                      </button>
                    </div>
                  )}

                  {/* Shared bottom disclaimer */}
                  <div className="w-full pt-3 mt-3 border-t border-white/5 flex items-center space-x-2.5 text-[9px] font-mono text-yellow-500">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Chú ý: Luôn ngắt nguồn điện trước khi hàn gá dải LED để tránh hư hỏng linh kiện.</span>
                  </div>
                </div>
              </div>
            ) : (
              // Fallback default diagram when no images defined
              <div className={`w-full max-w-sm rounded-3xl bg-slate-950 border p-6 justify-between flex flex-col min-h-[380px] relative overflow-hidden ${
                selectedProduct.glowColor === 'pink'
                  ? "shadow-glow-pink/10 border-neon-pink/25"
                  : selectedProduct.glowColor === 'yellow'
                    ? "shadow-glow-yellow/10 border-neon-yellow/25"
                    : selectedProduct.glowColor === 'blue'
                      ? "shadow-glow-blue/10 border-neon-blue/25"
                      : "shadow-glow-dual/20 border-purple-500/25"
                }`}>
                <div className="absolute top-2 right-3 flex items-center space-x-1.5 opacity-40 font-mono text-[8px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-ping" />
                  <span>STATE: CON_ACTIVE</span>
                </div>

                {/* Decorative visual drawing logic */}
                <div className="space-y-4 my-auto">
                  <div className="text-center font-mono">
                    <span className="block text-[11px] text-[#00e5ff] font-bold">ARGB HSL HARDWARE LABS</span>
                    <span className="text-[8px] text-slate-500 uppercase tracking-widest block mt-0.5">Sơ đồ khối vi xử lý & tản nhiệt cơ học</span>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0a0a10] border border-white/5 space-y-4 font-mono text-[9px] relative">
                    {/* Mock logic wire paths layout */}
                    <div className="space-y-1.5 text-slate-400">
                      <div className="flex justify-between items-center text-white font-bold border-b border-white/5 pb-1 mb-2">
                        <span>CHÂN RA TÍN HIỆU BO MẠCH</span>
                        <span className={`font-mono ${
                          selectedProduct.glowColor === 'pink'
                            ? "text-neon-pink-bright"
                            : selectedProduct.glowColor === 'yellow'
                              ? "text-neon-yellow-bright"
                              : "text-neon-blue-bright"
                        }`}>HSL_V4_BUS</span>
                      </div>
                      {selectedProduct.architectures.map((arch, aIdx) => (
                        <p key={aIdx} className="leading-relaxed">
                          ➔ {arch}
                        </p>
                      ))}
                    </div>

                    {/* Level Shift Diagram simulation */}
                    <div className="pt-3 border-t border-white/5 flex justify-between items-center text-[8px] text-slate-500">
                      <span>ESP32 MCU (3.3V)</span>
                      <span className="text-yellow-400 animate-pulse font-bold">⚡ LEVEL SHIFTER IC ⚡</span>
                      <span className="text-[#00e5ff] font-bold">LED TARGET (5.0V)</span>
                    </div>
                  </div>

                  {/* Simulated Oscilloscope Waveform */}
                  <div className="p-3 bg-black rounded-lg border border-white/5 space-y-2">
                    <div className="flex justify-between font-mono text-[8px] text-slate-500">
                      <span>SÓNG TRUYỀN DẪN ARGB HSL (1Mbps)</span>
                      <span className="text-emerald-400">SYNC OK</span>
                    </div>
                    {/* Waveform line SVG */}
                    <svg viewBox="0 0 100 20" className="w-full h-8 text-emerald-500 stroke-current stroke-1">
                      <path d="M 0 10 L 10 10 L 12 2 L 14 18 L 16 10 L 30 10 L 32 2 L 34 18 L 36 10 L 55 10 L 57 2 L 59 18 L 61 10 L 80 10 L 82 2 L 84 18 L 86 10 L 100 10" fill="none" className={`animate-pulse ${
                        selectedProduct.glowColor === 'pink'
                          ? "stroke-neon-pink"
                          : selectedProduct.glowColor === 'yellow'
                            ? "stroke-neon-yellow"
                            : "stroke-neon-blue"
                      }`} strokeWidth="1.5" />
                    </svg>
                  </div>
                </div>

                {/* Disclaimer warning info */}
                <div className="pt-4 border-t border-white/5 flex items-center space-x-2.5 text-[9px] font-mono text-yellow-500">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Chú ý: Luôn ngắt nguồn điện trước khi hàn gá dải LED để tránh hư hỏng linh kiện.</span>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Detailed Specs Tab grid */}
        <div className="grid lg:grid-cols-12 gap-8 mb-16" id="detail-specs-grid">

          {/* Left panel specs directory */}
          <div className="lg:col-span-8 space-y-8" id="detail-technical-specs">
            <h2 className="font-display font-bold text-xl sm:text-2xl text-white tracking-tight flex items-center">
              <Cpu className="w-5 h-5 text-[#00e5ff] mr-3" />
              Thông Số Kỹ Thuật Chi Tiết Bo Mạch
            </h2>

            <div className="grid md:grid-cols-1 gap-6" id="full-categories-specs">
              {selectedProduct.fullSpecs.map((category, cIdx) => (
                <div key={cIdx} className="p-6 bg-glass border border-white/10 rounded-2xl space-y-4">
                  <h3 className="font-display font-medium text-sm sm:text-base text-[#00e5ff] border-b border-white/5 pb-2 uppercase tracking-wider font-mono">
                    [Danh mục] {category.category}
                  </h3>
                  <div className="grid gap-3 font-sans text-xs">
                    {category.list.map((item, lIdx) => (
                      <div key={lIdx} className="grid grid-cols-1 md:grid-cols-12 gap-1.5 py-1.5 border-b border-white/5 hover:bg-white/1.5 transition-colors duration-150">
                        <span className="md:col-span-4 font-bold text-slate-300">{item.label}</span>
                        <span className="md:col-span-8 text-slate-400 leading-relaxed font-mono">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right side helper cards */}
          <div className="lg:col-span-4 space-y-6" id="detail-features-column">
            <div className="p-6 bg-glass border border-white/10 rounded-2xl space-y-4">
              <h4 className="font-display font-bold text-sm text-white uppercase tracking-wider">
                Ưu Điểm Cốt Lõi Về Công Nghệ
              </h4>
              <div className="space-y-4" id="tech-points-list">
                {selectedProduct.technicalPoints.map((point, pIdx) => (
                  <div key={pIdx} className="space-y-1 text-xs">
                    <div className="flex items-center space-x-2">
                      {renderIconComponent(point.icon)}
                      <span className="font-bold text-zinc-100">{point.title}</span>
                    </div>
                    <p className="text-slate-400 leading-relaxed pl-7 font-light">
                      {point.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Firmware updates changelog log */}
            <div className="p-6 bg-[#09090e] border border-white/5 rounded-2xl space-y-3">
              <span className="font-mono text-[9px] text-slate-500 uppercase tracking-widest block">FIRMWARE CHANGELOG & STABILITY</span>
              <div className="font-mono text-[10px] space-y-2 text-slate-400">
                {selectedProduct.changelog.map((log, lIdx) => (
                  <p key={lIdx} className="leading-relaxed">
                    • {log}
                  </p>
                ))}
              </div>
            </div>
          </div>

        </div>

        {/* Installation Connect guide section */}
        <div className="p-6 sm:p-8 bg-glass border border-white/10 rounded-3xl mb-16" id="detail-connection-guide">
          <h3 className="font-display font-bold text-lg sm:text-xl text-white mb-6 flex items-center">
            <Hammer className="w-5 h-5 text-neon-pink-bright mr-3 animate-bounce" />
            Hướng Dẫn Ghép Đấu & Thi Công Cơ Bản (ARGB HSL Standard Workflow)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="setup-steps-row">
            {/* Step 1 */}
            <div className="p-5 rounded-2xl bg-slate-900/40 hover:bg-slate-900/80 border border-white/5 hover:border-neon-pink/30 transition-all duration-300 flex flex-col justify-between group relative overflow-hidden" id="connection-step-01">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-3xl font-extrabold bg-gradient-to-br from-white/20 to-white/5 bg-clip-text text-transparent group-hover:from-white group-hover:to-neon-pink-bright group-hover:text-glow-pink transition-all duration-500">01</span>
                  <div className="p-2 rounded-lg bg-neon-pink/10 border border-neon-pink/20">
                    <Wifi className="w-4 h-4 text-neon-pink-bright" />
                  </div>
                </div>
                <h4 className="font-display font-bold text-xs sm:text-sm text-[#00e5ff] uppercase tracking-wide mt-3 mb-2">
                  Cấp Nguồn Bộ Phát Sóng
                </h4>
                <p className="font-sans text-xs text-slate-400 leading-relaxed font-light">
                  Đảm bảo sóng đã kích hoạt và được kết nối đúng với PC/Laptop/điện thoại. Sóng chưa lên thì chưa tiến hành các bước tiếp theo.
                </p>
              </div>
              <div className="mt-4 h-10 w-full bg-black/40 rounded-lg flex items-center justify-center relative overflow-hidden border border-white/5">
                <div className="absolute inset-0 flex items-center justify-center opacity-30">
                  <div className="w-6 h-6 rounded-full border border-[#ff2d95] animate-ping" />
                  <div className="w-10 h-10 rounded-full border border-[#ff2d95]/70 animate-ping [animation-delay:0.3s]" />
                </div>
                <Radio className="w-3.5 h-3.5 text-[#ff2d95] animate-pulse relative z-10" />
                <span className="text-[8px] font-mono text-slate-500 ml-2 relative z-10">SIGNAL ACTIVE</span>
              </div>
            </div>

            {/* Step 2 */}
            <div className="p-5 rounded-2xl bg-slate-900/40 hover:bg-slate-900/80 border border-white/5 hover:border-amber-500/30 transition-all duration-300 flex flex-col justify-between group relative overflow-hidden" id="connection-step-02">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-3xl font-extrabold bg-gradient-to-br from-white/20 to-white/5 bg-clip-text text-transparent group-hover:from-white group-hover:to-amber-400 transition-all duration-500">02</span>
                  <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                  </div>
                </div>
                <h4 className="font-display font-bold text-xs sm:text-sm text-[#00e5ff] uppercase tracking-wide mt-3 mb-2">
                  Kiểm Tra Đường Kết Nối
                </h4>
                <p className="font-sans text-xs text-slate-400 leading-relaxed font-light">
                  Kiểm tra kết nối LED vào các port LED, các điểm hàn dây tín hiệu và các cực nguồn (+/-) xem đã chính xác và an toàn chưa.
                </p>
              </div>
              <div className="mt-4 h-10 w-full bg-black/40 rounded-lg flex items-center justify-center gap-1.5 border border-white/5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <span
                    key={i}
                    className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"
                    style={{ animationDelay: `${i * 0.15}s`, boxShadow: "0 0 6px #10b981" }}
                  />
                ))}
                <span className="text-[8px] font-mono text-slate-500 ml-1">PORT CHECK: OK</span>
              </div>
            </div>

            {/* Step 3 */}
            <div className="p-5 rounded-2xl bg-slate-900/40 hover:bg-slate-900/80 border border-white/5 hover:border-yellow-500/30 transition-all duration-300 flex flex-col justify-between group relative overflow-hidden" id="connection-step-03">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-3xl font-extrabold bg-gradient-to-br from-white/20 to-white/5 bg-clip-text text-transparent group-hover:from-white group-hover:to-yellow-400 transition-all duration-500">03</span>
                  <div className="p-2 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                    <Zap className="w-4 h-4 text-yellow-400" />
                  </div>
                </div>
                <h4 className="font-display font-bold text-xs sm:text-sm text-[#00e5ff] uppercase tracking-wide mt-3 mb-2">
                  Cấp Nguồn Mạch LED
                </h4>
                <p className="font-sans text-xs text-slate-400 leading-relaxed font-light">
                  Cấp nguồn thiết bị mạch điều khiển LED để khởi chạy hệ thống điều hành trung tâm và sẵn sàng nhận lệnh cấu hình.
                </p>
              </div>
              <div className="mt-4 h-10 w-full bg-black/40 rounded-lg flex items-center justify-center relative border border-white/5">
                <div className="flex items-center space-x-1.5 text-yellow-400">
                  <Zap className="w-3.5 h-3.5 animate-bounce" />
                  <span className="text-[8px] font-mono text-slate-400">DC INPUT ACTIVE ⚡</span>
                </div>
              </div>
            </div>

            {/* Step 4 */}
            <div className="p-5 rounded-2xl bg-slate-900/40 hover:bg-slate-900/80 border border-white/5 hover:border-neon-blue/30 transition-all duration-300 flex flex-col justify-between group relative overflow-hidden" id="connection-step-04">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-3xl font-extrabold bg-gradient-to-br from-white/20 to-white/5 bg-clip-text text-transparent group-hover:from-white group-hover:to-neon-blue-bright group-hover:text-glow-blue transition-all duration-500">04</span>
                  <div className="p-2 rounded-lg bg-neon-blue/10 border border-neon-blue/20">
                    <Monitor className="w-4 h-4 text-neon-blue-bright" />
                  </div>
                </div>
                <h4 className="font-display font-bold text-xs sm:text-sm text-[#00e5ff] uppercase tracking-wide mt-3 mb-2">
                  Quét Dò Tìm Thiết Bị
                </h4>
                <p className="font-sans text-xs text-slate-400 leading-relaxed font-light">
                  Mở App trên điện thoại hoặc Tool ARGB HSL máy tính để tiến hành quét và dò tìm các thiết bị hiện lên trong danh sách.
                </p>
              </div>
              <div className="mt-4 h-10 w-full bg-black/40 rounded-lg flex items-center justify-center relative overflow-hidden border border-white/5">
                <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[#00e5ff] to-transparent animate-pulse" />
                <span className="text-[8px] font-mono text-slate-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00e5ff] animate-ping" />
                  HSL NETWORK SCANNING...
                </span>
              </div>
            </div>

            {/* Step 5 */}
            <div className="p-5 rounded-2xl bg-slate-900/40 hover:bg-slate-900/80 border border-white/5 hover:border-purple-500/30 transition-all duration-300 flex flex-col justify-between group relative overflow-hidden" id="connection-step-05">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-3xl font-extrabold bg-gradient-to-br from-white/20 to-white/5 bg-clip-text text-transparent group-hover:from-white group-hover:to-purple-400 transition-all duration-500">05</span>
                  <div className="p-2 rounded-lg bg-purple-500/10 border border-purple-500/20">
                    <Sliders className="w-4 h-4 text-purple-400" />
                  </div>
                </div>
                <h4 className="font-display font-bold text-xs sm:text-sm text-[#00e5ff] uppercase tracking-wide mt-3 mb-2">
                  Cấu Hình Port & Loại LED
                </h4>
                <p className="font-sans text-xs text-slate-400 leading-relaxed font-light">
                  Tiến hành cấu hình Port LED, số lượng LED, nguồn, matrix hay strip, có kích hoạt Poi hay không (nếu là mạch mới chưa được cấu hình).
                </p>
              </div>
              <div className="mt-4 h-10 w-full bg-black/40 rounded-lg flex items-center justify-around px-4 border border-white/5">
                <div className="w-12 h-1 bg-slate-800 rounded-full relative">
                  <div className="absolute top-1/2 -translate-y-1/2 left-1/3 w-2.5 h-2.5 rounded-full bg-purple-500" />
                </div>
                <div className="w-12 h-1 bg-slate-800 rounded-full relative">
                  <div className="absolute top-1/2 -translate-y-1/2 left-2/3 w-2.5 h-2.5 rounded-full bg-purple-500" />
                </div>
                <span className="text-[8px] font-mono text-slate-500">CONFIG SLOTS</span>
              </div>
            </div>

            {/* Step 6 */}
            <div className="p-5 rounded-2xl bg-slate-900/40 hover:bg-slate-900/80 border border-white/5 hover:border-emerald-500/30 transition-all duration-300 flex flex-col justify-between group relative overflow-hidden" id="connection-step-06">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-3xl font-extrabold bg-gradient-to-br from-white/20 to-white/5 bg-clip-text text-transparent group-hover:from-white group-hover:to-emerald-400 transition-all duration-500">06</span>
                  <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                    <Code className="w-4 h-4 text-emerald-400" />
                  </div>
                </div>
                <h4 className="font-display font-bold text-xs sm:text-sm text-[#00e5ff] uppercase tracking-wide mt-3 mb-2">
                  Timecode & Nạp Chương Trình
                </h4>
                <p className="font-sans text-xs text-slate-400 leading-relaxed font-light">
                  Đồng bộ thời gian trình diễn (timecode) và tiến hành nạp kịch bản hoặc chương trình chạy hiệu ứng ánh sáng hoàn chỉnh lên mạch.
                </p>
              </div>
              <div className="mt-4 h-10 w-full bg-black/40 rounded-lg flex items-center justify-between px-3 border border-white/5 overflow-hidden">
                <div className="flex items-center space-x-1.5 w-2/3">
                  <div className="h-1 bg-emerald-500 rounded-sm w-full animate-pulse" />
                </div>
                <Play className="w-3 h-3 text-emerald-400 animate-pulse" />
                <span className="text-[8px] font-mono text-slate-500">RUNNING</span>
              </div>
            </div>
          </div>
        </div>

        {/* Hướng dẫn cấp nguồn cho dải LED 5V và 12V / 24V (sơ đồ động dựng từ mô hình 3D của bo). Dùng chung cho 4X và 2X PRO:
            hai sơ đồ nguồn nằm ở vị trí 3 và 4 trong wiringDiagrams của cả hai sản phẩm. */}
        {(productId === "hsl4x" || productId === "hsl2x-pro") && (
          <div className="p-6 sm:p-8 bg-glass border border-white/10 rounded-3xl mb-16 space-y-8" id="detail-voltage-wiring-guide">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
              <h3 className="font-display font-bold text-lg sm:text-xl text-white flex items-center">
                <Zap className="w-5 h-5 text-yellow-400 mr-3 animate-pulse" />
                Hướng Dẫn Cấp Nguồn Cho LED 5V Và LED 12V / 24V
              </h3>
              <span className="text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30 px-3 py-1 rounded-full uppercase tracking-wider self-start md:self-auto">
                Mạch Chạy 5V
              </span>
            </div>

            <p className="font-sans text-xs text-slate-400 leading-relaxed max-w-3xl font-light">
              Mạch {productId === "hsl4x" ? "HSL 4X" : "HSL 2X PRO"} chạy điện <strong className="text-white">5V</strong>. Dải LED 5V dùng chung nguồn với mạch; dải LED <strong className="text-white">12V / 24V</strong> lấy điện từ nguồn riêng của LED, mạch chỉ nối dây tín hiệu và GND. Làm theo sơ đồ tương ứng dưới đây.
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Phương án 1: LED 5V */}
              <div className="p-6 rounded-2xl bg-slate-900/30 border border-white/5 flex flex-col justify-between hover:border-emerald-500/20 transition-all duration-300">
                <div>
                  <div className="flex items-center space-x-2.5 mb-4">
                    <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                      <Check className="w-4 h-4" />
                    </div>
                    <h4 className="font-display font-bold text-sm text-white uppercase tracking-wide">
                      Dải LED 5V: Dùng Chung Nguồn Với Mạch
                    </h4>
                  </div>

                  <ul className="space-y-3 font-sans text-xs text-slate-400 font-light mb-6">
                    <li className="flex items-start">
                      <span className="text-emerald-400 font-mono font-bold mr-2">1.</span>
                      <span>
                        <strong className="text-slate-200">Nguồn điện:</strong> Dùng nguồn <strong className="text-white">DC 5V</strong> có dòng đủ cho tổng số bóng LED. Cực dương nối vào điểm <strong className="text-white">+5V</strong> của mạch và dây +5V của dải LED, cực âm nối vào <strong className="text-white">GND</strong>.
                      </span>
                    </li>
                    <li className="flex items-start">
                      <span className="text-emerald-400 font-mono font-bold mr-2">2.</span>
                      <span>
                        <strong className="text-slate-200">Cấp cho mạch:</strong> Hàn vào điểm <strong className="text-white">+5V / GND</strong>, hoặc cắm cổng USB Type-C. Ngắt nguồn ngoài trước khi cắm USB.
                      </span>
                    </li>
                    <li className="flex items-start">
                      <span className="text-emerald-400 font-mono font-bold mr-2">3.</span>
                      <span>
                        <strong className="text-slate-200">Dữ liệu điều khiển:</strong> Hàn dây <strong className="text-white">DATA (DIN)</strong> của dải LED vào một trong các điểm <strong className="text-white">{productId === "hsl4x" ? "P15 – P18" : "P15, P16"}</strong>.
                      </span>
                    </li>
                    <li className="flex items-start">
                      <span className="text-emerald-400 font-mono font-bold mr-2">4.</span>
                      <span>
                        <strong className="text-slate-200">Dải LED dài:</strong> Đưa nguồn 5V thẳng từ bộ nguồn tới dải LED, bơm thêm nguồn ở cuối dải, và luôn nối chung GND với mạch.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="mt-auto pt-4 border-t border-white/5">
                  <div className="relative group overflow-hidden rounded-xl border border-white/5 bg-black/40 p-2 cursor-pointer" onClick={() => {
                    setActiveView("wiring");
                    setSelectedWiringIndex(3);
                    setIsZoomed(true);
                  }}>
                    <img
                      src={productId === "hsl4x" ? "/img/products/hsl4x/hsl4x-power-5v.webp" : "/img/products/hsl2x-pro/hsl2x-power-5v.webp"}
                      alt="Sơ đồ động: cấp nguồn cho dải LED 5V"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-auto object-cover rounded-lg group-hover:scale-[1.02] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-300">
                      <span className="text-xs font-mono text-white bg-black/80 px-3 py-1.5 rounded-lg border border-white/10 flex items-center">
                        <ZoomIn className="w-3.5 h-3.5 mr-1.5" /> Phóng to sơ đồ
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Phương án 2: LED 12V / 24V */}
              <div className="p-6 rounded-2xl bg-slate-900/30 border border-white/5 flex flex-col justify-between hover:border-yellow-500/20 transition-all duration-300">
                <div>
                  <div className="flex items-center space-x-2.5 mb-4">
                    <div className="p-2 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-400">
                      <Zap className="w-4 h-4" />
                    </div>
                    <h4 className="font-display font-bold text-sm text-white uppercase tracking-wide">
                      Dải LED 12V / 24V: Nguồn Riêng Cho LED
                    </h4>
                  </div>

                  <ul className="space-y-3 font-sans text-xs text-slate-400 font-light mb-6">
                    <li className="flex items-start">
                      <span className="text-yellow-400 font-mono font-bold mr-2">1.</span>
                      <span>
                        <strong className="text-slate-200">Nguồn của dải LED:</strong> Dải LED lấy điện trực tiếp từ nguồn <strong className="text-white">12V / 24V</strong>.
                      </span>
                    </li>
                    <li className="flex items-start">
                      <span className="text-yellow-400 font-mono font-bold mr-2">2.</span>
                      <span>
                        <strong className="text-slate-200">Nguồn của mạch:</strong> Mạch vẫn cần 5V: dùng <strong className="text-white">mạch hạ áp</strong> (12V / 24V xuống 5V) nối vào điểm <strong className="text-white">+5V</strong>, hoặc cấp riêng qua cổng USB Type-C.
                      </span>
                    </li>
                    <li className="flex items-start">
                      <span className="text-yellow-400 font-mono font-bold mr-2">3.</span>
                      <span>
                        <strong className="text-slate-200">Không nối 12V / 24V vào điểm +5V:</strong> điểm +5V chỉ nhận 5V (<strong className="text-red-400">KHÔNG KẾT NỐI</strong> dây nguồn 12V / 24V vào mạch).
                      </span>
                    </li>
                    <li className="flex items-start">
                      <span className="text-yellow-400 font-mono font-bold mr-2">4.</span>
                      <span>
                        <strong className="text-slate-200">Nối chung GND (Rất quan trọng):</strong> GND của nguồn LED, mạch hạ áp, mạch điều khiển và dải LED phải được nối chung với nhau.
                      </span>
                    </li>
                    <li className="flex items-start">
                      <span className="text-yellow-400 font-mono font-bold mr-2">5.</span>
                      <span>
                        <strong className="text-slate-200">Dữ liệu điều khiển:</strong> Hàn dây <strong className="text-white">DATA (DIN)</strong> của dải LED vào một trong các điểm <strong className="text-white">{productId === "hsl4x" ? "P15 – P18" : "P15, P16"}</strong>.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="mt-auto pt-4 border-t border-white/5">
                  <div className="relative group overflow-hidden rounded-xl border border-white/5 bg-black/40 p-2 cursor-pointer" onClick={() => {
                    setActiveView("wiring");
                    setSelectedWiringIndex(4);
                    setIsZoomed(true);
                  }}>
                    <img
                      src={productId === "hsl4x" ? "/img/products/hsl4x/hsl4x-power-12v.webp" : "/img/products/hsl2x-pro/hsl2x-power-12v.webp"}
                      alt="Sơ đồ động: cấp nguồn cho dải LED 12V / 24V"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-auto object-cover rounded-lg group-hover:scale-[1.02] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-300">
                      <span className="text-xs font-mono text-white bg-black/80 px-3 py-1.5 rounded-lg border border-white/10 flex items-center">
                        <ZoomIn className="w-3.5 h-3.5 mr-1.5" /> Phóng to sơ đồ
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Lưu ý kỹ thuật */}
            <div className="p-5 rounded-2xl bg-amber-500/5 border-l-4 border-amber-500 space-y-3 font-sans text-xs">
              <div className="flex items-center space-x-2 text-amber-400 font-bold uppercase tracking-wider font-mono">
                <AlertTriangle className="w-4 h-4 animate-pulse" />
                <span>Lưu Ý Kỹ Thuật</span>
              </div>
              <div className="text-slate-300 space-y-2 leading-relaxed">
                <p>
                  ⚡ <strong className="text-white">Điểm +5V chỉ nhận 5V:</strong> điểm này nối thẳng với phần điều khiển và cổng USB Type-C. Đưa 12V / 24V vào sẽ làm hỏng mạch.
                </p>
                <p>
                  ⚡ Nếu dùng <strong className="text-white">mạch hạ áp</strong>, chọn loại cấp đủ dòng 5V cho mạch điều khiển.
                </p>
                <p>
                  📝 <strong className="text-white">Ghi chú:</strong> Khi dùng nhiều dải LED song song, tất cả phải nối chung GND với mạch để tín hiệu không bị chớp hay sai màu.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Nav list - Browser other items bottom bar */}
        <div className="pt-12 border-t border-white/10 text-center" id="detail-foot-cross-nav">
          <span className="font-mono text-[11px] text-slate-500 uppercase tracking-widest block mb-4">
            KHÁM PHÁ CÁC THÀNH PHẦN KHÁC TRONG SƠ ĐỒ HỆ SINH THÁI
          </span>
          <div className="flex flex-wrap justify-center gap-3" id="cross-nav-buttons">
            {[
              { id: "hsl2x-pro", name: "HSL 2X PRO" },
              { id: "matrix", name: "Matrix Driver Pro" },
              { id: "hsl4x", name: "HSL 4X Matrix" },
              { id: "poi", name: "POI Wand Performance" }
            ]
              .filter((item) => item.id !== productId)
              .map((item) => (
                <button
                  key={item.id}
                  onClick={() => onNavigateToProduct(item.id)}
                  className="px-5 py-2 rounded-xl bg-slate-900 border border-white/5 hover:border-white/20 text-xs font-mono text-slate-400 hover:text-white transition-all cursor-pointer"
                >
                  Xem {item.name} ➔
                </button>
              ))}
          </div>
        </div>

      </div>

      {/* Zoom Modal */}
      {isZoomed && currentItem?.url && (
        <div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-label={`${viewTitle} ${selectedProduct.name}`}
          tabIndex={-1}
          className="fixed inset-0 z-[100] bg-black/95 flex flex-col items-center justify-center p-4 backdrop-blur-md select-none outline-none"
          onClick={() => setIsZoomed(false)}
        >
          {/* Header: tiêu đề + điều khiển zoom + đóng */}
          <div
            className="w-full max-w-5xl flex justify-between items-center gap-3 mb-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="font-display font-bold text-xs sm:text-sm uppercase tracking-wider text-slate-300 truncate">
              {viewTitle} {selectedProduct.name} - {currentItem.label}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={zoomOut}
                disabled={scale <= MIN_SCALE}
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-white/5 text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer disabled:cursor-not-allowed"
                aria-label="Thu nhỏ"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-[10px] font-mono text-slate-400 w-10 text-center tabular-nums">
                {Math.round(scale * 100)}%
              </span>
              <button
                onClick={zoomIn}
                disabled={scale >= MAX_SCALE}
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-white/5 text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer disabled:cursor-not-allowed"
                aria-label="Phóng to"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={resetZoom}
                disabled={scale === 1 && offset.x === 0 && offset.y === 0}
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-white/5 text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer disabled:cursor-not-allowed"
                aria-label="Đặt lại zoom"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <span className="w-px h-5 bg-white/10 mx-1" />
              <button
                onClick={() => setIsZoomed(false)}
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer"
                aria-label="Đóng cửa sổ phóng to"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Khung ảnh + nút điều hướng */}
          <div
            className="w-full max-w-5xl h-[75vh] flex items-center justify-center bg-slate-950 rounded-2xl border border-white/10 p-2 relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            onWheel={(e) => {
              setScale((s) => {
                const next = Math.min(Math.max(s + (e.deltaY < 0 ? 0.25 : -0.25), MIN_SCALE), MAX_SCALE);
                if (next <= 1) setOffset({ x: 0, y: 0 });
                return next;
              });
            }}
          >
            {galleryItems.length > 1 && (
              <>
                <button
                  onClick={() => changeSlide(-1)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10 p-2.5 rounded-full bg-slate-900/80 hover:bg-slate-800 text-white border border-white/10 transition-colors cursor-pointer backdrop-blur-sm"
                  aria-label="Ảnh trước"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={() => changeSlide(1)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 p-2.5 rounded-full bg-slate-900/80 hover:bg-slate-800 text-white border border-white/10 transition-colors cursor-pointer backdrop-blur-sm"
                  aria-label="Ảnh kế tiếp"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
            <img
              src={currentItem.url}
              alt={`${viewTitle} ${selectedProduct.name} - ${currentItem.label} (phóng to)`}
              draggable={false}
              onPointerDown={(e) => {
                if (scale <= 1) return;
                dragRef.current = { startX: e.clientX, startY: e.clientY, ox: offset.x, oy: offset.y };
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                setOffset({
                  x: dragRef.current.ox + (e.clientX - dragRef.current.startX),
                  y: dragRef.current.oy + (e.clientY - dragRef.current.startY),
                });
              }}
              onPointerUp={() => { dragRef.current = null; }}
              onDoubleClick={() => (scale > 1 ? resetZoom() : setScale(2))}
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
                cursor: scale > 1 ? (dragRef.current ? "grabbing" : "grab") : "zoom-in",
                transition: dragRef.current ? "none" : "transform 0.2s ease-out",
              }}
              className="max-w-full max-h-full object-contain will-change-transform touch-none"
            />
          </div>

          {/* Footer: bộ đếm + gợi ý */}
          <div className="mt-3 flex items-center gap-3 text-[10px] font-mono text-slate-500">
            {galleryItems.length > 1 && (
              <span className="text-slate-300 tabular-nums">
                {currentIndex + 1} / {galleryItems.length}
              </span>
            )}
            <span>ESC để đóng · ← → đổi ảnh · cuộn/+− để zoom · kéo để di chuyển</span>
          </div>
        </div>
      )}
    </div>
  );
}
