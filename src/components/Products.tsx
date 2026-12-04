import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ChevronDown, Eye, Rotate3d } from "lucide-react";
import { usePrefersReducedMotion } from "../hooks/perf";
import { discountPercent } from "../price";
import ProductMedia from "./ProductMedia";
import { PRODUCTS_WITH_3D } from "./board3d/products3d";
import { canRun3D, hasFinePointer, qualityTier } from "./scene3d/support";
import { SHOWROOM_ITEMS, SHOWROOM_STOPS } from "./scene3d/showroomSteps";
import type { ShowroomEngine } from "./scene3d/showroomEngine";

interface ProductsProps {
  onQuoteRequested: (productName: string) => void;
  onViewProductDetails: (productId: string) => void;
  /** Mở thẳng mô hình 3D của sản phẩm (chỉ sản phẩm trong PRODUCTS_WITH_3D). */
  onView3D?: (productId: string) => void;
}

type Tone = "yellow" | "dual" | "blue" | "pink";

/**
 * Thông tin tóm gọn từng sản phẩm. Thứ tự = thứ tự bệ trên bàn xoay (SHOWROOM_ITEMS). Chỉ ghi điều đã có trên trang
 * chi tiết (ProductDetailsPage.tsx); nhắc tới số LED của chế độ Ultra Power HSL thì kèm nhắc tản nhiệt.
 */
const PRODUCTS: {
  id: (typeof SHOWROOM_ITEMS)[number];
  label: string;
  name: string;
  badge: string;
  summary: string;
  highlights: { label: string; value: string }[];
  note?: string;
  protocols: string[];
  price: string;
  originalPrice?: string;
  tone: Tone;
  media: { src: string; alt: string };
}[] = [
  {
    id: "hsl2x-pro",
    label: "HSL 2X PRO",
    name: "Bộ Điều Khiển ARGB Happy Smart Light 2X PRO",
    badge: "Flagship POI",
    summary: "PCB 4 lớp, anten rời tầm xa, siêu nhỏ gọn: tối ưu cho gậy POI và đạo cụ di động.",
    highlights: [
      { label: "Vi xử lý", value: "ESP32-S3 240 MHz" },
      { label: "Cổng ra", value: "2 cổng ARGB" },
      { label: "Kích thước", value: "37,5 × 20 mm" },
    ],
    protocols: ["ARGB HSL", "xLights DDP", "LedFx", "Art-Net", "E1.31"],
    price: "850.000 VND",
    originalPrice: "1.200.000 VND",
    tone: "yellow",
    media: { src: "/img/products/hsl2x-pro/hsl2x-3d-hero.webp", alt: "Bo mạch HSL 2X PRO, ảnh dựng 3D từ file thiết kế" },
  },
  {
    id: "hsl4x",
    label: "HSL 4X",
    name: "Bộ Điều Khiển ARGB Happy Smart Light 4X",
    badge: "4 Cổng · 8.192 LED",
    summary: "4 cổng ARGB cho matrix pixel, trống LED matrix, cờ LED matrix sự kiện.",
    highlights: [
      { label: "Số LED", value: "Tới 8.192 LED*" },
      { label: "Cổng ra", value: "P15 – P18" },
      { label: "Bộ nhớ", value: "8 MB Flash · 8 MB PSRAM" },
    ],
    note: "* Trên 1.024 LED một cổng là chế độ Ultra Power HSL: cần tản nhiệt cho chip ESP32-S3.",
    protocols: ["ARGB HSL", "xLights DDP", "LedFx", "Art-Net", "E1.31"],
    price: "930.000 VND",
    tone: "dual",
    media: { src: "/img/products/hsl4x/hsl4x-3d-hero.webp", alt: "Bo mạch HSL 4X, ảnh dựng 3D từ file thiết kế" },
  },
  {
    id: "matrix",
    label: "Matrix Driver",
    name: "Happy Smart LED Matrix Driver Pro",
    badge: "Cho Panel LED",
    summary: "Lái tấm Panel LED cho tranh điện LED Matrix, chữ xếp động và timeline nhạc sự kiện.",
    highlights: [
      { label: "Vi xử lý", value: "ESP32-S3 · 8 MB Flash" },
      { label: "Dữ liệu", value: "xLights DDP" },
      { label: "Lưu trữ", value: "Thẻ MicroSD FAT32" },
    ],
    protocols: ["ARGB HSL Matrix", "xLights DDP", "Art-Net", "E1.31", "TPM2.net"],
    price: "Tùy thời giá linh kiện",
    tone: "blue",
    media: { src: "/img/products/matrix/matrix-3d-hero.webp", alt: "Màn hình ma trận LED 64 × 32 hiển thị phổ nhạc, hình pixel và chữ chạy, ảnh dựng 3D" },
  },
  {
    id: "poi",
    label: "POI Wand",
    name: "Happy POI Performance Wand (Gậy LED Biểu Diễn)",
    badge: "Nghệ Thuật Di Động",
    summary: "Gậy múa LED vẽ ảo ảnh POV, pin sạc tích hợp, đồng bộ cả nhóm múa trên sân khấu.",
    highlights: [
      { label: "Thanh LED", value: "APA102 · 2 × 160 LED" },
      { label: "Pin sạc", value: "4200 mAh" },
      { label: "Bộ nhớ ảnh", value: "Tối đa 59 ảnh" },
    ],
    protocols: ["ARGB HSL POI Sync", "xLights Timeline", "Wireless AP", "Offline POV"],
    price: "Tùy thời giá linh kiện",
    tone: "pink",
    media: { src: "/img/products/poi/poi-3d-hero.webp", alt: "Thanh Super LED APA102 hai mặt của gậy POI đang sáng, ảnh dựng 3D từ file thiết kế" },
  },
];
type ProductInfo = (typeof PRODUCTS)[number];
const N = PRODUCTS.length;

const TONE: Record<Tone, { text: string; border: string; badge: string; dot: string; primary: string; hover: string }> = {
  yellow: {
    text: "text-neon-yellow-bright",
    border: "border-neon-yellow/30",
    badge: "border-neon-yellow/40 bg-neon-yellow/15 text-neon-yellow-bright",
    dot: "bg-neon-yellow shadow-[0_0_8px_#fbbf24]",
    primary: "border-neon-yellow/50 bg-neon-yellow/20 text-neon-yellow-bright hover:bg-neon-yellow hover:text-slate-950",
    hover: "hover:border-neon-yellow/50",
  },
  dual: {
    text: "text-purple-300",
    border: "border-purple-500/30",
    badge: "border-purple-500/40 bg-purple-500/15 text-purple-300",
    dot: "bg-purple-500 shadow-[0_0_8px_#a855f7]",
    primary: "border-purple-500/50 bg-purple-500/20 text-purple-200 hover:bg-purple-500 hover:text-white",
    hover: "hover:border-purple-500/50",
  },
  blue: {
    text: "text-neon-blue-bright",
    border: "border-neon-blue/30",
    badge: "border-neon-blue/40 bg-neon-blue/15 text-neon-blue-bright",
    dot: "bg-neon-blue shadow-[0_0_8px_#00e5ff]",
    primary: "border-neon-blue/50 bg-neon-blue/20 text-neon-blue-bright hover:bg-neon-blue hover:text-slate-950",
    hover: "hover:border-neon-blue/50",
  },
  pink: {
    text: "text-neon-pink-bright",
    border: "border-neon-pink/30",
    badge: "border-neon-pink/40 bg-neon-pink/15 text-neon-pink-bright",
    dot: "bg-neon-pink shadow-[0_0_8px_#ff2d95]",
    primary: "border-neon-pink/50 bg-neon-pink/20 text-neon-pink-bright hover:bg-neon-pink hover:text-white",
    hover: "hover:border-neon-pink/50",
  },
};

function Heading({ big = false }: { big?: boolean }) {
  return (
    <>
      <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#00f0ff]">Thiết bị điều khiển chuyên dụng</span>
      <h2 className={`mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl ${big ? "lg:text-5xl" : ""}`}>
        Sản Phẩm Cốt Lõi{" "}
        <span className="bg-gradient-to-r from-neon-pink-bright to-neon-blue-bright bg-clip-text text-transparent">Happy Smart Light</span>
      </h2>
      <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
        Các dòng sản phẩm được hoàn thiện cơ khí tinh xảo, sử dụng linh kiện công nghiệp và phần mềm mở tối ưu hóa độ trễ, sẵn sàng đáp ứng mọi hình thức thi công của bạn.
      </p>
    </>
  );
}

/**
 * Phần Sản phẩm. HTML tĩnh (SSR) = tiêu đề + 4 hàng (ảnh dựng 3D + thẻ tóm tắt). Máy đủ khoẻ (scene3d/support) thì
 * section dài ra thành khung dính full màn hình như hero: bàn xoay 4 bệ (scene3d/showroomEngine.ts), cuộn tới đâu
 * bàn xoay đưa sản phẩm đó ra trước, thẻ tóm tắt của sản phẩm hiện theo ("Xem chi tiết" mở trang sản phẩm). Thanh số
 * 01–04 (bên phải trên máy tính, dưới thanh menu trên điện thoại; ẩn khi tiêu đề còn hiện) nhảy thẳng tới sản phẩm.
 */
export default function Products({ onQuoteRequested, onViewProductDetails, onView3D }: ProductsProps) {
  const [mode, setMode] = useState<"static" | "3d">("static");
  const [step, setStep] = useState(-1);
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const introBoxRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLOListElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const reduced = usePrefersReducedMotion();
  const actions = { onQuoteRequested, onViewProductDetails, onView3D };

  useEffect(() => {
    if (canRun3D()) setMode("3d");
  }, []);

  // Engine chỉ tải khi phần này sắp cuộn tới.
  useEffect(() => {
    const host = hostRef.current;
    const section = sectionRef.current;
    if (mode !== "3d" || !host || !section) return;
    let cancelled = false;
    let engine: ShowroomEngine | null = null;
    const fail = () => {
      if (cancelled) return;
      engine?.dispose();
      engine = null;
      setMode("static");
    };
    const start = () => {
      import("./scene3d/showroomEngine")
        .then(({ createShowroomEngine }) => {
          if (cancelled) return;
          engine = createShowroomEngine({
            host,
            section,
            quality: qualityTier(),
            interactive: hasFinePointer(),
            overlays: { intro: introRef.current, introBox: introBoxRef.current, rail: railRef.current, hint: hintRef.current, cards: cardRefs.current },
            onStep: (s) => !cancelled && setStep(s),
            onReady: () => {},
            onError: fail,
          });
          if (import.meta.env.DEV) (window as unknown as { __hslShowroom?: ShowroomEngine }).__hslShowroom = engine;
        })
        .catch(fail);
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          start();
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(section);
    return () => {
      cancelled = true;
      io.disconnect();
      engine?.dispose();
    };
  }, [mode]);

  /** Cuộn thẳng tới sản phẩm i (cùng công thức vị trí cuộn với engine). */
  const jump = (i: number) => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    if (!section || !sticky) return;
    const total = section.offsetHeight - sticky.clientHeight;
    const top = section.getBoundingClientRect().top + window.scrollY + SHOWROOM_STOPS[i] * total;
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  };

  if (mode === "static") return <StaticProducts {...actions} />;

  return (
    <section id="products" ref={sectionRef} className="group/prod relative h-[440svh] border-t border-white/5 md:h-[500svh]">
      <div ref={stickyRef} className="sticky top-0 isolate h-svh min-h-[600px] overflow-hidden bg-cyber-dark">
        {/* Ảnh chụp toàn cảnh mở đầu: hiện trong lúc tải cảnh 3D (canvas hiện dần đè lên). */}
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet="/img/home/products-3d-m.webp" />
          <img src="/img/home/products-3d.webp" alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        </picture>
        <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-cyber-dark to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-cyber-dark to-transparent" />

        {/* Mở đầu: tiêu đề phần + lớp tối phía sau, mờ dần khi bàn xoay đưa sản phẩm 1 ra (engine ghi opacity / transform). */}
        <div ref={introRef} className="pointer-events-none absolute inset-0 z-10">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[62%] bg-gradient-to-b from-cyber-dark via-cyber-dark/80 to-transparent md:landscape:hidden" />
          <div aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-[58%] bg-gradient-to-r from-cyber-dark from-10% via-cyber-dark/80 via-45% to-transparent md:landscape:block" />
          <div className="relative mx-auto flex h-full max-w-7xl items-start px-4 pt-24 sm:px-6 sm:pt-28 md:landscape:items-center md:landscape:pt-0 lg:px-8">
            <div ref={introBoxRef} className="max-w-xl">
              <Heading big />
              <ul className="mt-5 hidden flex-wrap gap-2 sm:flex">
                {PRODUCTS.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-1.5 rounded-md border border-white/10 bg-slate-950/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-slate-300">
                    <span className={`font-bold ${TONE[p.tone].text}`}>0{i + 1}</span>
                    {p.label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Thẻ tóm tắt từng sản phẩm: điện thoại / màn dọc nằm dưới đáy (chừa góc phải dưới cho nút Zalo + lên đầu
            trang), màn ngang từ md: bên trái giữa khung. Engine đo các khung này để đặt sản phẩm vào phần còn trống. */}
        <div className="pointer-events-none absolute inset-0 z-10">
          <div className="relative mx-auto h-full max-w-7xl px-4 sm:px-6 lg:px-8">
            {PRODUCTS.map((p, i) => (
              <div
                key={p.id}
                className="absolute bottom-4 left-3 right-[72px] sm:bottom-6 sm:left-6 md:landscape:bottom-auto md:landscape:left-6 md:landscape:right-auto md:landscape:top-1/2 md:landscape:w-[25rem] md:landscape:-translate-y-1/2 lg:landscape:left-8"
              >
                <div
                  ref={(el) => {
                    cardRefs.current[i] = el;
                  }}
                  style={{ opacity: 0, visibility: "hidden" }}
                  className="mx-auto max-w-md md:landscape:mx-0"
                >
                  <ProductSummary p={p} i={i} {...actions} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10">
          <div className="mx-auto flex max-w-7xl px-4 sm:px-6 lg:px-8">
            <div ref={hintRef} className="flex flex-col items-start gap-1 font-mono text-[11px] uppercase tracking-widest text-slate-400">
              <span>Cuộn để xoay qua 4 sản phẩm</span>
              <ChevronDown className="h-4 w-4 animate-bounce text-neon-blue-bright" />
            </div>
          </div>
        </div>

        {/* Thanh chọn sản phẩm, ẩn khi tiêu đề còn hiện. Máy tính (màn ngang): cột bên phải. Điện thoại / màn dọc: hàng số dưới thanh menu. */}
        <nav
          aria-label="Chọn sản phẩm"
          className="absolute inset-x-0 top-[76px] z-20 transition-opacity duration-500 group-data-[intro=1]/prod:pointer-events-none group-data-[intro=1]/prod:opacity-0 md:landscape:inset-x-auto md:landscape:right-6 md:landscape:top-1/2 md:landscape:-translate-y-1/2 lg:landscape:right-8"
        >
          <ol
            ref={railRef}
            className="mx-auto flex w-max gap-1 rounded-full border border-white/10 bg-slate-950/85 p-1 md:landscape:flex-col md:landscape:gap-0.5 md:landscape:rounded-2xl md:landscape:p-1.5 md:landscape:backdrop-blur-md"
          >
            {PRODUCTS.map((p, i) => {
              const on = i === step;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-current={on ? "step" : undefined}
                    onClick={() => jump(i)}
                    className={`flex cursor-pointer items-center gap-2 rounded-full px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors md:landscape:w-full md:landscape:rounded-xl md:landscape:px-3 md:landscape:py-2 ${
                      on ? "bg-white/10 text-white" : "text-slate-500 hover:bg-white/5 hover:text-slate-200"
                    }`}
                  >
                    <span className={`font-bold ${on ? TONE[p.tone].text : ""}`}>0{i + 1}</span>
                    <span className={`${on ? "inline" : "hidden"} md:landscape:inline`}>{p.label}</span>
                    <span aria-hidden="true" className={`hidden h-1.5 w-1.5 rounded-full md:landscape:ml-auto md:landscape:block ${on ? TONE[p.tone].dot : "bg-white/10"}`} />
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </section>
  );
}

interface SummaryProps extends ProductsProps {
  p: ProductInfo;
  i: number;
  /** Bản tĩnh: thẻ nằm cạnh ảnh, không cần nền đặc. */
  flat?: boolean;
}

/** Thẻ tóm tắt: tên, 3 thông số chính, giá, nút Xem chi tiết / Báo giá / Xoay 3D. */
function ProductSummary({ p, i, flat = false, onQuoteRequested, onViewProductDetails, onView3D }: SummaryProps) {
  const tone = TONE[p.tone];
  const off = p.originalPrice ? discountPercent(p.price, p.originalPrice) : 0;
  const has3D = !!onView3D && PRODUCTS_WITH_3D.has(p.id);
  return (
    <article
      id={`product-card-${p.id}`}
      className={`rounded-2xl border p-4 sm:p-5 ${tone.border} ${flat ? "bg-slate-950/60" : "bg-slate-950/85 shadow-2xl md:backdrop-blur-md"}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="truncate font-mono text-[11px] uppercase tracking-widest text-slate-400">
          <span className={`font-bold ${tone.text}`}>0{i + 1}</span>
          <span className="text-slate-600">
            <span className="hidden sm:inline"> / 0{N}</span> ·{" "}
          </span>
          {p.label}
        </p>
        <span className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-wider ${tone.badge}`}>{p.badge}</span>
      </div>
      <h3 className="mt-2.5 font-display text-[15px] font-bold leading-snug text-white sm:text-xl">{p.name}</h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300 sm:text-sm">{p.summary}</p>
      <dl className="mt-3 grid grid-cols-3 gap-1.5">
        {p.highlights.map((h) => (
          <div key={h.label} className="rounded-lg border border-white/5 bg-slate-900/70 px-2 py-1.5">
            <dt className="font-mono text-[9px] uppercase tracking-wider text-slate-500">{h.label}</dt>
            <dd className="mt-0.5 text-[11px] font-semibold leading-tight text-white sm:text-xs">{h.value}</dd>
          </div>
        ))}
      </dl>
      {p.note && <p className="mt-2 text-[11px] leading-snug text-slate-400">{p.note}</p>}
      <ul className="mt-3 hidden flex-wrap gap-1 sm:flex">
        {p.protocols.map((proto) => (
          <li key={proto} className="rounded border border-white/5 bg-slate-900 px-2 py-0.5 font-mono text-[9px] tracking-wide text-zinc-300">
            {proto}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-end justify-between gap-3 border-t border-white/5 pt-3">
        <div className="min-w-0">
          <span className="block font-mono text-[10px] uppercase text-slate-500">{p.originalPrice ? "Giá khuyến mãi" : "Giá bán lẻ đề xuất"}</span>
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-display text-sm font-semibold uppercase tracking-wider text-[#00f0ff]">{p.price}</span>
            {p.originalPrice && (
              <span className="flex items-center gap-1.5">
                <s className="font-mono text-[11px] text-slate-500">
                  <span className="sr-only">Giá gốc </span>
                  {p.originalPrice}
                </s>
                {off > 0 && (
                  <span className="rounded border border-neon-pink/40 bg-neon-pink/20 px-1.5 py-px font-mono text-[9px] font-bold text-neon-pink-bright">-{off}%</span>
                )}
              </span>
            )}
          </span>
        </div>
        {has3D && (
          <button
            type="button"
            onClick={() => onView3D?.(p.id)}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-wider text-slate-200 transition-colors hover:border-white/40 hover:text-white"
          >
            <Rotate3d className="h-3.5 w-3.5" />
            Xoay 3D
          </button>
        )}
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => onViewProductDetails(p.id)}
          id={`btn-product-details-${p.id}`}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 font-display text-xs font-bold uppercase tracking-wider transition-colors ${tone.primary}`}
        >
          <Eye className="h-3.5 w-3.5" />
          Xem chi tiết
        </button>
        <button
          type="button"
          onClick={() => onQuoteRequested(p.name)}
          id={`btn-product-quote-${p.id}`}
          className="flex-1 cursor-pointer whitespace-nowrap rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-slate-200 transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white"
        >
          Báo giá & Setup
        </button>
      </div>
    </article>
  );
}

/** Bản tĩnh (SSR, máy không chạy 3D, "giảm chuyển động"): 4 hàng, mỗi hàng ảnh dựng 3D của sản phẩm + thẻ tóm tắt. */
function StaticProducts(actions: ProductsProps) {
  return (
    <section id="products" className="relative overflow-hidden border-t border-white/5 bg-slate-950/20 py-[65px]">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-cyber-dark to-transparent" />
      <div className="pointer-events-none absolute bottom-1/4 right-0 -z-10 h-80 w-80 rounded-full bg-neon-pink-bright/5 blur-[100px]" />
      <div className="pointer-events-none absolute left-0 top-1/4 -z-10 h-80 w-80 rounded-full bg-neon-blue-bright/5 blur-[100px]" />
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-12 max-w-2xl" id="products-heading">
          <Heading />
        </div>
        <div className="space-y-10 md:space-y-14">
          {PRODUCTS.map((p, i) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.4 }}
              className="grid items-center gap-5 md:grid-cols-[1.15fr_1fr] md:gap-8"
            >
              <div className={i % 2 ? "md:order-2" : ""}>
                <ProductMedia
                  src={p.media.src}
                  alt={p.media.alt}
                  className="mb-0"
                  onView3D={actions.onView3D && PRODUCTS_WITH_3D.has(p.id) ? () => actions.onView3D?.(p.id) : undefined}
                />
              </div>
              <ProductSummary p={p} i={i} flat {...actions} onView3D={undefined} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
