import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Activity, ChevronDown, Layers, Network, Sliders, Smartphone, Wifi } from "lucide-react";
import { usePrefersReducedMotion } from "../hooks/perf";
import { canRun3D, qualityTier } from "./scene3d/support";
import { FEATURE_STOPS } from "./scene3d/featuresSteps";
import type { FeaturesEngine } from "./scene3d/featuresEngine";

/** Thứ tự = thứ tự trạm trong cảnh 3D (scene3d/featuresEngine.ts) và ảnh features-3d-1..6.webp. */
const FEATURES = [
  {
    id: "wifi",
    short: "Wi-Fi",
    kicker: "Kết nối không dây",
    title: "Điều khiển LED qua Wi-Fi tốc độ cao",
    body: "Hai chế độ thu phát: Trạm (Client) bắt vào router có sẵn, hoặc Điểm truy cập (AP) tự phát Wi-Fi nội bộ cho các buổi diễn lưu động. Ăng-ten rời cắm cổng IPEX.",
    tags: ["Client · STA", "AP Mode", "Wi-Fi 2,4 GHz"],
    Icon: Wifi,
    tone: "blue",
  },
  {
    id: "protocols",
    short: "Giao thức",
    kicker: "Đa giao thức",
    title: "Đa giao thức đồng bộ chuyên nghiệp",
    body: "Tương thích các luồng kịch bản tốc độ cao phổ biến: ARGB HSL độc quyền, xLights (E1.31 / DDP), LedFx, Art-Net và TPM2.net, tự động chuyển đổi thông minh.",
    tags: ["ARGB HSL", "E1.31", "DDP", "Art-Net", "TPM2.net"],
    Icon: Network,
    tone: "pink",
  },
  {
    id: "sync",
    short: "Đồng bộ",
    kicker: "Đồng bộ đa điểm",
    title: "Nhiều bộ điều khiển, một nhịp sáng",
    body: "Đồng bộ thời gian thực qua UDP multicast: ghép nhiều tủ điều khiển Happy Smart Light chạy chung kịch bản, cùng một khung hình, loại bỏ lệch pha (frame tearing).",
    tags: ["UDP multicast", "Nhiều bộ điều khiển", "Cùng khung hình"],
    Icon: Activity,
    tone: "blue",
  },
  {
    id: "integration",
    short: "xLights · LedFx",
    kicker: "Tích hợp phần mềm",
    title: "Tích hợp sẵn xLights / LedFx / HSL Suite",
    body: "Lồng sơ đồ LED pixel vào timeline xLights để múa theo nhạc với kịch bản lễ hội có sẵn, hoặc dùng LedFx cho dải LED đổi màu theo âm thanh trực tiếp.",
    tags: ["xLights", "LedFx", "HSL Suite"],
    Icon: Sliders,
    tone: "pink",
  },
  {
    id: "versatile",
    short: "Mọi kiểu LED",
    kicker: "Mọi cấp độ thi công",
    title: "Tối ưu cho mọi kết cấu LED",
    body: "Một bộ điều khiển cho nhiều kiểu lắp đặt: thanh LED, màn ma trận LED, LED gầm ô tô hay gậy POI vẽ ảo ảnh bằng ánh sáng.",
    tags: ["Thanh LED", "Ma trận", "Gầm ô tô", "POI"],
    Icon: Layers,
    tone: "blue",
  },
  {
    id: "dashboard",
    short: "Dashboard",
    kicker: "Cấu hình trên điện thoại",
    title: "Web Dashboard ngay trên trình duyệt",
    body: "Không cần cài app: mở trình duyệt điện thoại, vào địa chỉ IP của mạch để chọn loại chip LED (WS2812, SK6812, GS8208…) và đặt giới hạn dòng điện tối đa, tránh quá tải nguồn.",
    tags: ["WS2812", "SK6812", "GS8208", "Giới hạn dòng"],
    Icon: Smartphone,
    tone: "pink",
  },
] as const;
type Feature = (typeof FEATURES)[number];

const TONE = {
  blue: { text: "text-neon-blue-bright", box: "border-neon-blue/30 bg-neon-blue/10", dot: "bg-neon-blue shadow-[0_0_8px_#00e5ff]", hover: "hover:border-neon-blue/40" },
  pink: { text: "text-neon-pink-bright", box: "border-neon-pink/30 bg-neon-pink/10", dot: "bg-neon-pink shadow-[0_0_8px_#ff2d95]", hover: "hover:border-neon-pink/40" },
} as const;

const N = FEATURES.length;
const still = (i: number) => `/img/home/features-3d-${i + 1}.webp`;

/**
 * Phần Tính năng. HTML tĩnh (SSR) = tiêu đề + lưới 6 thẻ, mỗi thẻ một ảnh chụp từ cảnh 3D. Máy đủ khoẻ
 * (scene3d/support) thì section dài ra thành khung dính full màn hình như hero: bo HSL 4X ở giữa, 6 trạm mô phỏng
 * xếp vòng quanh, cuộn tới đâu máy quay bay qua trạm tới đó, chú thích từng tính năng hiện theo. Thanh số 01–06
 * (bên phải trên máy tính, dưới thanh menu trên điện thoại; ẩn khi tiêu đề còn hiện) nhảy thẳng tới trạm.
 */
export default function Features() {
  const [mode, setMode] = useState<"static" | "3d">("static");
  const [step, setStep] = useState(-1);
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const capRefs = useRef<(HTMLDivElement | null)[]>([]);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (canRun3D()) setMode("3d");
  }, []);

  // Engine chỉ tải khi phần này sắp cuộn tới.
  useEffect(() => {
    const host = hostRef.current;
    const section = sectionRef.current;
    if (mode !== "3d" || !host || !section) return;
    let cancelled = false;
    let engine: FeaturesEngine | null = null;
    const fail = () => {
      if (cancelled) return;
      engine?.dispose();
      engine = null;
      setMode("static");
    };
    const start = () => {
      import("./scene3d/featuresEngine")
        .then(({ createFeaturesEngine }) => {
          if (cancelled) return;
          engine = createFeaturesEngine({
            host,
            section,
            quality: qualityTier(),
            overlays: { intro: introRef.current, hint: hintRef.current, caps: capRefs.current },
            onStep: (s) => !cancelled && setStep(s),
            onReady: () => {},
            onError: fail,
          });
          if (import.meta.env.DEV) (window as unknown as { __hslFeatures?: FeaturesEngine }).__hslFeatures = engine;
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

  /** Cuộn thẳng tới trạm i (cùng công thức vị trí cuộn với engine). */
  const jump = (i: number) => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    if (!section || !sticky) return;
    const total = section.offsetHeight - sticky.clientHeight;
    const top = section.getBoundingClientRect().top + window.scrollY + FEATURE_STOPS[i] * total;
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  };

  if (mode === "static") return <StaticFeatures />;

  return (
    <section id="features" ref={sectionRef} className="group/feat relative h-[560svh] border-t border-white/5 md:h-[640svh]">
      <div ref={stickyRef} className="sticky top-0 isolate h-svh min-h-[600px] overflow-hidden bg-cyber-dark">
        {/* Ảnh chụp toàn cảnh mở đầu: hiện trong lúc tải cảnh 3D (canvas hiện dần đè lên). */}
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet="/img/home/features-3d-m.webp" />
          <img src="/img/home/features-3d.webp" alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        </picture>
        <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-cyber-dark to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-cyber-dark to-transparent" />

        {/* Mở đầu: tiêu đề phần + lớp tối phía sau, mờ dần khi máy quay bay vào trạm 1 (engine ghi opacity / transform). */}
        <div ref={introRef} className="pointer-events-none absolute inset-0 z-10">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[70%] bg-gradient-to-b from-cyber-dark via-cyber-dark/80 to-transparent md:landscape:hidden" />
          <div aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-[62%] bg-gradient-to-r from-cyber-dark from-10% via-cyber-dark/80 via-45% to-transparent md:landscape:block" />
          <div className="relative mx-auto flex h-full max-w-7xl items-start px-4 pt-24 sm:px-6 sm:pt-28 md:landscape:items-center md:landscape:pt-0 lg:px-8">
            <div className="max-w-xl">
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-neon-pink-bright">Ưu điểm cạnh tranh vượt trội</span>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                Thiết Kế Đột Phá,{" "}
                <span className="bg-gradient-to-r from-neon-pink-bright to-neon-blue-bright bg-clip-text text-transparent">Hiệu Năng Vô Song</span>
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                Dành cho cả người dùng phổ thông (mở điện thoại là dùng) và chuyên gia ánh sáng (cần can thiệp sâu các luồng tin DMX thế giới).
              </p>
              <ul className="mt-5 hidden flex-wrap gap-2 sm:flex">
                {FEATURES.map((f, i) => (
                  <li key={f.id} className="flex items-center gap-1.5 rounded-md border border-white/10 bg-slate-950/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-slate-300">
                    <span className={`font-bold ${TONE[f.tone].text}`}>0{i + 1}</span>
                    {f.short}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Chú thích từng trạm: điện thoại / màn dọc nằm dưới đáy (chừa góc phải dưới cho nút Zalo + lên đầu trang),
            màn ngang từ md: bên trái giữa khung. */}
        <div className="pointer-events-none absolute inset-0 z-10">
          <div className="relative mx-auto h-full max-w-7xl px-4 sm:px-6 lg:px-8">
            {FEATURES.map((f, i) => (
              <div
                key={f.id}
                className="absolute bottom-24 left-4 right-[72px] sm:left-6 md:landscape:bottom-auto md:landscape:left-6 md:landscape:right-auto md:landscape:top-1/2 md:landscape:w-[23rem] md:landscape:-translate-y-1/2 lg:landscape:left-8"
              >
                <div
                  ref={(el) => {
                    capRefs.current[i] = el;
                  }}
                  style={{ opacity: 0, visibility: "hidden" }}
                  className="mx-auto max-w-sm md:landscape:mx-0"
                >
                  <FeatureCaption f={f} i={i} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10">
          <div className="mx-auto flex max-w-7xl px-4 sm:px-6 lg:px-8">
            <div ref={hintRef} className="flex flex-col items-start gap-1 font-mono text-[11px] uppercase tracking-widest text-slate-400">
              <span>Cuộn để đi qua 6 công nghệ</span>
              <ChevronDown className="h-4 w-4 animate-bounce text-neon-blue-bright" />
            </div>
          </div>
        </div>

        {/* Thanh chọn trạm, ẩn khi tiêu đề còn hiện. Máy tính (màn ngang): cột bên phải. Điện thoại / màn dọc: hàng số dưới thanh menu. */}
        <nav
          aria-label="Chọn tính năng"
          className="absolute inset-x-0 top-[76px] z-20 transition-opacity duration-500 group-data-[intro=1]/feat:pointer-events-none group-data-[intro=1]/feat:opacity-0 md:landscape:inset-x-auto md:landscape:right-6 md:landscape:top-1/2 md:landscape:-translate-y-1/2 lg:landscape:right-8"
        >
          <ol className="mx-auto flex w-max gap-1 rounded-full border border-white/10 bg-slate-950/85 p-1 md:landscape:flex-col md:landscape:gap-0.5 md:landscape:rounded-2xl md:landscape:p-1.5 md:landscape:backdrop-blur-md">
            {FEATURES.map((f, i) => {
              const on = i === step;
              return (
                <li key={f.id}>
                  <button
                    type="button"
                    aria-current={on ? "step" : undefined}
                    onClick={() => jump(i)}
                    className={`flex cursor-pointer items-center gap-2 rounded-full px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors md:landscape:w-full md:landscape:rounded-xl md:landscape:px-3 md:landscape:py-2 ${
                      on ? "bg-white/10 text-white" : "text-slate-500 hover:bg-white/5 hover:text-slate-200"
                    }`}
                  >
                    <span className={`font-bold ${on ? TONE[f.tone].text : ""}`}>0{i + 1}</span>
                    <span className={`${on ? "inline" : "hidden"} md:landscape:inline`}>{f.short}</span>
                    <span aria-hidden="true" className={`hidden h-1.5 w-1.5 rounded-full md:landscape:ml-auto md:landscape:block ${on ? TONE[f.tone].dot : "bg-white/10"}`} />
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

function FeatureCaption({ f, i }: { f: Feature; i: number }) {
  const tone = TONE[f.tone];
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/85 p-4 shadow-2xl sm:p-5 md:backdrop-blur-md">
      <div className="flex items-center gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${tone.box}`}>
          <f.Icon className={`h-4 w-4 ${tone.text}`} />
        </span>
        <p className="font-mono text-[11px] uppercase tracking-widest text-slate-400">
          <span className={`font-bold ${tone.text}`}>0{i + 1}</span>
          <span className="text-slate-600"> / 0{N} · </span>
          {f.kicker}
        </p>
      </div>
      <h3 className="mt-3 font-display text-lg font-bold leading-snug text-white sm:text-2xl">{f.title}</h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300 sm:text-sm">{f.body}</p>
      {/* Điện thoại: bỏ hàng thẻ để chừa chỗ cho trạm 3D phía trên. */}
      <ul className="mt-3 hidden flex-wrap gap-1.5 sm:flex">
        {f.tags.map((tag) => (
          <li key={tag} className="rounded-md border border-white/10 bg-slate-900 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-slate-200">
            {tag}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Bản tĩnh (SSR, máy không chạy 3D, "giảm chuyển động"): lưới 6 thẻ, ảnh mỗi thẻ chụp từ đúng trạm trong cảnh 3D. */
function StaticFeatures() {
  return (
    <section id="features" className="relative overflow-hidden border-t border-white/5 bg-[#080710]/50 py-[65px]">
      <div className="pointer-events-none absolute left-1/4 top-1/3 -z-10 h-80 w-80 rounded-full bg-neon-blue-bright/5 blur-[100px]" />
      <div className="pointer-events-none absolute bottom-1/3 right-1/4 -z-10 h-80 w-80 rounded-full bg-neon-pink-bright/5 blur-[100px]" />
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-14 max-w-3xl text-center" id="features-header">
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-neon-pink-bright">Ưu điểm cạnh tranh vượt trội</span>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Thiết Kế Đột Phá,{" "}
            <span className="bg-gradient-to-r from-neon-pink-bright to-neon-blue-bright bg-clip-text text-transparent">Hiệu Năng Vô Song</span>
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-400 sm:text-base">
            Dành cho cả người dùng phổ thông (mở điện thoại là dùng) và chuyên gia ánh sáng (cần can thiệp sâu các luồng tin DMX thế giới).
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" id="features-list-grid">
          {FEATURES.map((f, i) => {
            const tone = TONE[f.tone];
            return (
              <motion.article
                key={f.id}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.4, delay: (i % 3) * 0.06 }}
                id={`feature-item-${f.id}`}
                className={`group relative overflow-hidden rounded-2xl border border-white/10 bg-slate-950/60 transition-colors duration-300 ${tone.hover}`}
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-black">
                  <img
                    src={still(i)}
                    alt={`Mô phỏng 3D: ${f.title}`}
                    loading="lazy"
                    decoding="async"
                    width={800}
                    height={600}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950 to-transparent" />
                  <span className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/60 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-slate-300">
                    <span className={`font-bold ${tone.text}`}>0{i + 1}</span>
                    {f.kicker}
                  </span>
                </div>
                <div className="p-5 pt-2">
                  <div className="flex items-center gap-3">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${tone.box}`}>
                      <f.Icon className={`h-4 w-4 ${tone.text}`} />
                    </span>
                    <h3 className="font-display text-base font-semibold text-white">{f.title}</h3>
                  </div>
                  <p className="mt-3 text-xs font-light leading-relaxed text-slate-400">{f.body}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {f.tags.map((tag) => (
                      <li key={tag} className="rounded-md border border-white/10 bg-slate-900 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-slate-300">
                        {tag}
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
