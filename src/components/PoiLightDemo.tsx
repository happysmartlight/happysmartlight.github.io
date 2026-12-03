import { useEffect, useRef, useState } from "react";
import { canRun3D, hasFinePointer, qualityTier } from "./scene3d/support";
import type { PoiEngine, PoiImage } from "./scene3d/poiEngine";

const IMAGES: { id: PoiImage; label: string }[] = [
  { id: "logo", label: "Logo HSL" },
  { id: "mandala", label: "Hoa văn" },
  { id: "spiral", label: "Xoắn ốc" },
];

/**
 * Demo POI trong thẻ "Ứng dụng": 2 gậy (1 gậy trên màn hẹp) quay, vệt sáng ghép thành hình.
 * Engine three.js chỉ tải khi khung sắp cuộn tới; máy không chạy 3D thì hiện ảnh chụp sẵn.
 */
export default function PoiLightDemo() {
  const boxRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PoiEngine | null>(null);
  const [mode, setMode] = useState<"static" | "3d">("static");
  const [ready, setReady] = useState(false);
  const [image, setImage] = useState<PoiImage>("logo");
  const [rpm, setRpm] = useState(150);
  const settings = useRef({ image, rpm });
  settings.current = { image, rpm };

  useEffect(() => {
    if (canRun3D()) setMode("3d");
  }, []);

  useEffect(() => {
    const box = boxRef.current;
    if (mode !== "3d" || !box) return;
    let cancelled = false;
    let engine: PoiEngine | null = null;
    const fail = () => {
      if (cancelled) return;
      engine?.dispose();
      engine = null;
      engineRef.current = null;
      setReady(false);
      setMode("static");
    };
    const start = () => {
      import("./scene3d/poiEngine")
        .then(({ createPoiEngine }) => {
          if (cancelled) return;
          engine = createPoiEngine({
            host: box,
            quality: qualityTier(),
            interactive: hasFinePointer(),
            onReady: () => !cancelled && setReady(true),
            onError: fail,
          });
          engine.setImage(settings.current.image);
          engine.setRpm(settings.current.rpm);
          engineRef.current = engine;
          if (import.meta.env.DEV) (window as unknown as { __hslPoi?: PoiEngine }).__hslPoi = engine;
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
      { rootMargin: "300px 0px" },
    );
    io.observe(box);
    return () => {
      cancelled = true;
      io.disconnect();
      engine?.dispose();
      engineRef.current = null;
    };
  }, [mode]);

  const pickImage = (id: PoiImage) => {
    setImage(id);
    engineRef.current?.setImage(id);
  };
  const changeRpm = (v: number) => {
    setRpm(v);
    engineRef.current?.setRpm(v);
  };

  return (
    <div className="w-full">
      <div ref={boxRef} className="relative aspect-square w-full overflow-hidden rounded-lg border border-white/5 bg-black sm:aspect-[16/9]">
        <picture>
          <source media="(max-width: 639px)" srcSet="/img/home/poi-light-square.webp" />
          <img
            src="/img/home/poi-light.webp"
            alt="Mô phỏng gậy POI quay, vệt sáng ghép thành logo HSL"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </picture>
      </div>

      {mode === "3d" && (
        <div
          className={`mt-3 flex flex-col gap-3 transition-opacity duration-500 sm:flex-row sm:items-center sm:justify-between ${
            ready ? "" : "pointer-events-none opacity-40"
          }`}
        >
          <div role="group" aria-label="Hình trên gậy POI" className="flex gap-1.5">
            {IMAGES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={image === id}
                onClick={() => pickImage(id)}
                className={`flex-1 cursor-pointer whitespace-nowrap rounded-lg border px-3 py-2 text-[11px] font-bold uppercase tracking-wide transition-colors sm:flex-none ${
                  image === id
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.25)]"
                    : "border-white/5 bg-slate-900/60 text-slate-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {/* Điện thoại: chữ + số ở trên, thanh kéo cả hàng bên dưới. Máy tính: một hàng. */}
          <label className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <span className="flex items-center justify-between gap-3">
              <span className="shrink-0 text-[10px] uppercase tracking-wider text-slate-500">Tốc độ quay</span>
              <output className="whitespace-nowrap text-emerald-300 sm:hidden">{rpm} vòng/phút</output>
            </span>
            <input
              type="range"
              min={30}
              max={200}
              step={5}
              value={rpm}
              onChange={(e) => changeRpm(Number(e.target.value))}
              className="h-1 w-full cursor-pointer accent-emerald-400 sm:w-40"
            />
            <output className="hidden min-w-[96px] whitespace-nowrap text-right text-emerald-300 sm:block">{rpm} vòng/phút</output>
          </label>
        </div>
      )}
      <p className="mt-3 font-sans text-[11px] leading-relaxed text-slate-500">
        Mô phỏng: mạch đổi màu từng LED theo góc quay của gậy. Quay đủ nhanh, mắt người ghép các vệt sáng thành một hình
        tròn trọn vẹn{mode === "3d" ? "; kéo tốc độ xuống thấp để thấy hình bị đứt đoạn" : ""}.
      </p>
    </div>
  );
}
