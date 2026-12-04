import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { usePrefersReducedMotion } from "../hooks/perf";
import { canRun3D, hasFinePointer, qualityTier } from "./scene3d/support";
import type { ShowroomEngine } from "./scene3d/showroomEngine";

/**
 * Thứ tự = thứ tự bệ trên bàn xoay (SHOWROOM_ITEMS trong scene3d/showroomEngine.ts). Không import từ engine:
 * engine kéo theo three.js, chỉ được nạp bằng import() động.
 */
const ITEMS = [
  { id: "hsl2x-pro", label: "HSL 2X PRO", spec: "ESP32-S3 · 2 cổng ARGB · 37,5 × 20 mm", text: "text-neon-yellow-bright", bar: "bg-neon-yellow", ring: "border-neon-yellow/60" },
  { id: "hsl4x", label: "HSL 4X", spec: "4 cổng ARGB · tối đa 8.192 LED", text: "text-purple-300", bar: "bg-purple-500", ring: "border-purple-500/60" },
  { id: "matrix", label: "Matrix Driver", spec: "Panel LED · xLights DDP · thẻ nhớ SD", text: "text-neon-blue-bright", bar: "bg-neon-blue", ring: "border-neon-blue/60" },
  { id: "poi", label: "POI Wand", spec: "Super LED APA102 · 2 × 160 LED · 430 mm", text: "text-neon-pink-bright", bar: "bg-neon-pink", ring: "border-neon-pink/60" },
] as const;
const N = ITEMS.length;
/** Tự chuyển sản phẩm (ms) cho tới khi người xem bấm / vuốt / dùng phím. */
const AUTO_MS = 6500;

const poster = (i: number) => `/img/home/showroom-3d-${i + 1}.webp`;
const posterMobile = (i: number) => `/img/home/showroom-3d-${i + 1}-m.webp`;

interface ProductShowroomProps {
  onViewProductDetails: (productId: string) => void;
}

/**
 * Phòng trưng bày 3D đầu phần Sản phẩm: bàn xoay 4 bệ (scene3d/showroomEngine.ts). Chọn tab / mũi tên / vuốt ngang
 * thì bàn xoay đưa sản phẩm đó ra trước. Máy không chạy được 3D (hoặc engine lỗi): ảnh chụp sẵn của từng bệ.
 */
export default function ProductShowroom({ onViewProductDetails }: ProductShowroomProps) {
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const [mode, setMode] = useState<"static" | "3d">("static");
  const [ready, setReady] = useState(false);
  const [touched, setTouched] = useState(false);
  const [inView, setInView] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ShowroomEngine | null>(null);
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (canRun3D()) setMode("3d");
  }, []);

  const select = (i: number, byUser = true) => {
    const next = ((i % N) + N) % N;
    if (byUser) setTouched(true);
    indexRef.current = next;
    setIndex(next);
    engineRef.current?.setIndex(next);
  };

  // Engine chỉ tải khi phòng trưng bày sắp cuộn tới.
  useEffect(() => {
    const host = hostRef.current;
    if (mode !== "3d" || !host) return;
    let cancelled = false;
    let engine: ShowroomEngine | null = null;
    const fail = () => {
      if (cancelled) return;
      engine?.dispose();
      engine = null;
      engineRef.current = null;
      setReady(false);
      setMode("static");
    };
    const start = () => {
      import("./scene3d/showroomEngine")
        .then(({ createShowroomEngine }) => {
          if (cancelled) return;
          engine = createShowroomEngine({
            host,
            quality: qualityTier(),
            interactive: hasFinePointer(),
            index: indexRef.current,
            // Canvas hiện dần trong 0,8 s: giữ ảnh chờ phía dưới tới lúc đó, không thì loé đen.
            onReady: () => window.setTimeout(() => !cancelled && setReady(true), 900),
            onError: fail,
          });
          engineRef.current = engine;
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

  // Tự chuyển chỉ khi đang nhìn thấy, chưa tương tác, không bật "giảm chuyển động".
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => setInView(entries[entries.length - 1].isIntersecting), { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (touched || reduced || !inView) return;
    const id = window.setInterval(() => select(indexRef.current + 1, false), AUTO_MS);
    return () => window.clearInterval(id);
  }, [touched, reduced, inView]);

  // Vuốt ngang trên màn cảm ứng (vuốt dọc vẫn cuộn trang: touch-action pan-y).
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") return;
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) select(indexRef.current + (dx < 0 ? 1 : -1));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") select(indexRef.current + 1);
    else if (e.key === "ArrowLeft") select(indexRef.current - 1);
    else return;
    e.preventDefault();
  };

  const item = ITEMS[index];
  const arrow =
    "absolute top-1/2 z-10 -translate-y-1/2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-slate-950/70 text-slate-200 backdrop-blur-sm transition-colors hover:border-white/40 hover:text-white sm:h-10 sm:w-10";

  return (
    <div className="mb-12" id="products-showroom">
      <div
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipe.current = null)}
        className="relative aspect-[4/3] touch-pan-y overflow-hidden rounded-3xl border border-white/10 bg-black sm:aspect-[2/1] lg:aspect-[21/9]"
      >
        {!ready && (
          <picture>
            <source media="(max-width: 639px)" srcSet={posterMobile(index)} />
            <img
              src={poster(index)}
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </picture>
        )}
        <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/70 to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 to-transparent" />

        <div className="pointer-events-none absolute inset-x-4 top-3.5 flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-widest sm:inset-x-6 sm:top-5">
          <p className="text-slate-400" aria-live="polite">
            <span className={`font-bold ${item.text}`}>{String(index + 1).padStart(2, "0")}</span>
            <span className="text-slate-600"> / 0{N} · </span>
            <span className="text-slate-200">{item.label}</span>
          </p>
          <p className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-black/60 px-2 py-0.5 text-slate-300 sm:flex">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-neon-blue shadow-[0_0_6px_#00e5ff]" />
            Phòng trưng bày 3D
          </p>
        </div>

        <button type="button" aria-label="Sản phẩm trước" onClick={() => select(index - 1)} className={`${arrow} left-3 sm:left-5`}>
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button type="button" aria-label="Sản phẩm tiếp theo" onClick={() => select(index + 1)} className={`${arrow} right-3 sm:right-5`}>
          <ChevronRight className="h-5 w-5" />
        </button>

        <div className="absolute inset-x-4 bottom-3 flex flex-col gap-2.5 sm:inset-x-6 sm:bottom-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="truncate font-mono text-[10px] uppercase tracking-widest text-slate-300 sm:text-[11px]">{item.spec}</p>
          </div>
          <button
            type="button"
            onClick={() => onViewProductDetails(item.id)}
            className={`hidden shrink-0 cursor-pointer items-center gap-1.5 rounded-full border bg-slate-950/80 px-3.5 py-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/10 sm:flex ${item.ring}`}
          >
            <Eye className="h-3.5 w-3.5" />
            Xem chi tiết
          </button>
        </div>
      </div>

      {/* Tab chọn sản phẩm (cũng dùng phím mũi tên trái / phải). */}
      <div role="group" aria-label="Chọn sản phẩm trong phòng trưng bày" onKeyDown={onKey} className="mt-3 grid grid-cols-4 gap-1.5 sm:gap-2">
        {ITEMS.map((it, i) => (
          <button
            key={it.id}
            type="button"
            aria-pressed={i === index}
            onClick={() => select(i)}
            className={`group/tab cursor-pointer rounded-xl border px-1.5 py-2 text-center font-mono text-[9px] uppercase tracking-wider transition-colors sm:px-3 sm:text-[11px] ${
              i === index ? `${it.ring} bg-white/5 text-white` : "border-white/5 bg-slate-950/40 text-slate-500 hover:border-white/15 hover:text-slate-300"
            }`}
          >
            <span className="block truncate">{it.label}</span>
            <span className="mt-1.5 block h-0.5 overflow-hidden rounded-full bg-white/10">
              <span
                className={`block h-full w-full origin-left rounded-full ${it.bar} ${i === index ? "scale-x-100" : "scale-x-0"} ${
                  i === index && !touched && !reduced && inView ? "motion-safe:animate-[showroom-progress_6.5s_linear]" : ""
                }`}
              />
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onViewProductDetails(item.id)}
        className={`mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border bg-slate-950/60 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-white sm:hidden ${item.ring}`}
      >
        <Eye className="h-3.5 w-3.5" />
        Xem chi tiết {item.label}
      </button>
    </div>
  );
}
