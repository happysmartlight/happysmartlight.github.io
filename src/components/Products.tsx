import { useState } from "react";
import { Cpu, Zap, Radio, Sliders, Check, ShieldAlert, Award, Eye } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Product } from "../types";
import { discountPercent } from "../price";
import ProductMedia from "./ProductMedia";
import { PRODUCTS_WITH_3D } from "./board3d/products3d";
import ProductShowroom from "./ProductShowroom";

interface ProductsProps {
  onQuoteRequested: (productName: string) => void;
  onViewProductDetails: (productId: string) => void;
  /** Mở thẳng mô hình 3D của sản phẩm (chỉ sản phẩm trong PRODUCTS_WITH_3D). */
  onView3D?: (productId: string) => void;
}

/** Ảnh đầu thẻ: cùng ảnh trang chi tiết / ảnh chia sẻ đang dùng. focus = phần giữ lại khi cắt về 16:9. */
const MEDIA: Record<string, { src: string; alt: string; focus?: string }> = {
  "hsl2x-pro": { src: "/img/products/hsl2x-pro/hsl2x-3d-hero.webp", alt: "Bo mạch HSL 2X PRO, ảnh dựng 3D từ file thiết kế" },
  hsl4x: { src: "/img/products/hsl4x/hsl4x-3d-hero.webp", alt: "Bo mạch HSL 4X, ảnh dựng 3D từ file thiết kế" },
  matrix: { src: "/img/products/matrix/matrix-3d-hero.webp", alt: "Màn hình ma trận LED 64 × 32 hiển thị phổ nhạc, hình pixel và chữ chạy, ảnh dựng 3D" },
  poi: { src: "/img/products/poi/poi-3d-hero.webp", alt: "Thanh Super LED APA102 hai mặt của gậy POI đang sáng, ảnh dựng 3D từ file thiết kế" },
};

export default function Products({ onQuoteRequested, onViewProductDetails, onView3D }: ProductsProps) {
  const [activeTabMap, setActiveTabMap] = useState<Record<string, "features" | "specs">>({
    "hsl2x-pro": "features",
    matrix: "features",
    hsl4x: "features",
    poi: "features",
  });

  const products: Product[] = [
    {
      id: "hsl2x-pro",
      name: "Bộ Điều Khiển ARGB Happy Smart Light 2X PRO",
      price: "850.000 VND",
      originalPrice: "1.200.000 VND",
      description: "Bộ điều khiển ánh sáng độc quyền sử dụng giao thức ARGB HSL tốc độ cao, chuyên dụng cho các dải LED ARGB mật độ lớn. PCB 4 lớp cao cấp, anten rời tầm xa, thiết kế nhỏ gọn 37,5 × 20 mm — tối ưu cho mạch POI mạnh mẽ, bền bỉ và di động.",
      features: [
        "PCB 4 lớp chất liệu cao cấp, thiết kế siêu nhỏ gọn phù hợp mọi đạo cụ cần tối ưu kích thước",
        "Anten rời truyền nhận sóng cực xa và ổn định",
        "Cấp nguồn 5V qua USB Type-C hoặc điểm hàn; đạo cụ dùng pin gắn thêm một mạch sạc mini",
        "2 cổng ra ARGB độc lập, mỗi cổng có điện trở nối tiếp hạn chế sóng phản xạ",
        "Bộ chuyển mức logic tích hợp (Level Shifter 3.3V lên đúng 5.0V chuẩn công nghiệp)",
      ],
      specs: [
        { label: "Vi xử lý", value: "ESP32-S3 Dual-Core 240MHz" },
        { label: "Cấu trúc bo mạch", value: "PCB 4 lớp chất liệu cao cấp, thiết kế nhỏ gọn" },
        { label: "Kết nối không dây", value: "Anten rời truyền nhận sóng cực xa và ổn định" },
        { label: "Nguồn cấp", value: "DC 5V qua USB Type-C hoặc điểm hàn +5V / GND" },
        { label: "Giao thức Gốc", value: "ARGB HSL Sync Protocol (Độc quyền)" },
        { label: "Kích thước", value: "37,5 × 20 mm, dày 1,6 mm" },
      ],
      protocols: ["ARGB HSL Protocol", "xLights DDP", "LedFx Engine", "Art-Net DMX", "E1.31"],
      badge: "Flagship POI",
      glowColor: "yellow",
    },
    {
      id: "hsl4x",
      name: "Bộ Điều Khiển ARGB Happy Smart Light 4X",
      price: "930.000 VND",
      description: "Bộ điều khiển ARGB 4 cổng, điều khiển tối đa 8.192 LED pixel. Chuyên dụng cho matrix pixel, trống led matrix, cờ led matrix sự kiện. Chip ESP32-S3 (Flash 8 MB, PSRAM 8 MB), cấp nguồn 5V qua USB Type-C hoặc điểm hàn, anten rời, có lỗ bắt vít.",
      features: [
        "Điều khiển tối đa 8.192 LED pixel, chia cho 4 cổng (trên 1.024 LED một cổng là chế độ Ultra Power HSL)",
        "4 cổng ra LED ARGB độc lập (P15 – P18), tín hiệu ra mức 5V",
        "Mạch chạy 5V; LED 12V / 24V dùng nguồn riêng của LED, nối chung GND",
        "Cầu chì tự phục hồi và diode chống ngược cực cho phần điều khiển, IC chuyển mức Level Shifter tín hiệu ổn định sắc nét",
        "Chip ESP32-S3 Flash 8 MB, PSRAM 8 MB, anten rời, firmware báo nhiệt độ chip",
      ],
      specs: [
        { label: "Vi xử lý", value: "ESP32-S3 Dual-Core 240MHz" },
        { label: "Số lượng LED", value: "Tối đa 8.192 LED (mỗi cổng tới 2.048)" },
        { label: "Điện áp", value: "DC 5V qua USB Type-C hoặc điểm hàn +5V / GND" },
        { label: "Cổng ra LED", value: "P15, P16 (mặt sau) · P17, P18 (mặt trước)" },
        { label: "Bộ nhớ", value: "Flash 8 MB · PSRAM 8 MB" },
        { label: "Bảo vệ mạch", value: "Cầu chì tự phục hồi 0.5A và diode chống ngược cực cho phần điều khiển" },
      ],
      protocols: ["ARGB HSL Protocol", "xLights DDP", "LedFx Engine", "Art-Net", "E1.31"],
      badge: "4 Cổng · 8.192 LED",
      glowColor: "dual",
    },
    {
      id: "matrix",
      name: "Happy Smart LED Matrix Driver Pro",
      price: "Tùy thời giá linh kiện",
      description: "Bộ lái ma trận LED cabin chuyên dụng với chip ghim tọa độ, tối ưu hiển thị tranh điện LED Matrix, hoạt ảnh chữ xếp động và timeline nhạc sự kiện.",
      features: [
        "Điều khiển trực tiếp các tấm Panel LED (LED Cabin) đồng bộ thời gian thực mượt mà",
        "Bố trí khe SD Micro nạp trước kịch bản đồng bộ offline đa độ phân giải",
        "Phân tách zone điều khiển riêng biệt giữa các mảng ma trận không trễ",
        "Kéo thẳng luồng dữ liệu DDP xLights trực quan cực nhanh thông qua LAN Ethernet",
      ],
      specs: [
        { label: "Vi xử lý", value: "ESP32-S3 High Performance 8MB Flash" },
        { label: "Loại LED hỗ trợ", value: "Các dòng Panel LED/Cabin LED chuyên dụng" },
        { label: "Giao thức nén", value: "ARGB HSL Matrix Stream (Zero Delay)" },
        { label: "Thẻ nhớ mở rộng", value: "Hỗ trợ chuẩn FAT32 lưu trữ hàng nghìn tệp GIF/POV" },
        { label: "Cảm biến điện", value: "Ngắt tải tự động bảo vệ quá nhiệt và ngắn mạch" },
      ],
      protocols: ["ARGB HSL Matrix", "xLights DDP", "Art-Net", "E1.31 multicast", "TPM2.net"],
      badge: "Cho Panel LED",
      glowColor: "blue",
    },
    {
      id: "poi",
      name: "Happy POI Performance Wand (Gậy LED Biêu Diễn)",
      price: "Tùy thời giá linh kiện",
      description: "Gậy múa LED xiếc ảo ảnh POV cầm tay di động siêu bền, pin Lipo sạc tích hợp đồng bộ nhóm múa chuyên dùng sân khấu.",
      features: [
        "Module dải Super LED APA102 độ sáng cao (Tần suất PWM 4.7KHz)",
        "Đồng bộ liên minh sóng Wifi nội bộ AP tự trị giữa các gậy múa liên kết",
        "Đồng hồ thời gian thực RTC pin sạc Type-C siêu trâu múa liên tục 5-8 giờ",
        "Lõi vỏ nhựa Polycarbonate bọc chống rạn vỡ chịu rơi ném va đập mạnh",
      ],
      specs: [
        { label: "Mạch điều khiển", value: "ARGB HSL Controller 2X Pro (ESP32-S3)" },
        { label: "Pin Lithium sạc", value: "Li-poly sạc an toàn chống phồng 4200mAh" },
        { label: "Dung lượng chứa ảnh", value: "Flash 8MB, vùng lưu file khoảng 4,9MB, tối đa 59 ảnh mỗi gậy" },
        { label: "Tốc độ quay", value: "Nghệ nhân quay tay, chỉnh RPM cho từng ảnh bằng POI HSL Studio" },
        { label: "Khối lượng", value: "Nặng 240g tối ưu hóa trọng tâm quăng múa nghệ sĩ" },
      ],
      protocols: ["ARGB HSL POI Sync", "xLights Timeline", "Wireless AP mode", "Offline POV Script"],
      badge: "Nghệ Thuật Di Động",
      glowColor: "pink",
    },
  ];

  const handleTabChange = (productId: string, tab: "features" | "specs") => {
    setActiveTabMap((prev) => ({
      ...prev,
      [productId]: tab,
    }));
  };

  const getGlowBorderClass = (color: string) => {
    switch (color) {
      case "pink":
        return "border-neon-pink/20 hover:border-neon-pink/60 hover:shadow-glow-pink";
      case "blue":
        return "border-neon-blue/20 hover:border-neon-blue/60 hover:shadow-glow-blue";
      case "yellow":
        return "border-neon-yellow/20 hover:border-neon-yellow/60 hover:shadow-glow-yellow";
      case "dual":
        return "border-purple-500/20 hover:border-purple-500/60 hover:shadow-glow-dual";
      default:
        return "border-white/10 hover:border-white/30";
    }
  };

  const getBadgeColor = (color: string) => {
    switch (color) {
      case "pink":
        return "bg-neon-pink-bright/20 text-neon-pink-bright border-neon-pink/30";
      case "blue":
        return "bg-neon-blue-bright/20 text-neon-blue-bright border-neon-blue/30";
      case "yellow":
        return "bg-gradient-to-r from-neon-yellow/20 to-amber-500/10 text-neon-yellow-bright border-neon-yellow/40 shadow-glow-yellow/10";
      case "dual":
        return "bg-purple-500/20 text-purple-300 border-purple-500/30";
      default:
        return "bg-white/10 text-white";
    }
  };

  return (
    <section id="products" className="relative py-[65px] overflow-hidden border-t border-white/5 bg-slate-950/20">
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-cyber-dark to-transparent pointer-events-none -z-10" />
      <div className="absolute bottom-1/4 right-0 w-80 h-80 bg-neon-pink-bright/5 rounded-full blur-[100px] pointer-events-none -z-10" />
      <div className="absolute top-1/4 left-0 w-80 h-80 bg-neon-blue-bright/5 rounded-full blur-[100px] pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10" id="products-heading">
          <div className="max-w-2xl">
            <span className="font-mono text-xs text-[#00f0ff] uppercase tracking-widest font-bold">
              THIẾT BỊ ĐIỀU KHIỂN CHUYÊN DỤNG
            </span>
            <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
              Sản Phẩm Cốt Lõi{" "}
              <span className="bg-gradient-to-r from-neon-pink-bright to-neon-blue-bright bg-clip-text text-transparent">
                Happy Smart Light
              </span>
            </h2>
            <p className="mt-4 text-slate-400 text-sm sm:text-base leading-relaxed">
              Các dòng sản phẩm được hoàn thiện cơ khí tinh xảo, sử dụng linh kiện công nghiệp và phần mềm mở tối ưu hóa độ trễ, sẵn sàng đáp ứng mọi hình thức thi công của bạn.
            </p>
          </div>
        </div>

        {/* Phòng trưng bày 3D: bàn xoay 4 bệ, cùng thứ tự với lưới thẻ bên dưới. */}
        <ProductShowroom onViewProductDetails={onViewProductDetails} />

        {/* Products Grid */}
        <div className="grid lg:grid-cols-2 gap-8" id="products-grid">
          {products
            .map((product) => {
              const activeTab = activeTabMap[product.id] || "features";
              return (
                <motion.div
                  key={product.id}
                  layout
                  initial={{ opacity: 0, scale: 0.98 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true, margin: "-50px" }}
                  transition={{ duration: 0.4 }}
                  className={`bg-glass rounded-3xl p-6 sm:p-8 flex flex-col justify-between border transition-[background-color,border-color,box-shadow] duration-300 relative group overflow-hidden ${getGlowBorderClass(
                    product.glowColor
                  )}`}
                  id={`product-card-${product.id}`}
                >
                  <div>
                    {MEDIA[product.id] && (
                      <ProductMedia
                        {...MEDIA[product.id]}
                        onView3D={onView3D && PRODUCTS_WITH_3D.has(product.id) ? () => onView3D(product.id) : undefined}
                      />
                    )}

                    {/* Top badging & indicators */}
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center space-x-2">
                        <Cpu className={`w-5 h-5 ${
                          product.glowColor === 'pink' 
                            ? 'text-neon-pink-bright' 
                            : product.glowColor === 'yellow'
                              ? 'text-neon-yellow-bright'
                              : 'text-neon-blue-bright'
                        }`} />
                        <span className="font-mono text-[10px] tracking-widest text-slate-500">
                          ID: {product.id.toUpperCase()}-LITE_V4
                        </span>
                      </div>
                      {product.badge && (
                        <span className={`px-3 py-1 rounded-full text-[9px] font-mono tracking-wider uppercase border ${getBadgeColor(product.glowColor)}`}>
                          {product.badge}
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h3 className="font-display font-bold text-xl sm:text-2xl text-white group-hover:text-[#00f0ff] transition-colors duration-300 mb-3">
                      {product.name}
                    </h3>

                    <p className="font-sans text-xs sm:text-sm text-slate-400 font-light leading-relaxed mb-6">
                      {product.description}
                    </p>

                    {/* Supported protocols badges inside card */}
                    <div className="flex flex-wrap gap-1.5 mb-6" id={`product-protocols-${product.id}`}>
                      {product.protocols.map((proto) => (
                        <span
                          key={proto}
                          className="px-2.5 py-0.5 rounded bg-slate-900 border border-white/5 text-[9px] font-mono tracking-wide text-zinc-300"
                        >
                          {proto}
                        </span>
                      ))}
                    </div>

                    {/* Tab Navigation (Features / Spec Details) */}
                    <div className="border-b border-white/5 mb-4 flex space-x-4">
                      <button
                        onClick={() => handleTabChange(product.id, "features")}
                        className={`pb-2 text-xs font-mono uppercase tracking-wider relative cursor-pointer ${activeTab === "features" ? "text-white font-semibold" : "text-slate-500 hover:text-slate-300"
                          }`}
                      >
                        Đặc điểm nổi bật
                        {activeTab === "features" && (
                          <motion.span
                            layoutId={`active-tab-line-${product.id}`}
                            className={`absolute bottom-0 left-0 right-0 h-[2px] ${
                              product.glowColor === "pink" 
                                ? "bg-neon-pink" 
                                : product.glowColor === "yellow"
                                  ? "bg-neon-yellow"
                                  : "bg-neon-blue"
                            }`}
                          />
                        )}
                      </button>
                      <button
                        onClick={() => handleTabChange(product.id, "specs")}
                        className={`pb-2 text-xs font-mono uppercase tracking-wider relative cursor-pointer ${activeTab === "specs" ? "text-white font-semibold" : "text-slate-500 hover:text-slate-300"
                          }`}
                      >
                        Thông số kỹ thuật
                        {activeTab === "specs" && (
                          <motion.span
                            layoutId={`active-tab-line-${product.id}`}
                            className={`absolute bottom-0 left-0 right-0 h-[2px] ${
                              product.glowColor === "pink" 
                                ? "bg-neon-pink" 
                                : product.glowColor === "yellow"
                                  ? "bg-neon-yellow"
                                  : "bg-neon-blue"
                            }`}
                          />
                        )}
                      </button>
                    </div>

                    {/* Tab Content Display */}
                    <div className="min-h-[160px] pb-6" id={`product-details-tab-${product.id}`}>
                      <AnimatePresence mode="wait">
                        {activeTab === "features" ? (
                          <motion.ul
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -5 }}
                            transition={{ duration: 0.15 }}
                            className="space-y-2.5"
                          >
                            {product.features.map((feat, fIdx) => (
                              <li key={fIdx} className="flex items-start text-xs text-slate-300 font-sans leading-relaxed">
                                <span className={`w-5 h-5 rounded-full flex items-center justify-center p-0.5 mt-0.5 mr-2.5 ${
                                  product.glowColor === "pink" 
                                    ? "bg-neon-pink/10" 
                                    : product.glowColor === "yellow"
                                      ? "bg-neon-yellow/10"
                                      : "bg-neon-blue/10"
                                }`}>
                                  <Check className={`w-3.5 h-3.5 ${
                                    product.glowColor === "pink" 
                                      ? "text-neon-pink-bright" 
                                      : product.glowColor === "yellow"
                                        ? "text-neon-yellow-bright"
                                        : "text-neon-blue-bright"
                                  }`} />
                                </span>
                                <span>{feat}</span>
                              </li>
                            ))}
                          </motion.ul>
                        ) : (
                          <motion.div
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -5 }}
                            transition={{ duration: 0.15 }}
                            className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5"
                          >
                            {product.specs.map((spec, sIdx) => (
                              <div key={sIdx} className="p-2 rounded-lg bg-slate-900/40 border border-white/5 font-mono">
                                <span className="block text-[9px] text-slate-500 uppercase tracking-wider">{spec.label}</span>
                                <span className="text-xs text-white block mt-0.5">{spec.value}</span>
                              </div>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* Pricing / CTA button */}
                  <div className="pt-4 border-t border-white/5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-mono text-slate-500 uppercase">
                        {product.originalPrice ? "Giá khuyến mãi" : "Giá bán lẻ đề xuất"}
                      </span>
                      <span className="text-sm font-display font-semibold text-[#00f0ff] uppercase tracking-wider">
                        {product.price}
                      </span>
                      {product.originalPrice && (
                        <span className="flex items-center gap-1.5 mt-0.5">
                          <s className="text-[11px] font-mono text-slate-500">
                            <span className="sr-only">Giá gốc </span>
                            {product.originalPrice}
                          </s>
                          <span className="px-1.5 py-px rounded text-[9px] font-mono font-bold bg-neon-pink/20 text-neon-pink-bright border border-neon-pink/40">
                            -{discountPercent(product.price, product.originalPrice)}%
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap gap-2" id={`btn-group-product-${product.id}`}>
                      <button
                        onClick={() => onViewProductDetails(product.id)}
                        className="py-3 px-4.5 rounded-xl font-display text-xs font-bold uppercase tracking-wider cursor-pointer text-center whitespace-nowrap transition-all duration-300 bg-white/5 text-slate-300 border border-white/10 hover:border-white/20 hover:bg-white/10 hover:text-white flex items-center justify-center space-x-1.5"
                        id={`btn-product-details-${product.id}`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Xem Chi Tiết</span>
                      </button>

                      <button
                        onClick={() => onQuoteRequested(product.name)}
                        className={`py-3 px-5 rounded-xl font-display text-xs font-bold uppercase tracking-wider cursor-pointer text-center whitespace-nowrap transition-all duration-300 flex-1 sm:flex-none ${
                          product.glowColor === "pink"
                            ? "bg-neon-pink/15 text-neon-pink-bright border border-neon-pink/35 hover:bg-neon-pink hover:text-white"
                            : product.glowColor === "yellow"
                              ? "bg-neon-yellow/15 text-neon-yellow-bright border border-neon-yellow/35 hover:bg-neon-yellow hover:text-white"
                              : product.glowColor === "blue"
                                ? "bg-neon-blue/15 text-neon-blue-bright border border-neon-blue/35 hover:bg-neon-blue hover:text-white"
                                : "bg-purple-500/15 text-purple-300 border border-purple-500/35 hover:bg-purple-500 hover:text-white"
                          }`}
                        id={`btn-product-quote-${product.id}`}
                      >
                        Báo Giá & Setup
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
        </div>
      </div>
    </section>
  );
}
