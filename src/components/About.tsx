import { useEffect, useRef, useState } from "react";
import { ChevronDown, Cpu, ShieldCheck, Sparkles, Orbit, Timer, LayoutGrid, Wifi, Crosshair } from "lucide-react";
import { usePrefersReducedMotion } from "../hooks/perf";
import { canRun3D, hasFinePointer, qualityTier } from "./scene3d/support";
import { ABOUT_STOPS } from "./scene3d/aboutSteps";
import { useLazyEngine } from "./scene3d/useLazyEngine";
import type { AboutEngine } from "./scene3d/aboutEngine";

// Counts from 0 up to `value` once the element scrolls into view (easeOutCubic).
// Honors reduced-motion by jumping straight to the final value.
function CountUp({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  duration = 1400,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const begin = () => {
      if (started.current) return;
      started.current = true;
      if (reduced) {
        setDisplay(value);
        return;
      }
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setDisplay(value * eased);
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    if (typeof IntersectionObserver === "undefined") {
      begin();
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          begin();
          obs.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [value, decimals, duration, reduced]);

  return (
    <span ref={ref}>
      {prefix}
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/**
 * 4 thẻ, mỗi thẻ một hình của cảnh 3D (scene3d/aboutEngine.ts, cùng thứ tự): chip, quỹ đạo, ma trận, khiên.
 * `hud` = dòng thông số cuối thẻ: chỉ ghi điều đã có trên trang (hero, trang sản phẩm).
 */
const brandPillars = [
  {
    Icon: Cpu,
    iconClass: "text-neon-blue-bright",
    title: "Công Nghệ Hiện Đại",
    desc: "Trang bị chip ESP32-S3 hai nhân 240MHz, tích hợp bộ chuyển đổi mức logic điện áp (Level Shifter) chuẩn công nghiệp bảo vệ tín hiệu không bị suy hao trên dây dài.",
    short: "Công nghệ",
    hud: "ESP32-S3 · 2 nhân · 240 MHz",
    accent: "text-neon-blue-bright",
    seg: "bg-neon-blue",
    active: "border-neon-blue/50 shadow-[0_0_48px_-16px_rgba(0,229,255,0.55)]",
    glow: "bg-neon-blue/5",
    bar: "bg-gradient-to-r from-neon-blue to-cyan-400",
    numShadow: "drop-shadow-[0_0_16px_rgba(0,229,255,0.55)]",
  },
  {
    Icon: Orbit,
    iconClass: "text-neon-pink-bright",
    title: "Hệ Sinh Thái Mở",
    desc: "Hỗ trợ toàn diện các nền tảng ARGB HSL, xLights, LedFx kết nối qua Wi-Fi 2.4Ghz tốc độ cao, cho phép phối ghép và điều khiển không giới hạn mọi loại thiết bị ánh sáng nghệ thuật.",
    short: "Hệ sinh thái",
    hud: "ARGB HSL · xLights · LedFx · Wi-Fi 2,4 GHz",
    accent: "text-neon-pink-bright",
    seg: "bg-neon-pink",
    active: "border-neon-pink/50 shadow-[0_0_48px_-16px_rgba(255,45,149,0.55)]",
    glow: "bg-neon-pink/5",
    bar: "bg-gradient-to-r from-neon-pink to-fuchsia-400",
    numShadow: "drop-shadow-[0_0_16px_rgba(255,45,149,0.55)]",
  },
  {
    Icon: Sparkles,
    iconClass: "text-amber-400",
    title: "Sáng Tạo Vô Tận",
    desc: "Tạo lập hiệu ứng ánh sáng động theo thời gian thực (real-time music visualizer), ma trận màu sắc LED Matrix rực rỡ, hay đồng bộ timeline biểu diễn nhạc nước, nhạc hội chuyên nghiệp.",
    short: "Sáng tạo",
    hud: "Ma trận 128 × 64 = 8.192 LED",
    accent: "text-amber-400",
    seg: "bg-amber-400",
    active: "border-amber-500/50 shadow-[0_0_48px_-16px_rgba(245,158,11,0.5)]",
    glow: "bg-amber-500/5",
    bar: "bg-gradient-to-r from-amber-400 to-orange-400",
    numShadow: "drop-shadow-[0_0_16px_rgba(245,158,11,0.55)]",
  },
  {
    Icon: ShieldCheck,
    iconClass: "text-emerald-400",
    title: "Đáng Tin Cậy & Bền Bỉ",
    desc: "Sản phẩm được tối ưu mạch lọc nhiễu, bảo vệ quá nhiệt, bảo vệ phân cực ngược, đảm bảo hệ thống LED hoạt động liên tục 24/7 dưới mọi điều kiện sân khấu phức tạp.",
    short: "Bền bỉ",
    hud: "Hoạt động liên tục 24/7",
    accent: "text-emerald-400",
    seg: "bg-emerald-400",
    active: "border-emerald-500/50 shadow-[0_0_48px_-16px_rgba(16,185,129,0.5)]",
    glow: "bg-emerald-500/5",
    bar: "bg-gradient-to-r from-emerald-400 to-teal-400",
    numShadow: "drop-shadow-[0_0_16px_rgba(16,185,129,0.55)]",
  },
];

/** Ảnh chụp sẵn từng hình (thẻ của bản tĩnh; chụp từ chính engine, xem AI_CLAUDE.md mục 7). */
const POSTERS = [1, 2, 3, 4].map((n) => `/img/home/about-3d-${n}.webp`);

const stats = [
  {
    icon: Timer,
    iconColor: "text-neon-pink-bright",
    numClass: "text-neon-pink-bright text-glow-pink",
    prefix: "< ",
    value: 0.5,
    decimals: 1,
    suffix: "ms",
    label: "Độ Trễ Tín Hiệu (DDP)",
  },
  {
    icon: LayoutGrid,
    iconColor: "text-slate-300",
    numClass: "text-white",
    value: 8192,
    decimals: 0,
    suffix: "+",
    label: "Số Điểm LED Độc Lập / Mạch 4X",
  },
  {
    icon: Wifi,
    iconColor: "text-neon-blue-bright",
    numClass: "text-neon-blue-bright text-glow-blue",
    value: 100,
    decimals: 0,
    suffix: "%",
    label: "Đồng Bộ Wi-Fi/Ethernet ",
  },
  {
    icon: Crosshair,
    iconColor: "text-amber-400",
    numClass: "text-amber-400 text-glow-yellow",
    prefix: "± ",
    value: 1,
    decimals: 0,
    suffix: " ms",
    label: "Độ Chính Xác Timecode",
  },
];

function Heading({ big = false }: { big?: boolean }) {
  return (
    <>
      <span className="font-mono text-xs font-bold uppercase tracking-widest text-neon-blue-bright">Về Happy Smart Light</span>
      <h2 className={`mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl ${big ? "lg:text-5xl" : ""}`}>
        Kỷ Nguyên Mới Của{" "}
        <span className="bg-gradient-to-r from-neon-pink-bright to-neon-blue-bright bg-clip-text text-transparent">Ánh Sáng Thông Minh</span>
      </h2>
      <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
        Chúng tôi sinh ra để thúc đẩy sự sáng tạo nghệ thuật ánh sáng của người Việt. Bằng việc cung cấp các thiết bị điều khiển LED thông minh thế hệ mới, chúng tôi giúp mọi ý tưởng chiếu sáng từ phòng ngủ cá nhân, xe độ độc bản, đến các sân khấu ca nhạc bùng nổ, rực rỡ trở thành hiện thực hiện đại.
      </p>
    </>
  );
}

/** 8.192 = 4 cổng × 2.048: trên 1.024 LED một cổng là chế độ Ultra Power HSL, luôn nhắc tản nhiệt. */
function LedNote({ className = "flex" }: { className?: string }) {
  return (
    <p className={`items-start gap-2.5 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2.5 font-mono text-[10px] uppercase leading-relaxed tracking-widest text-slate-400 ${className}`}>
      <span aria-hidden="true" className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-neon-pink shadow-[0_0_6px_#ff2d95]" />
      <span>
        Cả 4 hình dựng từ cùng <span className="text-slate-200">8.192 điểm sáng</span>: đúng số LED tối đa một mạch HSL 4X (4 cổng × 2.048, chế độ
        Ultra Power HSL: cần tản nhiệt cho chip ESP32-S3).
      </span>
    </p>
  );
}

type Pillar = (typeof brandPillars)[number];

/** Thẻ một trụ cột: số thứ tự, biểu tượng, tên, mô tả, dòng thông số. flat = nằm trong khung ảnh của bản tĩnh. */
function PillarCard({ p, i, flat = false }: { p: Pillar; i: number; flat?: boolean }) {
  return (
    <article
      id={`about-pillar-${i}`}
      className={`relative overflow-hidden p-5 sm:p-6 ${flat ? "" : `rounded-2xl border bg-slate-950/85 shadow-2xl md:backdrop-blur-md ${p.active}`}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-4 top-3 select-none bg-clip-text font-display text-5xl font-extrabold leading-none text-transparent sm:right-5 sm:text-6xl ${p.bar} ${p.numShadow}`}
      >
        {String(i + 1).padStart(2, "0")}
      </span>
      <p className="font-mono text-[11px] uppercase tracking-widest text-slate-400">
        <span className={`font-bold ${p.accent}`}>{String(i + 1).padStart(2, "0")}</span>
        <span className="text-slate-600"> / 04 · </span>
        {p.short}
      </p>
      <div className={`mt-3 h-1 w-14 rounded-full ${p.bar}`} />
      <div className="mt-4 flex items-center gap-3 pr-16 sm:pr-20">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/5 ${p.glow}`}>
          <p.Icon className={`h-6 w-6 ${p.iconClass}`} />
        </div>
        <h3 className="font-display text-lg font-semibold leading-snug text-white sm:text-xl">{p.title}</h3>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-slate-300 sm:text-sm">{p.desc}</p>
      <p className="mt-4 flex items-center gap-2 border-t border-white/5 pt-3 font-mono text-[10px] uppercase tracking-widest text-slate-300 sm:text-[11px]">
        <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${p.seg}`} />
        <span className="truncate">{p.hud}</span>
      </p>
    </article>
  );
}

function Stats() {
  return (
    <div className="bg-glass rounded-3xl border border-white/10 p-8" id="about-stats-panel">
      <div className="grid grid-cols-2 gap-y-10 text-center md:grid-cols-4" id="about-stats-grid">
        {stats.map((s, i) => (
          <div key={s.label} className="relative space-y-2 px-2">
            {/* Vạch chia dọc giữa các cột (từ md) */}
            {i > 0 && (
              <span className="absolute left-0 top-1/2 hidden h-14 w-px -translate-y-1/2 bg-gradient-to-b from-transparent via-white/20 to-transparent md:block" />
            )}
            <s.icon className={`mx-auto h-5 w-5 ${s.iconColor}`} strokeWidth={1.75} />
            <span className={`block font-display text-3xl font-bold sm:text-4xl ${s.numClass}`}>
              <CountUp value={s.value} decimals={s.decimals} prefix={s.prefix} suffix={s.suffix} />
            </span>
            <span className="block font-mono text-[10px] uppercase tracking-widest text-slate-500 sm:text-xs">{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Phần "Giới thiệu". HTML tĩnh (SSR) = tiêu đề + lưới 4 thẻ (ảnh chụp sẵn của từng hình) + hàng số liệu. Máy đủ khoẻ
 * (scene3d/support) thì phần đầu dài ra thành khung dính full màn hình như hero: mở đầu là thiên hà 8.192 điểm sáng
 * cùng tiêu đề, cuộn tới thẻ nào thì các điểm bay sang hình của thẻ đó (scene3d/aboutEngine.ts, chạy theo vị trí cuộn).
 * Thanh số 01–04 (bên phải trên máy tính, dưới thanh menu trên điện thoại; ẩn khi tiêu đề còn hiện) nhảy thẳng tới
 * thẻ. Hàng số liệu nằm sau khung dính.
 */
export default function About() {
  const [mode, setMode] = useState<"static" | "3d">("static");
  const [step, setStep] = useState(-1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const introBoxRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLOListElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (canRun3D()) setMode("3d");
  }, []);

  // Engine dựng khi khung dính còn cách màn hình 1 màn, huỷ khi đã cuộn xa (giải phóng WebGL context).
  const fail = () => setMode("static");
  useLazyEngine<AboutEngine>(
    mode === "3d",
    scrollRef,
    async () => {
      const host = hostRef.current;
      const section = scrollRef.current;
      if (!host || !section) return null;
      const { createAboutEngine } = await import("./scene3d/aboutEngine");
      const engine = createAboutEngine({
        host,
        section,
        quality: qualityTier(),
        interactive: hasFinePointer(),
        overlays: { intro: introRef.current, introBox: introBoxRef.current, rail: railRef.current, hint: hintRef.current, cards: cardRefs.current },
        onStep: setStep,
        onReady: () => {},
        onError: fail,
      });
      if (import.meta.env.DEV) (window as unknown as { __hslAbout?: AboutEngine }).__hslAbout = engine;
      return engine;
    },
    fail,
  );

  /** Cuộn thẳng tới thẻ i (cùng công thức vị trí cuộn với engine). */
  const jump = (i: number) => {
    const section = scrollRef.current;
    const sticky = stickyRef.current;
    if (!section || !sticky) return;
    const total = section.offsetHeight - sticky.clientHeight;
    const top = section.getBoundingClientRect().top + window.scrollY + ABOUT_STOPS[i] * total;
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  };

  if (mode === "static") return <StaticAbout />;

  return (
    <section id="about" data-stage="" className="relative">
      <div ref={scrollRef} className="group/about relative h-[440svh] md:h-[500svh]">
        <div ref={stickyRef} className="sticky top-0 isolate h-svh min-h-[600px] overflow-hidden bg-cyber-dark">
          {/* Ảnh chụp thiên hà mở đầu: hiện trong lúc tải cảnh 3D (canvas hiện dần đè lên). */}
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet="/img/home/about-3d-m.webp" />
            <img src="/img/home/about-3d.webp" alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          </picture>
          <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-cyber-dark to-transparent" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-cyber-dark to-transparent" />

          {/* Mở đầu: tiêu đề phần + lớp tối phía sau, mờ dần khi các điểm gom thành hình 1 (engine ghi opacity / transform). */}
          <div ref={introRef} className="pointer-events-none absolute inset-0 z-10">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[62%] bg-gradient-to-b from-cyber-dark via-cyber-dark/80 to-transparent md:landscape:hidden" />
            <div aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-[58%] bg-gradient-to-r from-cyber-dark from-10% via-cyber-dark/80 via-45% to-transparent md:landscape:block" />
            <div className="relative mx-auto flex h-full max-w-7xl items-start px-4 pt-24 sm:px-6 sm:pt-28 md:landscape:items-center md:landscape:pt-0 lg:px-8">
              <div ref={introBoxRef} className="max-w-xl">
                <Heading big />
                <LedNote className="mt-5 hidden max-w-lg sm:flex" />
              </div>
            </div>
          </div>

          {/* Thẻ từng trụ cột: điện thoại / màn dọc nằm dưới đáy (chừa góc phải dưới cho nút Zalo + lên đầu trang), màn
              ngang từ md: bên trái giữa khung. Engine đo các khung này để đặt hình vào phần còn trống. */}
          <div className="pointer-events-none absolute inset-0 z-10">
            <div className="relative mx-auto h-full max-w-7xl px-4 sm:px-6 lg:px-8">
              {brandPillars.map((p, i) => (
                <div
                  key={p.title}
                  className="absolute bottom-4 left-3 right-[72px] sm:bottom-6 sm:left-6 md:landscape:bottom-auto md:landscape:left-6 md:landscape:right-auto md:landscape:top-1/2 md:landscape:w-[25rem] md:landscape:-translate-y-1/2 lg:landscape:left-8"
                >
                  <div
                    ref={(el) => {
                      cardRefs.current[i] = el;
                    }}
                    style={{ opacity: 0, visibility: "hidden" }}
                    className="mx-auto max-w-md md:landscape:mx-0"
                  >
                    <PillarCard p={p} i={i} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10">
            <div className="mx-auto flex max-w-7xl px-4 sm:px-6 lg:px-8">
              <div ref={hintRef} className="flex flex-col items-start gap-1 font-mono text-[11px] uppercase tracking-widest text-slate-400">
                <span>Cuộn để 8.192 điểm sáng đổi hình</span>
                <ChevronDown className="h-4 w-4 animate-bounce text-neon-blue-bright" />
              </div>
            </div>
          </div>

          {/* Thanh chọn thẻ, ẩn khi tiêu đề còn hiện. Máy tính (màn ngang): cột bên phải. Điện thoại / màn dọc: hàng số dưới thanh menu. */}
          <nav
            aria-label="Chọn mục giới thiệu"
            className="absolute inset-x-0 top-[76px] z-20 transition-opacity duration-500 group-data-[intro=1]/about:pointer-events-none group-data-[intro=1]/about:opacity-0 md:landscape:inset-x-auto md:landscape:right-6 md:landscape:top-1/2 md:landscape:-translate-y-1/2 lg:landscape:right-8"
          >
            <ol
              ref={railRef}
              className="mx-auto flex w-max gap-1 rounded-full border border-white/10 bg-slate-950/85 p-1 md:landscape:flex-col md:landscape:gap-0.5 md:landscape:rounded-2xl md:landscape:p-1.5 md:landscape:backdrop-blur-md"
            >
              {brandPillars.map((p, i) => {
                const on = i === step;
                return (
                  <li key={p.title}>
                    <button
                      type="button"
                      aria-label={`Mục ${i + 1}: ${p.title}`}
                      aria-current={on ? "step" : undefined}
                      onClick={() => jump(i)}
                      className={`flex cursor-pointer items-center gap-2 rounded-full px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors md:landscape:w-full md:landscape:rounded-xl md:landscape:px-3 md:landscape:py-2 ${
                        on ? "bg-white/10 text-white" : "text-slate-500 hover:bg-white/5 hover:text-slate-200"
                      }`}
                    >
                      <span className={`font-bold ${on ? p.accent : ""}`}>0{i + 1}</span>
                      <span className={`${on ? "inline" : "hidden"} md:landscape:inline`}>{p.short}</span>
                      <span aria-hidden="true" className={`hidden h-1.5 w-1.5 rounded-full md:landscape:ml-auto md:landscape:block ${on ? p.seg : "bg-white/10"}`} />
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        </div>
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-[65px] pt-6 sm:px-6 lg:px-8">
        <Stats />
      </div>
    </section>
  );
}

/** Bản tĩnh (SSR, máy không chạy 3D, "giảm chuyển động"): tiêu đề + 4 thẻ, mỗi thẻ ảnh chụp sẵn của hình + hàng số liệu. */
function StaticAbout() {
  return (
    <section id="about" className="relative overflow-hidden py-[65px]">
      <div className="pointer-events-none absolute left-1/2 top-1/3 -z-10 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-purple-900/10 blur-[120px]" />
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-10 max-w-3xl text-center lg:mb-14" id="about-intro">
          <Heading />
          <LedNote className="mx-auto mt-6 flex max-w-xl text-left" />
        </div>
        <ol className="grid gap-5 sm:grid-cols-2 lg:gap-6" id="about-bento-grid">
          {brandPillars.map((p, i) => (
            <li key={p.title} className={`overflow-hidden rounded-2xl border bg-slate-950/60 ${p.active}`}>
              <img
                src={POSTERS[i]}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                width={960}
                height={540}
                className="aspect-[16/9] w-full bg-black object-cover"
              />
              <PillarCard p={p} i={i} flat />
            </li>
          ))}
        </ol>
        <div className="mt-16">
          <Stats />
        </div>
      </div>
    </section>
  );
}
