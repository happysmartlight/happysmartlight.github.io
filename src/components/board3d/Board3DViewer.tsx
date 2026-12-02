import { useEffect, useRef, useState } from "react";
import { Layers, Loader2, Maximize2, Minimize2, RotateCcw, Tag } from "lucide-react";
import { BOARDS } from "./boards";
import { createBoardEngine, type BoardEngine } from "./engine";

interface Board3DViewerProps {
  /** Khoá trong BOARDS (vd "hsl2x-pro"). */
  board: string;
  name: string;
  /** Ảnh hiện thay thế khi trình duyệt không chạy được 3D. */
  fallbackImage?: string;
  /** Lời nhắn kèm ảnh thay thế. */
  fallbackNote?: string;
  /** Lớp màu của nút đang bật, lấy theo màu sản phẩm. */
  activeChipClass: string;
}

const CHIP = "px-2.5 py-1.5 rounded-md text-[10px] font-mono flex items-center gap-1.5 transition-all duration-150 cursor-pointer";
const CHIP_IDLE = "bg-slate-900/60 text-slate-300 border border-white/5 hover:text-white hover:border-white/20";
const ICON_BUTTON = "w-8 h-8 flex items-center justify-center rounded-lg bg-slate-950/80 border border-white/10 text-slate-200 hover:text-white hover:border-white/30 transition-colors cursor-pointer";

/** Trình xem 3D tương tác cho bo mạch: kéo để xoay, phóng to, lật mặt, tách linh kiện, điểm chú thích. */
export default function Board3DViewer({
  board,
  name,
  fallbackImage,
  fallbackNote = "Thiết bị này chưa hiển thị được mô hình 3D. Bạn xem ảnh ở tab Ảnh Sản Phẩm nhé.",
  activeChipClass,
}: Board3DViewerProps) {
  const config = BOARDS[board];
  const wrapRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<BoardEngine | null>(null);
  const dotRefs = useRef(new Map<string, HTMLButtonElement>());
  const fullscreenRef = useRef(false);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [progress, setProgress] = useState<number | null>(null);
  const [exploded, setExploded] = useState(false);
  const [showSpots, setShowSpots] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [interacted, setInteracted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [variant, setVariant] = useState(config?.variants?.[0]?.id);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !config) return;
    setStatus("loading");
    setProgress(null);
    setExploded(false);
    setSelected(null);
    setInteracted(false);
    setVariant(config.variants?.[0]?.id);
    let engine: BoardEngine;
    try {
      engine = createBoardEngine({
        host,
        config,
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onProgress: setProgress,
        onReady: () => setStatus("ready"),
        onError: () => setStatus("error"),
        onInteract: () => setInteracted(true),
        onHotspot: (id, x, y, visible, width) => {
          const el = dotRefs.current.get(id);
          if (!el) return;
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          el.style.opacity = visible ? "1" : "0";
          el.style.pointerEvents = visible ? "auto" : "none";
          el.tabIndex = visible ? 0 : -1;
          el.dataset.align = x < 80 ? "left" : x > width - 80 ? "right" : "center";
        },
      });
    } catch {
      // Máy / trình duyệt không tạo được WebGL.
      setStatus("error");
      return;
    }
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, [config]);

  useEffect(() => {
    setCanFullscreen(Boolean(document.fullscreenEnabled && wrapRef.current?.requestFullscreen));
    const onChange = () => {
      const on = document.fullscreenElement === wrapRef.current;
      fullscreenRef.current = on;
      setIsFullscreen(on);
      if (on) engineRef.current?.setZoomEnabled(true);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  if (!config) return null;

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wrapRef.current?.requestFullscreen().catch(() => undefined);
  };
  const goTo = (view: string) => {
    setInteracted(true);
    engineRef.current?.setView(view);
  };
  const pickVariant = (id: string) => {
    setVariant(id);
    setInteracted(true);
    engineRef.current?.setVariant(id);
  };
  const toggleExplode = () => {
    const next = !exploded;
    setExploded(next);
    setInteracted(true);
    engineRef.current?.setExplode(next);
  };
  const reset = () => {
    setExploded(false);
    setSelected(null);
    engineRef.current?.setExplode(false);
    engineRef.current?.setView("hero");
  };

  const ready = status === "ready";
  const current = config.hotspots.find((h) => h.id === selected);

  return (
    <div ref={wrapRef} className={isFullscreen ? "w-full h-full bg-[#020204] p-3 sm:p-5 flex flex-col" : "w-full flex flex-col flex-1"}>
      <div
        className={`relative w-full overflow-hidden rounded-2xl border border-white/5 mt-2 select-none ${isFullscreen ? "flex-1 min-h-0" : (config.frameClass ?? "aspect-[4/3]")}`}
        style={{ background: "radial-gradient(ellipse at 50% 42%, #18204a 0%, #0a0d22 52%, #020204 100%)" }}
        // Con lăn chỉ phóng to sau khi người xem đã chạm vào khung; rời chuột ra thì trang lại cuộn bình thường.
        onPointerDownCapture={() => engineRef.current?.setZoomEnabled(true)}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse" && e.buttons === 0 && !fullscreenRef.current) engineRef.current?.setZoomEnabled(false);
        }}
      >
        <div ref={hostRef} className="absolute inset-0" role="img" aria-label={`Mô hình 3D của ${name}. Kéo để xoay, cuộn hoặc chụm hai ngón để phóng to.`} />

        {status !== "error" && (
          <div className={`absolute inset-0 pointer-events-none ${ready && showSpots ? "" : "invisible"}`}>
            {config.hotspots.map((spot) => {
              const active = selected === spot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  ref={(el) => {
                    if (el) dotRefs.current.set(spot.id, el);
                    else dotRefs.current.delete(spot.id);
                  }}
                  onClick={() => {
                    setInteracted(true);
                    setSelected(active ? null : spot.id);
                  }}
                  aria-label={`${spot.label}: ${spot.desc}`}
                  aria-pressed={active}
                  style={{ opacity: 0, pointerEvents: "none" }}
                  className={`group/spot absolute left-0 top-0 -ml-3.5 -mt-3.5 w-7 h-7 flex items-center justify-center rounded-full cursor-pointer transition-opacity duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${active ? "z-20" : "z-10"}`}
                >
                  <span
                    className={`block rounded-full border-2 border-white transition-all duration-200 shadow-[0_0_0_2px_rgba(2,2,4,0.55),0_0_10px_rgba(255,45,149,0.9)] ${
                      active ? "w-4 h-4 bg-neon-blue" : "w-2.5 h-2.5 bg-neon-pink group-hover/spot:w-3.5 group-hover/spot:h-3.5"
                    }`}
                  />
                  {active && (
                    <span className="absolute bottom-full mb-1 px-2 py-1 rounded-md bg-slate-950/95 border border-white/15 text-[10px] font-mono font-semibold text-white whitespace-nowrap shadow-lg left-1/2 -translate-x-1/2 group-data-[align=left]/spot:left-0 group-data-[align=left]/spot:translate-x-0 group-data-[align=right]/spot:left-auto group-data-[align=right]/spot:right-0 group-data-[align=right]/spot:translate-x-0">
                      {spot.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {status === "loading" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-[10px] font-mono text-slate-300" role="status">
            <Loader2 className="w-5 h-5 animate-spin text-neon-blue-bright" />
            <span>Đang tải mô hình 3D{progress !== null ? ` ${Math.round(progress * 100)}%` : "…"}</span>
          </div>
        )}

        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center bg-slate-950">
            {fallbackImage && <img src={fallbackImage} alt={name} loading="lazy" decoding="async" className="max-h-[60%] w-auto object-contain" />}
            <p className="text-[11px] text-slate-300 max-w-xs">{fallbackNote}</p>
          </div>
        )}

        {ready && (
          <div className="absolute top-2 right-2 z-30 flex gap-1.5">
            <button type="button" onClick={reset} aria-label="Về góc nhìn ban đầu" title="Về góc nhìn ban đầu" className={ICON_BUTTON}>
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            {canFullscreen && (
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? "Thoát toàn màn hình" : "Xem toàn màn hình"}
                title={isFullscreen ? "Thoát toàn màn hình" : "Xem toàn màn hình"}
                className={ICON_BUTTON}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        )}

        {ready && !interacted && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center pointer-events-none">
            <span className="px-3 py-1.5 rounded-full bg-slate-950/80 border border-white/10 text-[10px] font-mono text-slate-200 whitespace-nowrap">
              Kéo để xoay · cuộn hoặc chụm 2 ngón để phóng to
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-1.5 mt-3 w-full">
        <button type="button" disabled={!ready} onClick={() => goTo("front")} className={`${CHIP} ${CHIP_IDLE} disabled:opacity-40`}>
          Mặt trước
        </button>
        <button type="button" disabled={!ready} onClick={() => goTo("back")} className={`${CHIP} ${CHIP_IDLE} disabled:opacity-40`}>
          Mặt sau
        </button>
        {config.views?.map((v) => (
          <button key={v.id} type="button" disabled={!ready} onClick={() => goTo(v.id)} className={`${CHIP} ${CHIP_IDLE} disabled:opacity-40`}>
            {v.label}
          </button>
        ))}
        {config.explode !== false && (
          <button type="button" disabled={!ready} onClick={toggleExplode} aria-pressed={exploded} className={`${CHIP} ${exploded ? activeChipClass : CHIP_IDLE} disabled:opacity-40`}>
            <Layers className="w-3 h-3" />
            Tách linh kiện
          </button>
        )}
        <button type="button" disabled={!ready} onClick={() => setShowSpots((v) => !v)} aria-pressed={showSpots} className={`${CHIP} ${showSpots ? activeChipClass : CHIP_IDLE} disabled:opacity-40`}>
          <Tag className="w-3 h-3" />
          Chú thích
        </button>
      </div>

      {config.variants && config.variants.length > 1 && (
        <div className="flex flex-wrap justify-center items-center gap-1.5 mt-2 w-full" role="group" aria-label="Màu bo mạch">
          <span className="text-[10px] font-mono text-slate-500 mr-1">Màu bo:</span>
          {config.variants.map((v) => {
            const active = variant === v.id;
            return (
              <button
                key={v.id}
                type="button"
                disabled={!ready}
                onClick={() => pickVariant(v.id)}
                aria-pressed={active}
                className={`${CHIP} ${active ? activeChipClass : CHIP_IDLE} disabled:opacity-40`}
              >
                <span className="w-3 h-3 rounded-full border border-white/40" style={{ background: v.mask }} />
                {v.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="w-full mt-2.5 min-h-[46px] px-3 py-2 rounded-xl bg-slate-900/60 border border-white/5 text-left" aria-live="polite">
        {current ? (
          <>
            <div className="text-[11px] font-mono font-semibold text-white">{current.label}</div>
            <div className="text-[11px] leading-snug text-slate-300 mt-0.5">{current.desc}</div>
          </>
        ) : (
          <div className="text-[11px] leading-snug text-slate-400 py-1.5">
            {showSpots ? "Chạm vào một điểm sáng trên mạch để xem đó là gì." : "Bật Chú thích để hiện tên các cổng, nút và điểm hàn."}
          </div>
        )}
      </div>
    </div>
  );
}
