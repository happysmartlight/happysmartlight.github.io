import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Eye, Flame, Music, Rotate3d, Sparkles, Waves, Zap } from "lucide-react";
import { canRun3D, qualityTier } from "./scene3d/support";
import { useLazyEngine } from "./scene3d/useLazyEngine";
import type { HeroEffect, HeroEngine } from "./scene3d/heroEngine";

interface HeroProps {
  onNavigate: (sectionId: string) => void;
}

const EFFECTS: { id: HeroEffect; label: string; Icon: typeof Waves; active: string }[] = [
  { id: "flow", label: "Dòng chảy", Icon: Waves, active: "bg-purple-500/20 text-purple-200 ring-purple-400/60" },
  { id: "comet", label: "Sao chổi", Icon: Sparkles, active: "bg-neon-blue/15 text-cyan-100 ring-neon-blue/60" },
  { id: "music", label: "Theo nhạc", Icon: Music, active: "bg-emerald-500/20 text-emerald-200 ring-emerald-400/60" },
  { id: "fire", label: "Lửa", Icon: Flame, active: "bg-amber-500/20 text-amber-200 ring-amber-400/60" },
];

const techBadges = ["ARGB HSL", "xLights", "LedFx", "Art-Net", "E1.31 dmx", "DDP streaming"];
/** Chấm màu trước mỗi giao thức (xoay vòng theo thứ tự). */
const BADGE_DOTS = ["bg-neon-pink", "bg-neon-blue", "bg-purple-400"];

/**
 * Hero trang chủ. HTML tĩnh (SSR) = ảnh chụp cảnh 3D + chữ. Sau khi mở trang, máy đủ khoẻ (scene3d/support)
 * thì section dài ra thành khung dính: cuộn để máy quay bay vào chip 4X, sang 4 cổng LED, sang bo 2X PRO, rồi
 * nhịp cuối bay lên cao: hai bo chạy chung một show (dải LED khớp nhịp, đường sóng nối hai ăng-ten).
 * Phần nhìn thấy ở màn đầu giữ nguyên vị trí giữa hai chế độ nên không bị nhảy bố cục.
 */
export default function Hero({ onNavigate }: HeroProps) {
  const [mode, setMode] = useState<"static" | "3d">("static");
  const [ready, setReady] = useState(false);
  const [effect, setEffect] = useState<HeroEffect>("flow");
  const effectRef = useRef(effect);
  const sectionRef = useRef<HTMLElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const cap1Ref = useRef<HTMLDivElement>(null);
  const cap2Ref = useRef<HTMLDivElement>(null);
  const cap3Ref = useRef<HTMLDivElement>(null);
  const cap4Ref = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<HeroEngine | null>(null);

  useEffect(() => {
    if (canRun3D()) setMode("3d");
  }, []);

  // Engine dựng khi hero còn cách màn hình 1 màn, huỷ khi đã cuộn xa (giải phóng WebGL context cho các phần sau).
  const fail = () => {
    engineRef.current = null;
    setReady(false);
    setMode("static");
  };
  useLazyEngine<{ dispose(): void }>(
    mode === "3d",
    sectionRef,
    async () => {
      const host = canvasHostRef.current;
      const section = sectionRef.current;
      if (!host || !section) return null;
      const { createHeroEngine } = await import("./scene3d/heroEngine");
      const engine = createHeroEngine({
        host,
        section,
        quality: qualityTier(),
        overlays: { copy: copyRef.current, cap1: cap1Ref.current, cap2: cap2Ref.current, cap3: cap3Ref.current, cap4: cap4Ref.current, hint: hintRef.current },
        onReady: () => setReady(true),
        onError: fail,
      });
      engine.setEffect(effectRef.current);
      engineRef.current = engine;
      if (import.meta.env.DEV) (window as unknown as { __hslHero?: HeroEngine }).__hslHero = engine;
      return {
        dispose() {
          if (engineRef.current === engine) engineRef.current = null;
          engine.dispose();
        },
      };
    },
    fail,
  );

  const pickEffect = (fx: HeroEffect) => {
    effectRef.current = fx;
    setEffect(fx);
    engineRef.current?.setEffect(fx);
  };

  const is3d = mode === "3d";

  return (
    <section
      id="hero"
      ref={sectionRef}
      className={`group/hero relative ${is3d ? "h-[340svh] md:h-[400svh]" : ""}`}
    >
      <div
        className={`${is3d ? "sticky top-0 h-svh min-h-[600px]" : "relative min-h-svh"} isolate flex flex-col overflow-hidden`}
      >
        {/* Ảnh chụp chính cảnh 3D: nền cho bản tĩnh, và hiện trong lúc tải cảnh 3D. */}
        <picture>
          <source media="(max-width: 767px)" srcSet="/img/home/hero-3d-mobile.webp" />
          <img
            src="/img/home/hero-3d.webp"
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </picture>
        <div ref={canvasHostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />

        {/* Lớp tối sau chữ, mờ dần cùng chữ khi cuộn (biến --hero-intro do engine đặt). */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ opacity: "var(--hero-intro, 1)" }}>
          <div className="absolute inset-x-0 top-0 h-[78%] bg-gradient-to-b from-cyber-dark via-cyber-dark/80 to-transparent md:landscape:hidden" />
          <div className="absolute inset-y-0 left-0 hidden w-[68%] bg-gradient-to-r from-cyber-dark from-15% via-cyber-dark/85 via-45% to-transparent md:landscape:block" />
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-cyber-dark" />

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-start px-4 pb-24 pt-24 sm:px-6 sm:pt-28 md:landscape:items-center md:landscape:pb-20 lg:px-8">
          <div ref={copyRef} className="flex w-full max-w-[640px] flex-col space-y-5 text-left sm:space-y-6 lg:max-w-[min(640px,50vw)]">
            <div className="inline-flex w-fit items-center space-x-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 backdrop-blur-md">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-neon-pink opacity-75"></span>
                <span className="relative inline-flex h-2 w-2 rounded-full bg-neon-pink-bright"></span>
              </span>
              <span className="font-mono text-xs tracking-wider text-slate-300">Hệ Sinh Thái LED Nghệ Thuật Thế Hệ Mới</span>
            </div>

            <h1 className="flex flex-col font-display text-[2.15rem] font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl xl:text-[3.5rem]">
              <span>Hệ Thống Điều Khiển</span>
              <span className="text-glow-pink bg-gradient-to-r from-neon-pink-bright via-purple-400 to-neon-blue-bright bg-clip-text text-transparent">
                Happy Smart Light
              </span>
            </h1>

            <p className="max-w-xl font-sans text-[15px] font-light leading-relaxed text-slate-400 sm:text-lg">
              Thắp sáng ý tưởng – Điều khiển ánh sáng theo cách thông minh hơn.
              <span className="mt-1 block font-medium text-white">
                Giải pháp điều khiển LED ARGB, LED sân khấu và LED nghệ thuật dành cho maker, kỹ thuật viên, đội biểu diễn chuyên nghiệp.
              </span>
            </p>

            <div className="flex flex-col items-stretch gap-3 pt-1 sm:flex-row sm:items-center sm:gap-4" id="hero-ctas">
              <button
                onClick={() => onNavigate("products")}
                className="group relative flex cursor-pointer items-center justify-center space-x-2 overflow-hidden rounded-full bg-gradient-to-r from-neon-pink to-neon-blue px-8 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-white shadow-glow-dual transition-all duration-300 hover:scale-102 sm:py-4"
                id="btn-hero-explore"
              >
                <Eye className="h-4 w-4 text-white" />
                <span>Khám Phá Sản Phẩm</span>
              </button>

              <button
                onClick={() => onNavigate("contact")}
                className="flex cursor-pointer items-center justify-center space-x-2 rounded-full border border-white/10 bg-slate-900 px-8 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-white transition-all duration-300 hover:border-white/25 hover:bg-slate-800/80 sm:py-4"
                id="btn-hero-consult"
              >
                <span>Liên Hệ Tư Vấn</span>
                <Zap className="h-4 w-4 text-neon-blue-bright" />
              </button>
            </div>

            {/* Điện thoại: hàng này nằm đè lên bo 3D, nên đặt trong một dải nền tối riêng (chữ sáng, không lẫn vào
                bo trắng), các giao thức chạy ngang một hàng, mờ dần ở hai mép. Từ sm: hàng tĩnh, xuống dòng như cũ. */}
            <div
              className="relative overflow-hidden rounded-2xl border border-white/10 bg-cyber-dark/90 py-3 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.95)] sm:overflow-visible sm:rounded-none sm:border-0 sm:border-t sm:border-white/5 sm:bg-transparent sm:pb-0 sm:pt-6 sm:shadow-none"
              id="hero-badge-row"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-neon-blue/80 to-transparent sm:hidden"
              />
              <p className="flex items-center gap-2 px-3.5 font-mono text-[11px] uppercase tracking-widest text-slate-200 sm:px-0 sm:text-xs sm:text-slate-400">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-neon-blue shadow-[0_0_8px_#00e5ff]" />
                Hỗ trợ đầy đủ giao thức:
              </p>
              <div className="mt-2.5 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)] [scrollbar-width:none] motion-reduce:overflow-x-auto sm:mt-3 sm:overflow-visible sm:[mask-image:none] [&::-webkit-scrollbar]:hidden">
                {/* Hai bản giống hệt nhau, dịch -50% là khớp liền mạch (keyframes marquee, index.css). Không dùng lớp
                    anim-marquee: lớp đó nằm ngoài layer nên thắng mọi lớp sm: của Tailwind, máy tính cũng sẽ chạy theo. */}
                <div className="flex w-max motion-safe:max-sm:[animation:marquee_26s_linear_infinite] sm:w-auto">
                  {[0, 1].map((copy) => (
                    <ul
                      key={copy}
                      aria-hidden={copy === 1 ? true : undefined}
                      className={`flex shrink-0 gap-2 pr-2 sm:flex-wrap sm:pr-0 ${copy === 1 ? "motion-reduce:hidden sm:hidden" : ""}`}
                    >
                      {techBadges.map((tag, i) => (
                        <li
                          key={tag}
                          className="flex shrink-0 cursor-default items-center gap-1.5 rounded-md border border-white/10 bg-slate-900 px-2.5 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-100 transition-colors duration-300 hover:border-neon-blue/40 hover:text-[#00f0ff] sm:border-white/5 sm:bg-slate-950/80 sm:px-3 sm:text-[10px] sm:text-slate-300"
                        >
                          <span aria-hidden="true" className={`h-1 w-1 rounded-full ${BADGE_DOTS[i % BADGE_DOTS.length]}`} />
                          {tag}
                        </li>
                      ))}
                    </ul>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {is3d && (
          <>
            {/* Chú thích: điện thoại + máy tính bảng dọc nằm dưới đáy; màn ngang từ md: bên trái / bên phải cảnh. */}
            <div className="pointer-events-none absolute inset-0 z-10">
              <div className="relative mx-auto h-full max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="absolute bottom-24 left-4 right-[72px] sm:left-6 md:landscape:bottom-auto md:landscape:left-6 md:landscape:right-auto md:landscape:top-1/2 md:landscape:w-[22rem] md:landscape:-translate-y-1/2 lg:landscape:left-8">
                  <div ref={cap1Ref} style={{ opacity: 0, visibility: "hidden" }} className="mx-auto max-w-sm md:landscape:mx-0">
                    <Caption
                      kicker="Bộ điều khiển HSL 4X"
                      title="ESP32-S3 hai nhân 240 MHz"
                      body="WiFi 2,4 GHz, Flash 8 MB, PSRAM 8 MB, ăng-ten rời IPEX."
                      link={{ to: "/san-pham/hsl4x/#3d", label: "Xoay bo mạch 3D" }}
                    />
                  </div>
                </div>
                <div className="absolute bottom-24 left-4 right-[72px] sm:left-6 md:landscape:bottom-auto md:landscape:left-auto md:landscape:right-6 md:landscape:top-1/2 md:landscape:w-[22rem] md:landscape:-translate-y-1/2 lg:landscape:right-8">
                  <div ref={cap2Ref} style={{ opacity: 0, visibility: "hidden" }} className="mx-auto max-w-sm md:landscape:mx-0">
                    <Caption
                      kicker="4 cổng LED độc lập · P15 – P18"
                      title="Tối đa 8.192 LED"
                      body="Mỗi cổng tới 2.048 LED. Trên 1.024 LED một cổng là chế độ Ultra Power HSL: chip nóng hơn, nên dán miếng nhôm tản nhiệt lên chip."
                      link={{ to: "/san-pham/hsl4x", label: "Xem thông số HSL 4X" }}
                    />
                  </div>
                </div>
                <div className="absolute bottom-24 left-4 right-[72px] sm:left-6 md:landscape:bottom-auto md:landscape:left-6 md:landscape:right-auto md:landscape:top-1/2 md:landscape:w-[22rem] md:landscape:-translate-y-1/2 lg:landscape:left-8">
                  <div ref={cap3Ref} style={{ opacity: 0, visibility: "hidden" }} className="mx-auto max-w-sm md:landscape:mx-0">
                    <Caption
                      kicker="Bộ điều khiển HSL 2X PRO"
                      title="Gọn 37,5 × 20 mm, vừa gậy POI"
                      body="2 cổng LED P15, P16, mỗi cổng tới 2.048 LED. Trên 1.024 LED một cổng là chế độ Ultra Power HSL: chip nóng hơn, nên dán miếng nhôm tản nhiệt lên chip. PCB 4 lớp, ăng-ten rời."
                      link={{ to: "/san-pham/hsl2x-pro/#3d", label: "Xoay bo 2X PRO 3D" }}
                    />
                  </div>
                </div>
                <div className="absolute bottom-24 left-4 right-[72px] sm:left-6 md:landscape:bottom-auto md:landscape:left-6 md:landscape:right-auto md:landscape:top-1/2 md:landscape:w-[24rem] md:landscape:-translate-y-1/2 lg:landscape:left-8">
                  <div ref={cap4Ref} style={{ opacity: 0, visibility: "hidden" }} className="mx-auto max-w-sm md:landscape:mx-0 md:landscape:max-w-none">
                    <FinaleCard />
                  </div>
                </div>
              </div>
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10">
              <div className="mx-auto flex max-w-7xl px-4 sm:px-6 lg:px-8">
                <div ref={hintRef} className="flex flex-col items-start gap-1 font-mono text-[11px] uppercase tracking-widest text-slate-400">
                  <span>Cuộn để xem bên trong bo mạch</span>
                  <ChevronDown className="h-4 w-4 animate-bounce text-neon-blue-bright" />
                </div>
              </div>
            </div>

            {/* Thanh hiệu ứng, tránh góc phải dưới (nút Zalo + nút lên đầu trang).
                Điện thoại: nằm ngay dưới thanh menu, ẩn khi chữ còn hiện (tránh đè nút), vuốt ngang được. */}
            <div
              className={`absolute inset-x-0 top-[76px] z-20 transition-opacity duration-500 md:inset-x-auto md:bottom-8 md:right-24 md:top-auto max-md:group-data-[intro=1]/hero:pointer-events-none max-md:group-data-[intro=1]/hero:opacity-0 ${
                ready ? "" : "pointer-events-none opacity-0"
              }`}
            >
              <div className="mx-auto w-max max-w-full overflow-x-auto px-4 [scrollbar-width:none] md:px-0 [&::-webkit-scrollbar]:hidden">
                <div
                  role="group"
                  aria-label="Hiệu ứng LED mô phỏng"
                  className="flex items-center gap-0.5 rounded-full border border-white/10 bg-slate-950/85 p-1 shadow-2xl sm:gap-1 sm:p-1.5 md:backdrop-blur-md"
                >
                  <span className="hidden px-3 font-mono text-[10px] uppercase tracking-widest text-slate-500 lg:inline">Hiệu ứng</span>
                  {EFFECTS.map(({ id, label, Icon, active }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={effect === id}
                      onClick={() => pickEffect(id)}
                      className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-colors sm:px-3.5 sm:py-2 sm:text-xs ${
                        effect === id ? `ring-1 ${active}` : "text-slate-400 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <Icon className="hidden h-3.5 w-3.5 sm:block" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/** Thẻ nhịp cuối: viền gradient chạy (hsl-cta-border, index.css) để khác các chú thích trước, kèm 2 nút sang trang sản phẩm. */
function FinaleCard() {
  return (
    <div className="hsl-cta-border rounded-2xl p-px shadow-2xl">
      <div className="rounded-[15px] bg-slate-950/90 p-5 md:backdrop-blur-md">
        <p className="font-mono text-[11px] uppercase tracking-widest text-neon-blue-bright">Chạy chung một show</p>
        <p className="mt-1.5 font-display text-xl font-bold text-white sm:text-2xl">Hai bộ điều khiển, một nhịp sáng</p>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
          HSL 4X và HSL 2X PRO nhận chung kịch bản qua xLights, Art-Net hoặc Tab Timecode của Tool ARGB HSL: dải LED sân khấu
          và gậy POI đổi màu cùng một nhịp.
        </p>
        <div className="mt-4 flex gap-2">
          <Link
            to="/san-pham/hsl4x"
            className="flex-1 rounded-full bg-gradient-to-r from-neon-pink to-neon-blue px-4 py-2.5 text-center font-display text-xs font-bold uppercase tracking-wider text-white transition-transform hover:scale-102"
          >
            HSL 4X
          </Link>
          <Link
            to="/san-pham/hsl2x-pro"
            className="flex-1 rounded-full border border-white/15 bg-slate-900 px-4 py-2.5 text-center font-display text-xs font-bold uppercase tracking-wider text-white transition-colors hover:border-white/30 hover:bg-slate-800"
          >
            HSL 2X PRO
          </Link>
        </div>
      </div>
    </div>
  );
}

function Caption({ kicker, title, body, link }: { kicker: string; title: string; body: string; link: { to: string; label: string } }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/80 p-5 shadow-2xl md:backdrop-blur-md">
      <p className="font-mono text-[11px] uppercase tracking-widest text-neon-blue-bright">{kicker}</p>
      <p className="mt-1.5 font-display text-xl font-bold text-white sm:text-2xl">{title}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{body}</p>
      <Link
        to={link.to}
        className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neon-pink-bright hover:text-white"
      >
        <Rotate3d className="h-3.5 w-3.5" />
        {link.label}
      </Link>
    </div>
  );
}
