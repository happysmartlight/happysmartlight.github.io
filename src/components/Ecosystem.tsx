import { useState, useEffect, useRef } from "react";
import { Laptop, Cpu, Radio, Network, SlidersHorizontal, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useInView, usePrefersReducedMotion } from "../hooks/perf";
import { createFlow, type Flow } from "./ecosystemFlow";
import { canRun3D, hasFinePointer, qualityTier } from "./scene3d/support";
import { ECO_SOFTWARE, ECO_STOPS, type EcoSoftware } from "./scene3d/ecoSteps";
import { useLazyEngine } from "./scene3d/useLazyEngine";
import type { EcoEngine } from "./scene3d/ecoEngine";

/** Nhãn trên sơ đồ 3D: ẩn tới khi engine đặt vị trí lần đầu. */
const LABEL = "absolute left-0 top-0 max-w-[46%] rounded-md border border-white/10 bg-black/65 px-2 py-1 leading-tight opacity-0 backdrop-blur-sm transition-opacity duration-500";

interface SoftwareNode {
  id: EcoSoftware;
  name: string;
  type: string;
  useCase: string;
  dataRate: string;
  latency: string;
  desc: string;
  glowColor: "pink" | "blue" | "purple";
  particleColor: string;
  flowDirection: "fast" | "normal" | "burst";
}

/** Thứ tự = thứ tự mốc trong cảnh 3D (ECO_SOFTWARE trong scene3d/ecoSteps.ts). */
const softwareNodes: SoftwareNode[] = [
  {
    id: "xlights",
    name: "xLights Software",
    type: "Dự án kịch bản đồng bộ âm nhạc chuyên sâu",
    useCase: "Biểu diễn nhạc hội nghệ thuật, trang trí mùa lễ hội, nhạc nước chuyên nghiệp với timeline nhạc chi tiết từng mili-giây.",
    dataRate: "DDP / E1.31 (~15 - 50Kbps/cổng)",
    latency: "< 2ms ở tần số 40Hz",
    desc: "Phần mềm mã nguồn mở mạnh mẽ, được cộng đồng quốc tế tin dùng để vẽ mô hình LED đa chiều, nạp tệp nhạc wav/mp3, đặt từng keyframe biến chuyển màu săc cho hàng triệu điểm pixel đồng loạt.",
    glowColor: "pink",
    particleColor: "rgba(255, 0, 127, 0.8)",
    flowDirection: "burst",
  },
  {
    id: "ledfx",
    name: "LedFx Audio Engine",
    type: "Phân tích và phản hồi âm thanh trực tiếp",
    useCase: "Phòng Bar, Gaming Room cá nhân, sân khấu Club. LED chớp nhảy và lướt sóng dải tần hoàn hảo theo nhịp tiếng Bass/Mids/Highs.",
    dataRate: "E1.31 dmx / Art-Net (~25Kbps)",
    latency: "< 1ms (Cực nhạy âm thanh)",
    desc: "Engine phân tích tần số âm thanh từ card máy tính thời gian thực. Tự phát luồng sáng pixel nhấp nháy, nổ bùm, rượt đuổi dải màu mượt mà ôm trọn khoảnh khắc EDM cao trào.",
    glowColor: "blue",
    particleColor: "rgba(0, 240, 255, 0.8)",
    flowDirection: "fast",
  },
  {
    id: "wled",
    name: "ARGB HSL Mobile App",
    type: "Điều khiển phân nhóm và cấu hình qua Wi-Fi",
    useCase: "Thiết kế LED phòng ngủ, gầm tủ bếp, lắp ráp LED nội thất xe hơi, trang trí nhà thông minh hằng ngày trực tiếp thuận tiện.",
    dataRate: "Wi-Fi · HTTP JSON API",
    latency: "< 5ms (Tối ưu phản xạ chuyển đổi kịch bản)",
    desc: "Ứng dụng di động độc quyền thiết kế riêng cho hệ sinh thái ARGB HSL Việt Nam. Tự tìm mạch trong mạng Wi-Fi, tinh chỉnh màu sắc sRGB kịch bản rộng, hỗ trợ chia tới 16 phân vùng độc lập tùy biến kịch bản cực mượt.",
    glowColor: "purple",
    particleColor: "rgba(168, 85, 247, 0.8)",
    flowDirection: "normal",
  },
  {
    id: "artnet",
    name: "Art-Net / DMX Standard",
    type: "Chuẩn điều khiển ánh sáng sân khấu sự kiện",
    useCase: "Đồng bộ dây cáp đèn Moving Head sân khấu, hệ thống sương mù khói lửa, dàn Laser hoành tráng trong hội trường sự kiện lớn.",
    dataRate: "Art-Net IV (DMX over IP, ~250Kbps)",
    latency: "~3 - 5ms tiêu chuẩn",
    desc: "Giao thức truyền gói tin DMX512 qua chuẩn cáp mạng Ethernet/Wi-Fi thông dụng. Giúp bộ điều khiển Happy Smart Light dễ dàng kết nối thẳng vào bàn Mixer điều khiển ánh sáng của kỹ thuật viên sân khấu chuyên nghiệp.",
    glowColor: "blue",
    particleColor: "rgba(6, 182, 212, 0.8)",
    flowDirection: "normal",
  },
];
/** Tên ngắn trên thanh số + màu nhấn từng mốc (mốc 5 = bộ chuyển mức trên bo). */
const SHORT = ["xLights", "LedFx", "HSL App", "Art-Net", "Level Shifter"];
const TONE = {
  pink: { text: "text-neon-pink-bright", box: "border-neon-pink/30 bg-neon-pink/10", dot: "bg-neon-pink shadow-[0_0_8px_#ff2d95]", border: "border-neon-pink/30" },
  blue: { text: "text-neon-blue-bright", box: "border-neon-blue/30 bg-neon-blue/10", dot: "bg-neon-blue shadow-[0_0_8px_#00e5ff]", border: "border-neon-blue/30" },
  purple: { text: "text-purple-300", box: "border-purple-500/30 bg-purple-500/10", dot: "bg-purple-500 shadow-[0_0_8px_#a855f7]", border: "border-purple-500/30" },
  yellow: { text: "text-yellow-400", box: "border-yellow-500/30 bg-yellow-500/10", dot: "bg-yellow-400 shadow-[0_0_8px_#facc15]", border: "border-yellow-500/30" },
} as const;
const toneOf = (i: number) => (i < softwareNodes.length ? TONE[softwareNodes[i].glowColor] : TONE.yellow);
const NSTOP = ECO_STOPS.length;
const ICON = { xlights: Laptop, ledfx: Network, wled: SlidersHorizontal, artnet: Laptop } as const;

function Heading({ big = false }: { big?: boolean }) {
  return (
    <>
      <span className="font-mono text-xs font-bold uppercase tracking-widest text-neon-blue-bright">Hệ sinh thái đa kết nối mở</span>
      <h2 className={`mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl ${big ? "lg:text-5xl" : ""}`}>
        Cầu Nối Tuyệt Đối Giữa{" "}
        <span className="bg-gradient-to-r from-neon-pink-bright via-purple-400 to-neon-blue-bright bg-clip-text text-transparent">Ứng Dụng & Thiết Bị</span>
      </h2>
      <p className={`mt-4 text-sm leading-relaxed sm:text-base ${big ? "text-slate-300" : "text-slate-400"}`}>
        Happy Smart Light là phần cứng hoàn thiện trung gian lý tưởng, chuyển hóa tức thời các dữ liệu điểm màu phức tạp từ PC/Điện thoại sang các dải bóng đèn LED phát sáng nghệ thuật.
      </p>
    </>
  );
}

/**
 * Phần Hệ sinh thái. HTML tĩnh (SSR) = danh sách phần mềm + sơ đồ 2D. Máy đủ khoẻ (scene3d/support) thì section dài
 * ra thành khung dính full màn hình như hero: sơ đồ truyền dẫn 3D (scene3d/ecoEngine.ts), cuộn tới đâu đổi phần mềm
 * tới đó (thẻ thông tin hiện theo), mốc cuối sà vào bo HSL 4X nói về bộ chuyển mức Level Shifter. Thanh số 01–05
 * (bên phải trên máy tính, dưới thanh menu trên điện thoại; ẩn khi tiêu đề còn hiện) nhảy thẳng tới mốc.
 */
export default function Ecosystem() {
  const [mode, setMode] = useState<"static" | "3d">("static");
  const [step, setStep] = useState(-1);
  const [software, setSoftware] = useState<EcoSoftware>(ECO_SOFTWARE[0]);
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const introBoxRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLOListElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const labelApp = useRef<HTMLDivElement>(null);
  const labelRouter = useRef<HTMLDivElement>(null);
  const labelCtrl = useRef<HTMLDivElement>(null);
  const labelLeds = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (canRun3D()) setMode("3d");
  }, []);

  const fail = () => setMode("static");
  useLazyEngine<EcoEngine>(
    mode === "3d",
    sectionRef,
    async () => {
      const host = hostRef.current;
      const section = sectionRef.current;
      if (!host || !section) return null;
      const { createEcoEngine } = await import("./scene3d/ecoEngine");
      const engine = createEcoEngine({
        host,
        section,
        quality: qualityTier(),
        interactive: hasFinePointer(),
        overlays: { intro: introRef.current, introBox: introBoxRef.current, rail: railRef.current, hint: hintRef.current, cards: cardRefs.current },
        labels: { app: labelApp.current, router: labelRouter.current, ctrl: labelCtrl.current, leds: labelLeds.current },
        onStep: setStep,
        onSoftware: setSoftware,
        onReady: () => {},
        onError: fail,
      });
      if (import.meta.env.DEV) (window as unknown as { __hslEco?: EcoEngine }).__hslEco = engine;
      return engine;
    },
    fail,
  );

  /** Cuộn thẳng tới mốc i (cùng công thức vị trí cuộn với engine). */
  const jump = (i: number) => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    if (!section || !sticky) return;
    const total = section.offsetHeight - sticky.clientHeight;
    const top = section.getBoundingClientRect().top + window.scrollY + ECO_STOPS[i] * total;
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  };

  if (mode === "static") return <StaticEcosystem />;
  const current = softwareNodes.find((n) => n.id === software) ?? softwareNodes[0];

  return (
    <section id="ecosystem" data-stage="" ref={sectionRef} className="group/eco relative h-[480svh] border-t border-white/5 md:h-[540svh]">
      <div ref={stickyRef} className="sticky top-0 isolate h-svh min-h-[600px] overflow-hidden bg-cyber-dark">
        {/* Ảnh chụp toàn cảnh mở đầu: hiện trong lúc tải cảnh 3D (canvas hiện dần đè lên). */}
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet="/img/home/eco-3d-m.webp" />
          <img src="/img/home/eco-3d.webp" alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        </picture>
        <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-cyber-dark to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-cyber-dark to-transparent" />

        {/* Nhãn bám theo vật thể 3D (engine đặt vị trí mỗi khung, kẹp trong phần màn hình trống). */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[5] overflow-hidden font-mono uppercase">
          <div ref={labelApp} className={`${LABEL} text-center`}>
            <span className="block text-[10px] font-bold tracking-wider text-white">{current.name}</span>
            <span className="block text-[8px] text-slate-400">Ứng dụng phát dữ liệu</span>
          </div>
          <div ref={labelRouter} className={LABEL}>
            <span className="block text-[9px] font-bold text-slate-200">Wi-Fi Router 2.4GHz</span>
            <span className="block text-[8px] text-emerald-400">Truyền tải UDP / HTTP</span>
          </div>
          <div ref={labelCtrl} className={LABEL}>
            <span className="block text-[9px] font-bold tracking-wider text-neon-blue-bright">Happy Smart Light 4X</span>
            <span className="block text-[8px] text-yellow-500">Level Shifter 3.3V → 5V</span>
          </div>
          <div ref={labelLeds} className={`${LABEL} text-center`}>
            <span className="block text-[9px] font-bold text-pink-400">4 cổng LED · P15 – P18</span>
            <span className="block text-[8px] text-slate-400">Đồng bộ hiệu ứng dải LED ARGB</span>
          </div>
        </div>

        {/* Mở đầu: tiêu đề phần + lớp tối phía sau, mờ dần khi máy quay vào mốc 1 (engine ghi opacity / transform). */}
        <div ref={introRef} className="pointer-events-none absolute inset-0 z-10">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[62%] bg-gradient-to-b from-cyber-dark via-cyber-dark/80 to-transparent md:landscape:hidden" />
          <div aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-[58%] bg-gradient-to-r from-cyber-dark from-10% via-cyber-dark/80 via-45% to-transparent md:landscape:block" />
          <div className="relative mx-auto flex h-full max-w-7xl items-start px-4 pt-24 sm:px-6 sm:pt-28 md:landscape:items-center md:landscape:pt-0 lg:px-8">
            <div ref={introBoxRef} className="max-w-xl">
              <Heading big />
              <ul className="mt-5 hidden flex-wrap gap-2 sm:flex">
                {SHORT.map((label, i) => (
                  <li key={label} className="flex items-center gap-1.5 rounded-md border border-white/10 bg-slate-950/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-slate-300">
                    <span className={`font-bold ${toneOf(i).text}`}>0{i + 1}</span>
                    {label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Thẻ từng mốc: điện thoại / màn dọc nằm dưới đáy (chừa góc phải dưới cho nút Zalo + lên đầu trang), màn ngang
            từ md: bên trái giữa khung. Engine đo các khung này để đặt sơ đồ vào phần còn trống. */}
        <div className="pointer-events-none absolute inset-0 z-10">
          <div className="relative mx-auto h-full max-w-7xl px-4 sm:px-6 lg:px-8">
            {ECO_STOPS.map((_, i) => (
              <div
                key={i}
                className="absolute bottom-4 left-3 right-[72px] sm:bottom-6 sm:left-6 md:landscape:bottom-auto md:landscape:left-6 md:landscape:right-auto md:landscape:top-1/2 md:landscape:w-[25rem] md:landscape:-translate-y-1/2 lg:landscape:left-8"
              >
                <div
                  ref={(el) => {
                    cardRefs.current[i] = el;
                  }}
                  style={{ opacity: 0, visibility: "hidden" }}
                  className="mx-auto max-w-md md:landscape:mx-0"
                >
                  {i < softwareNodes.length ? <SoftwareCard node={softwareNodes[i]} i={i} /> : <ShifterCard i={i} />}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10">
          <div className="mx-auto flex max-w-7xl px-4 sm:px-6 lg:px-8">
            <div ref={hintRef} className="flex flex-col items-start gap-1 font-mono text-[11px] uppercase tracking-widest text-slate-400">
              <span>Cuộn để đổi phần mềm điều khiển</span>
              <ChevronDown className="h-4 w-4 animate-bounce text-neon-blue-bright" />
            </div>
          </div>
        </div>

        {/* Thanh chọn mốc, ẩn khi tiêu đề còn hiện. Máy tính (màn ngang): cột bên phải. Điện thoại / màn dọc: hàng số dưới thanh menu. */}
        <nav
          aria-label="Chọn phần mềm"
          className="absolute inset-x-0 top-[76px] z-20 transition-opacity duration-500 group-data-[intro=1]/eco:pointer-events-none group-data-[intro=1]/eco:opacity-0 md:landscape:inset-x-auto md:landscape:right-6 md:landscape:top-1/2 md:landscape:-translate-y-1/2 lg:landscape:right-8"
        >
          <ol
            ref={railRef}
            className="mx-auto flex w-max gap-1 rounded-full border border-white/10 bg-slate-950/85 p-1 md:landscape:flex-col md:landscape:gap-0.5 md:landscape:rounded-2xl md:landscape:p-1.5 md:landscape:backdrop-blur-md"
          >
            {SHORT.map((label, i) => {
              const on = i === step;
              return (
                <li key={label}>
                  <button
                    type="button"
                    aria-current={on ? "step" : undefined}
                    onClick={() => jump(i)}
                    className={`flex cursor-pointer items-center gap-2 rounded-full px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors md:landscape:w-full md:landscape:rounded-xl md:landscape:px-3 md:landscape:py-2 ${
                      on ? "bg-white/10 text-white" : "text-slate-500 hover:bg-white/5 hover:text-slate-200"
                    }`}
                  >
                    <span className={`font-bold ${on ? toneOf(i).text : ""}`}>0{i + 1}</span>
                    <span className={`${on ? "inline" : "hidden"} md:landscape:inline`}>{label}</span>
                    <span aria-hidden="true" className={`hidden h-1.5 w-1.5 rounded-full md:landscape:ml-auto md:landscape:block ${on ? toneOf(i).dot : "bg-white/10"}`} />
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

function CardHead({ i, kicker, Icon }: { i: number; kicker: string; Icon: typeof Laptop }) {
  const tone = toneOf(i);
  return (
    <div className="flex items-center gap-3">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${tone.box}`}>
        <Icon className={`h-4 w-4 ${tone.text}`} />
      </span>
      <p className="truncate font-mono text-[11px] uppercase tracking-widest text-slate-400">
        <span className={`font-bold ${tone.text}`}>0{i + 1}</span>
        <span className="text-slate-600"> / 0{NSTOP} · </span>
        {kicker}
      </p>
    </div>
  );
}

/** Thẻ một phần mềm: tên, loại, mô tả, kịch bản phù hợp (từ sm), băng thông, độ trễ. */
function SoftwareCard({ node, i }: { node: SoftwareNode; i: number }) {
  const tone = toneOf(i);
  return (
    <article className={`rounded-2xl border bg-slate-950/85 p-4 shadow-2xl sm:p-5 md:backdrop-blur-md ${tone.border}`}>
      <CardHead i={i} kicker="Phần mềm nguồn" Icon={ICON[node.id]} />
      <h3 className="mt-3 font-display text-lg font-bold leading-snug text-white sm:text-2xl">{node.name}</h3>
      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wide text-slate-500">{node.type}</p>
      {/* Điện thoại: 3 dòng (chừa chỗ cho sơ đồ phía trên); bản tĩnh / màn rộng hiện đủ. */}
      <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-slate-300 sm:line-clamp-none sm:text-sm">{node.desc}</p>
      <div className="mt-3 hidden rounded-lg border border-white/5 bg-slate-900/70 px-3 py-2 sm:block">
        <span className="block font-mono text-[9px] font-bold uppercase tracking-wider text-slate-500">Kịch bản phù hợp</span>
        <span className="mt-0.5 block text-xs leading-snug text-[#00f0ff]">{node.useCase}</span>
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-1.5">
        <div className="rounded-lg border border-white/5 bg-slate-900/70 px-2.5 py-1.5">
          <dt className="font-mono text-[9px] font-bold uppercase tracking-wider text-slate-500">Băng thông</dt>
          <dd className="mt-0.5 font-mono text-[11px] leading-tight text-zinc-200">{node.dataRate}</dd>
        </div>
        <div className="rounded-lg border border-white/5 bg-slate-900/70 px-2.5 py-1.5">
          <dt className="font-mono text-[9px] font-bold uppercase tracking-wider text-slate-500">Độ trễ truyền</dt>
          <dd className="mt-0.5 font-mono text-[11px] font-bold leading-tight text-neon-pink-bright">{node.latency}</dd>
        </div>
      </dl>
    </article>
  );
}

/** Mốc cuối: bộ chuyển mức logic trên bo (nội dung cũ của hộp "Kiến thức chuyên môn"). */
function ShifterCard({ i }: { i: number }) {
  const tone = toneOf(i);
  return (
    <article className={`rounded-2xl border bg-slate-950/85 p-4 shadow-2xl sm:p-5 md:backdrop-blur-md ${tone.border}`}>
      <CardHead i={i} kicker="Kiến thức chuyên môn" Icon={Cpu} />
      <h3 className="mt-3 font-display text-lg font-bold leading-snug text-white sm:text-2xl">
        Chuyển mức logic <span className="text-yellow-400">3.3V → 5V</span> có sẵn trên mạch
      </h3>
      <p className="mt-2 line-clamp-4 text-[13px] leading-relaxed text-slate-300 sm:line-clamp-none sm:text-sm">
        Chip chuyển mức logic (<span className="text-yellow-400">Level Shifter</span>) là tuyệt đối cần thiết vì ESP32 xuất tín hiệu 3.3V, trong khi IC dải LED WS2812B/SK6812 yêu cầu chuẩn 5.0V để không bị chớp giật hoặc lỗi điểm ảnh. Happy Smart Light trang bị nó mặc định.
      </p>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {["ESP32-S3 · 3.3V", "LED ARGB · 5V", "4 cổng P15 – P18"].map((tag) => (
          <li key={tag} className="rounded-md border border-white/10 bg-slate-900 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-slate-200">
            {tag}
          </li>
        ))}
      </ul>
    </article>
  );
}

/** Bản tĩnh (SSR, máy không chạy 3D, "giảm chuyển động"): danh sách phần mềm (bấm để mở) + sơ đồ 2D có dòng hạt sáng. */
function StaticEcosystem() {
  const [selectedNodeId, setSelectedNodeId] = useState<string>("xlights");


  const selectedNode = softwareNodes.find((n) => n.id === selectedNodeId) || softwareNodes[0];

  const handleNodeSelect = (nodeId: string) => {
    setSelectedNodeId(nodeId);
  };

  const { ref: sectionRef, inView } = useInView<HTMLElement>();

  // Dòng hạt sáng trên sơ đồ (canvas 2D, ecosystemFlow.ts). Chỉ chạy khi phần này đang hiện trên màn hình.
  const schematicRef = useRef<HTMLDivElement>(null);
  const flowCanvasRef = useRef<HTMLCanvasElement>(null);
  const appNodeRef = useRef<HTMLDivElement>(null);
  const routerNodeRef = useRef<HTMLDivElement>(null);
  const routerIconRef = useRef<HTMLDivElement>(null);
  const ctrlNodeRef = useRef<HTMLDivElement>(null);
  const ctrlIconRef = useRef<HTMLDivElement>(null);
  const ledsRef = useRef<HTMLDivElement>(null);
  const ch1Ref = useRef<HTMLDivElement>(null);
  const ch2Ref = useRef<HTMLDivElement>(null);
  const flowRef = useRef<Flow | null>(null);
  const inViewRef = useRef(inView);
  inViewRef.current = inView;

  useEffect(() => {
    const canvas = flowCanvasRef.current;
    const container = schematicRef.current;
    const nodes = [appNodeRef, routerIconRef, routerNodeRef, ctrlIconRef, ctrlNodeRef, ledsRef, ch1Ref, ch2Ref].map((r) => r.current);
    if (!canvas || !container || nodes.some((n) => !n)) return;
    const [app, routerIcon, router, controllerIcon, controller, leds, ch1, ch2] = nodes as HTMLDivElement[];
    const flow = createFlow({
      canvas,
      container,
      anchors: { app, routerIcon, router, controllerIcon, controller, leds, ch1, ch2 },
      color: selectedNode.particleColor,
      mode: selectedNode.flowDirection,
      still: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
    });
    flowRef.current = flow;
    flow.setRunning(inViewRef.current);
    return () => {
      flow.dispose();
      flowRef.current = null;
    };
    // Tạo một lần; đổi phần mềm đi qua setTheme bên dưới.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    flowRef.current?.setTheme(selectedNode.particleColor, selectedNode.flowDirection);
  }, [selectedNode.particleColor, selectedNode.flowDirection]);

  useEffect(() => {
    flowRef.current?.setRunning(inView);
  }, [inView]);

  return (
    <section ref={sectionRef} id="ecosystem" className="relative py-[65px] overflow-hidden">
      <div className="absolute inset-0 bg-radial-at-t from-slate-900/40 via-cyber-dark to-cyber-dark -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16" id="ecosystem-intro">
          <span className="font-mono text-xs text-neon-blue-bright uppercase tracking-widest font-bold">
            HỆ SINH THÁI ĐA KẾT NỐI MỞ
          </span>
          <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
            Cầu Nối Tuyệt Đối Giữa{" "}
            <span className="bg-gradient-to-r from-neon-pink-bright via-purple-400 to-neon-blue-bright bg-clip-text text-transparent">
              Ứng Dụng & Thiết Bị
            </span>
          </h2>
          <p className="mt-4 text-slate-400 text-sm sm:text-base leading-relaxed">
            Happy Smart Light là phần cứng hoàn thiện trung gian lý tưởng, chuyển hóa tức thời các dữ liệu điểm màu phức tạp từ PC/Điện thoại sang các dải bóng đèn LED phát sáng nghệ thuật.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-stretch" id="ecosystem-layout">
          {/* Left Software Switcher Column with In-Place Accordion Expansion */}
          <div className="lg:col-span-6 flex flex-col justify-start" id="ecosystem-left">
            <div className="space-y-4">
              <span className="font-mono text-[10px] uppercase text-slate-500 tracking-wider block">
                [BƯỚC 1] CHỌN PHẦN MỀM GỐC ĐỂ XEM CHI TIẾT (TOUCH/CLICK):
              </span>
              <div className="space-y-3.5">
                {softwareNodes.map((node) => {
                  const isActive = node.id === selectedNodeId;
                  const isPink = node.glowColor === "pink";
                  const isPurple = node.glowColor === "purple";
                  const glowClass = isPink
                    ? "hover:border-neon-pink/40 hover:bg-neon-pink/5"
                    : isPurple
                    ? "hover:border-purple-500/40 hover:bg-purple-500/5"
                    : "hover:border-neon-blue/40 hover:bg-neon-blue/5";

                  return (
                    <div
                      key={node.id}
                      onClick={() => handleNodeSelect(node.id)}
                      className={`w-full text-left p-5 rounded-2xl border transition-all duration-300 cursor-pointer flex flex-col justify-start group select-none ${
                        isActive
                          ? isPink
                            ? "bg-neon-pink/10 border-neon-pink/40 text-white shadow-lg shadow-neon-pink/5"
                            : isPurple
                            ? "bg-purple-500/10 border-purple-500/40 text-white shadow-lg shadow-purple-500/5"
                            : "bg-neon-blue/10 border-neon-blue/40 text-white shadow-lg shadow-neon-blue/5"
                          : "bg-slate-950/40 border-white/5 text-slate-400" + " " + glowClass
                      }`}
                      id={`software-node-card-${node.id}`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <div className="flex items-center space-x-3.5">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all ${
                            isActive
                              ? isPink
                                ? "bg-neon-pink/20 border-neon-pink/40 text-neon-pink-bright"
                                : isPurple
                                ? "bg-purple-500/20 border-purple-500/40 text-purple-400"
                                : "bg-neon-blue/20 border-neon-blue/40 text-neon-blue-bright"
                              : "bg-slate-900 border-white/5 text-slate-400 group-hover:scale-105"
                          }`}>
                            {node.id === "wled" ? (
                              <SlidersHorizontal className="w-5 h-5" />
                            ) : node.id === "ledfx" ? (
                              <Network className="w-5 h-5" />
                            ) : (
                              <Laptop className="w-5 h-5" />
                            )}
                          </div>
                          <div>
                            <span className="font-display font-semibold text-sm sm:text-base text-zinc-100 block group-hover:text-white transition-colors">
                              {node.name}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500 group-hover:text-slate-400 block transition-colors mt-0.5">
                              {node.type}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          <span className={`text-[10px] font-mono tracking-wider ${isActive ? "text-neon-blue-bright" : "text-slate-600"} hidden sm:inline`}>
                            {isActive ? "ĐANG MỞ" : "XEM CHI TIẾT"}
                          </span>
                          <div className="w-2.5 h-2.5 rounded-full relative flex">
                            {isActive && (
                              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                                isPink ? "bg-neon-pink" : isPurple ? "bg-purple-500" : "bg-neon-blue"
                              }`} />
                            )}
                            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                              isActive
                                ? isPink
                                  ? "bg-neon-pink-bright"
                                  : isPurple
                                  ? "bg-purple-400"
                                  : "bg-neon-blue-bright"
                                : "bg-slate-700"
                            }`} />
                          </div>
                        </div>
                      </div>

                      {/* Expanding Accordion Segment */}
                      <AnimatePresence initial={false}>
                        {isActive && (
                          <motion.div
                            initial={{ height: 0, opacity: 0, marginTop: 0 }}
                            animate={{ height: "auto", opacity: 1, marginTop: 18 }}
                            exit={{ height: 0, opacity: 0, marginTop: 0 }}
                            transition={{ duration: 0.3, ease: "easeInOut" }}
                            className="overflow-hidden w-full"
                          >
                            <div className="border-t border-white/5 pt-4" onClick={(e) => e.stopPropagation()}>
                              <p className="text-xs sm:text-sm text-slate-300 font-sans font-light leading-relaxed mb-4">
                                {node.desc}
                              </p>
                              
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3.5 border-t border-white/5 font-mono text-[11px] leading-relaxed">
                                <div className="space-y-1">
                                  <span className="text-slate-500 block text-[9px] uppercase font-bold tracking-wider">KỊCH BẢN PHÙ HỢP:</span>
                                  <span className="text-[#00f0ff] font-medium block leading-normal">{node.useCase}</span>
                                </div>
                                <div className="grid grid-cols-2 sm:flex sm:flex-col gap-3 sm:gap-2">
                                  <div>
                                    <span className="text-slate-500 block text-[9px] uppercase font-bold tracking-wider">BĂNG THÔNG:</span>
                                    <span className="text-zinc-200 font-medium block mt-0.5">{node.dataRate}</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-500 block text-[9px] uppercase font-bold tracking-wider">ĐỘ TRỄ TRUYỀN:</span>
                                    <span className="text-neon-pink-bright font-bold block mt-0.5">{node.latency}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: VERTICAL Flow Transmission Chart */}
          <div className="lg:col-span-6 flex flex-col justify-center items-center" id="ecosystem-right">
            <div className="w-full bg-glass border border-white/10 rounded-3xl p-6 sm:p-8 flex flex-col justify-between h-full relative overflow-hidden">
              <span className="font-mono text-[10px] uppercase text-slate-500 tracking-wider block mb-5">
                [BƯỚC 2] BIỂU ĐỒ TRUYỀN DẪN THỜI GIAN THỰC (VERTICAL REAL-TIME FLOW):
              </span>

              {/* Centered Vertical Canvas */}
              <div ref={schematicRef} className="relative w-full h-[520px] bg-black/50 border border-white/5 rounded-2xl p-6 flex flex-col justify-between items-center overflow-hidden" id="schematic-canvas">
                {/* Dây nối + dòng hạt sáng + LED sáng (canvas 2D vẽ đè lên các nút, không nhận chuột). */}
                <canvas ref={flowCanvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 h-full w-full" />

                {/* Vertical Node 1: Source Application */}
                <div ref={appNodeRef} className="flex flex-col items-center space-y-1 z-10" id="schematic-node-app">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center bg-slate-900 border transition-all duration-300 ${
                    selectedNode.glowColor === "pink"
                      ? "border-neon-pink/40 shadow-glow-pink/30 text-neon-pink-bright"
                      : selectedNode.glowColor === "purple"
                      ? "border-purple-500/40 shadow-glow-dual/30 text-purple-400"
                      : "border-neon-blue/40 shadow-glow-blue/30 text-neon-blue-bright"
                  }`}>
                    {selectedNode.id === "wled" ? (
                      <SlidersHorizontal className="w-6 h-6 animate-pulse" />
                    ) : selectedNode.id === "ledfx" ? (
                      <Network className="w-6 h-6 animate-pulse" />
                    ) : (
                      <Laptop className="w-6 h-6" />
                    )}
                  </div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-white mt-1">
                    {selectedNode.name}
                  </span>
                  <span className="text-[8px] font-mono text-slate-500 uppercase">Ứng dụng phát dữ liệu</span>
                </div>

                {/* Vertical Node 2: Wi-Fi Router / Network */}
                <div ref={routerNodeRef} className="flex flex-col items-center space-y-1 z-10" id="schematic-node-router">
                  <div ref={routerIconRef} className="w-11 h-11 rounded-xl flex items-center justify-center bg-slate-900 border border-white/10 text-slate-300">
                    <Radio className="w-5 h-5 text-[#00f0ff] animate-pulse" />
                  </div>
                  <span className="text-[10px] font-mono font-bold uppercase text-slate-300">
                    Wi-Fi Router 2.4GHz
                  </span>
                  <span className="text-[8px] font-mono text-emerald-400 uppercase">
                    Truyền tải UDP / HTTP
                  </span>
                </div>

                {/* Vertical Node 3: Happy Smart Light Hardware */}
                <div ref={ctrlNodeRef} className="flex flex-col items-center space-y-1 z-10" id="schematic-node-controller">
                  <div ref={ctrlIconRef} className="w-16 h-16 rounded-2xl flex items-center justify-center bg-slate-950 border-2 border-[#00f0ff] shadow-glow-blue text-white relative">
                    <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 animate-ping" />
                    <Cpu className="w-8 h-8 text-[#00f0ff]" />
                  </div>
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-neon-blue-bright mt-1">
                    Happy Smart Light Controller
                  </span>
                  <span className="text-[8px] font-mono text-yellow-500 uppercase">
                    Level Shifter 3.3V → 5V Safe Signal
                  </span>
                </div>

                {/* Vertical Node 4: LEDs arrays */}
                <div className="flex flex-col items-center space-y-2 z-10" id="schematic-node-leds">
                  <div ref={ledsRef} className="flex space-x-3 bg-slate-900/80 px-4 py-1.5 rounded-xl border border-white/10 shadow-lg" id="schematic-led-strips">
                    {/* Strip CH1 */}
                    <div className="flex space-x-1 items-center">
                      <span className="text-[8px] font-mono text-slate-500 mr-1 font-bold">CH1</span>
                      <div ref={ch1Ref} className="h-2.5 w-[72px] sm:w-[117px]" />
                    </div>
                    {/* Strip CH2 */}
                    <div className="flex space-x-1 items-center border-l border-white/10 pl-3">
                      <span className="text-[8px] font-mono text-slate-500 mr-1 font-bold">CH2</span>
                      <div ref={ch2Ref} className="h-2.5 w-[72px] sm:w-[117px]" />
                    </div>
                  </div>
                  <span className="text-[9px] font-mono text-pink-500 uppercase leading-none tracking-wider font-semibold">
                    Đồng bộ hiệu ứng dải LED ARGB siêu tốc
                  </span>
                </div>
              </div>

              {/* Protocol summary footer bar with level description */}
              <div className="mt-6 p-4 rounded-xl bg-slate-900/50 border border-white/5 flex flex-col sm:flex-row items-center sm:justify-between text-xs gap-3 font-sans" id="schematic-legend">
                <p className="text-slate-400 text-center sm:text-left">
                  <strong className="text-white">Kiến thức chuyên môn:</strong> Chip chuyển mức logic (<span className="text-yellow-400">Level Shifter</span>) là tuyệt đối cần thiết vì ESP32 xuất tín hiệu 3.3V, trong khi IC dải LED WS2812B/SK6812 yêu cầu chuẩn 5.0V để không bị chớp giật hoặc lỗi điểm ảnh. Happy Smart Light trang bị nó mặc định.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
