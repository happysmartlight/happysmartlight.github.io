import { useEffect, useRef, useState } from "react";
import { Cpu, ShieldCheck, Sparkles, Orbit, Timer, LayoutGrid, Wifi, Crosshair } from "lucide-react";
import { motion } from "motion/react";
import { usePrefersReducedMotion } from "../hooks/perf";
import { canRun3D, hasFinePointer, qualityTier } from "./scene3d/support";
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
 * 4 thẻ, mỗi thẻ một hình trên sân khấu 3D (scene3d/aboutEngine.ts, cùng thứ tự): chip, quỹ đạo, ma trận, khiên.
 * `hud` = dòng thông số ở góc dưới sân khấu: chỉ ghi điều đã có trên trang (hero, trang sản phẩm).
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

/** Ảnh chụp sẵn từng hình (chụp từ chính engine, xem AI_CLAUDE.md mục 7). */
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

/**
 * Phần "Giới thiệu". Sân khấu dính (sticky) + 4 thẻ cuộn qua: thẻ nằm giữa vùng đọc là thẻ đang chọn, và 8.192
 * điểm sáng trên sân khấu bay sang hình của thẻ đó. Máy tính: sân khấu cột trái, thẻ cột phải. Điện thoại / máy tính
 * bảng: sân khấu dính ngay dưới thanh menu, thẻ trượt lên bên dưới.
 * HTML tĩnh (SSR) và máy không chạy 3D (scene3d/support) = ảnh chụp sẵn của từng hình, đổi theo thẻ: bố cục giống
 * hệt bản 3D nên không nhảy khi chuyển.
 */
export default function About() {
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const [mode, setMode] = useState<"static" | "3d">("static");
  const [ready, setReady] = useState(false);
  const stickyRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const engineRef = useRef<AboutEngine | null>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (canRun3D()) setMode("3d");
  }, []);

  /**
   * Đường "tiêu điểm" (toạ độ Y trên màn hình) tính theo vị trí sân khấu KHI ĐÃ DÍNH, nên cố định khi cuộn.
   * Máy tính: ngang tâm sân khấu. Điện thoại: giữa vùng còn lại dưới sân khấu.
   */
  const focusLine = () => {
    const el = stickyRef.current;
    if (!el) return window.innerHeight / 2;
    const top = parseFloat(getComputedStyle(el).top) || 0;
    const h = el.offsetHeight;
    return window.matchMedia("(min-width: 1024px)").matches ? top + h / 2 : (top + h + window.innerHeight) / 2;
  };

  // Thẻ gần đường tiêu điểm nhất là thẻ đang chọn.
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const line = focusLine();
      let best = activeRef.current;
      let bestD = Infinity;
      cardRefs.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - line);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      if (best !== activeRef.current) {
        activeRef.current = best;
        setActive(best);
        engineRef.current?.setForm(best);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    measure();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Engine chỉ tải khi sân khấu sắp cuộn tới (giống demo POI).
  useEffect(() => {
    const host = hostRef.current;
    if (mode !== "3d" || !host) return;
    let cancelled = false;
    let engine: AboutEngine | null = null;
    const fail = () => {
      if (cancelled) return;
      engine?.dispose();
      engine = null;
      engineRef.current = null;
      setReady(false);
      setMode("static");
    };
    const start = () => {
      import("./scene3d/aboutEngine")
        .then(({ createAboutEngine }) => {
          if (cancelled) return;
          engine = createAboutEngine({
            host,
            quality: qualityTier(),
            interactive: hasFinePointer(),
            form: activeRef.current,
            // Canvas hiện dần trong 0,8 s (aboutEngine): giữ ảnh chờ phía dưới tới lúc đó, không thì loé đen.
            onReady: () => window.setTimeout(() => !cancelled && setReady(true), 900),
            onError: fail,
          });
          engineRef.current = engine;
          if (import.meta.env.DEV) (window as unknown as { __hslAbout?: AboutEngine }).__hslAbout = engine;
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
      { rootMargin: "400px 0px" },
    );
    io.observe(host);
    return () => {
      cancelled = true;
      io.disconnect();
      engine?.dispose();
      engineRef.current = null;
    };
  }, [mode]);

  // Bấm vạch tiến độ trên sân khấu: cuộn thẻ đó vào đường tiêu điểm.
  const goTo = (i: number) => {
    const el = cardRefs.current[i];
    if (!el) return;
    const r = el.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top + r.height / 2 - focusLine(), behavior: reduced ? "auto" : "smooth" });
  };

  const pillar = brandPillars[active];
  const caption = (
    <p className="font-mono text-[10px] uppercase leading-relaxed tracking-widest text-slate-500">
      Cả 4 hình dựng từ cùng <span className="text-slate-300">8.192 điểm sáng</span>: đúng số LED tối đa một mạch HSL 4X
      điều khiển (4 cổng × 2.048).
    </p>
  );

  return (
    <section id="about" className="relative overflow-x-clip py-[65px]">
      {/* Background radial glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-purple-900/10 rounded-full blur-[120px] pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-10 lg:mb-16" id="about-intro">
          <span className="font-mono text-xs text-neon-blue-bright uppercase tracking-widest font-bold">
            VỀ HAPPY SMART LIGHT
          </span>
          <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
            Kỷ Nguyên Mới Của{" "}
            <span className="bg-gradient-to-r from-neon-pink-bright to-neon-blue-bright bg-clip-text text-transparent">
              Ánh Sáng Thông Minh
            </span>
          </h2>
          <p className="mt-4 text-slate-400 text-sm sm:text-base leading-relaxed">
            Chúng tôi sinh ra để thúc đẩy sự sáng tạo nghệ thuật ánh sáng của người Việt. Bằng việc cung cấp các thiết bị điều khiển LED thông minh thế hệ mới, chúng tôi giúp mọi ý tưởng chiếu sáng từ phòng ngủ cá nhân, xe độ độc bản, đến các sân khấu ca nhạc bùng nổ, rực rỡ trở thành hiện thực hiện đại.
          </p>
        </div>

        <div className="relative lg:grid lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-12 xl:gap-16">
          {/* Sân khấu. Điện thoại: dính dưới thanh menu (cao 64px khi đã cuộn), nền đặc để thẻ trượt xuống dưới nó.
              Lớp bọc là "contents" dưới lg để khối dính nằm chung khối cha với các thẻ (không thì không có chỗ để dính). */}
          <div className="max-lg:contents">
            <div
              ref={stickyRef}
              className="sticky top-16 z-20 -mx-4 bg-cyber-dark px-4 pb-3 pt-2 sm:-mx-6 sm:px-6 lg:top-[max(6rem,calc(50svh-21rem))] lg:mx-0 lg:bg-transparent lg:p-0"
            >
              <div
                className="relative h-[40svh] min-h-[260px] max-h-[460px] overflow-hidden rounded-3xl border border-white/10 bg-black lg:h-[min(calc(100svh-10rem),40rem)] lg:max-h-none"
                id="about-stage"
              >
                {!ready &&
                  POSTERS.map((src, i) => (
                    <img
                      key={src}
                      src={src}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      decoding="async"
                      className={`absolute inset-0 h-full w-full object-cover motion-safe:transition-opacity motion-safe:duration-700 ${
                        i === active ? "opacity-100" : "opacity-0"
                      }`}
                    />
                  ))}
                <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />

                {/* Lớp tối mép trên / dưới cho chữ trên sân khấu dễ đọc. */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/75 to-transparent" />
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 to-transparent" />

                <div className="pointer-events-none absolute inset-x-4 top-3.5 flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-widest sm:inset-x-5 sm:top-4">
                  <p className="text-slate-400" aria-live="polite">
                    <span className={`font-bold ${pillar.accent}`}>{String(active + 1).padStart(2, "0")}</span>
                    <span className="text-slate-600"> / 04 · </span>
                    <span className="text-slate-200">{pillar.short}</span>
                  </p>
                  <p className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/60 px-2 py-0.5 text-slate-300">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-neon-pink shadow-[0_0_6px_#ff2d95]" />
                    8.192 LED
                  </p>
                </div>

                <div className="absolute inset-x-4 bottom-3 sm:inset-x-5 sm:bottom-4">
                  <p className="mb-2.5 truncate font-mono text-[10px] uppercase tracking-widest text-slate-300 sm:text-[11px]">{pillar.hud}</p>
                  <div role="group" aria-label="Chọn mục giới thiệu" className="flex gap-1.5">
                    {brandPillars.map((p, i) => (
                      <button
                        key={p.title}
                        type="button"
                        aria-label={`Mục ${i + 1}: ${p.title}`}
                        aria-current={i === active ? "step" : undefined}
                        onClick={() => goTo(i)}
                        className="group/seg flex-1 cursor-pointer py-1.5"
                      >
                        <span
                          className={`block h-1 rounded-full transition-colors duration-500 ${
                            i === active ? p.seg : i < active ? "bg-white/35" : "bg-white/10 group-hover/seg:bg-white/25"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-3 hidden lg:block">{caption}</div>
              {/* Điện thoại: thẻ trượt dưới sân khấu thì mờ dần vào nền. */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-full h-8 bg-gradient-to-b from-cyber-dark to-transparent lg:hidden" />
            </div>
          </div>

          <div className="pt-3 lg:pt-0">
            <div className="mb-[10svh] lg:hidden">{caption}</div>
            <ol className="space-y-[14svh] lg:space-y-[24svh] lg:pb-[28svh]" id="about-bento-grid">
              {brandPillars.map((p, idx) => {
                const on = idx === active;
                return (
                  <motion.li
                    key={p.title}
                    ref={(el: HTMLLIElement | null) => {
                      cardRefs.current[idx] = el;
                    }}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-80px" }}
                    transition={{ duration: 0.5 }}
                    id={`about-pillar-${idx}`}
                  >
                    <div
                      className={`relative overflow-hidden rounded-2xl border p-6 backdrop-blur-md transition-[opacity,background-color,border-color,box-shadow] duration-500 max-md:backdrop-blur-none sm:p-7 ${
                        on ? `${p.active} bg-slate-900/70` : "border-white/5 bg-slate-950/50 opacity-50 hover:opacity-80"
                      }`}
                    >
                      {/* Số thứ tự lớn: sáng + phát quang khi thẻ đang chọn. */}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-3 right-5 origin-top-right select-none bg-clip-text font-display text-5xl font-extrabold sm:text-6xl leading-none text-transparent transition-all duration-500 ${p.bar} ${
                          on ? `scale-110 opacity-100 ${p.numShadow}` : "opacity-25"
                        }`}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>

                      <div className={`mb-5 h-1 rounded-full transition-all duration-500 ${p.bar} ${on ? "w-16" : "w-10"}`} />
                      <div className="flex items-center gap-4 pr-16 sm:pr-20">
                        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${p.glow}`}>
                          <p.Icon className={`h-6 w-6 ${p.iconClass}`} />
                        </div>
                        <h3 className="font-display text-lg font-medium text-white sm:text-xl">{p.title}</h3>
                      </div>
                      <p className="mt-4 font-sans text-[13px] font-light leading-relaxed text-slate-400 sm:text-sm">{p.desc}</p>

                      {/* Vạch sáng đáy thẻ: chạy kín khi thẻ đang chọn. */}
                      <div className="relative mt-6 h-[2px] w-full overflow-hidden rounded-full bg-slate-900">
                        <div
                          className={`h-[2px] bg-gradient-to-r from-neon-pink to-neon-blue transition-all duration-700 ${
                            on ? "w-full opacity-100" : "w-1/3 opacity-50"
                          }`}
                        />
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </ol>
          </div>
        </div>

        {/* Localized Dev & Core Metrics stats */}
        <div className="mt-16 bg-glass p-8 rounded-3xl border border-white/10" id="about-stats-panel">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-y-10 text-center" id="about-stats-grid">
            {stats.map((s, i) => (
              <div key={i} className="relative px-2 space-y-2">
                {/* Vertical neon divider between columns (md+ only) */}
                {i > 0 && (
                  <span className="hidden md:block absolute left-0 top-1/2 -translate-y-1/2 h-14 w-px bg-gradient-to-b from-transparent via-white/20 to-transparent" />
                )}

                <s.icon className={`w-5 h-5 mx-auto ${s.iconColor}`} strokeWidth={1.75} />

                <span className={`block font-display font-bold text-3xl sm:text-4xl ${s.numClass}`}>
                  <CountUp value={s.value} decimals={s.decimals} prefix={s.prefix} suffix={s.suffix} />
                </span>

                <span className="block text-[10px] sm:text-xs font-mono tracking-widest uppercase text-slate-500">
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
