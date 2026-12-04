import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Rotate3d } from "lucide-react";
import { hasFinePointer } from "./scene3d/support";

interface ProductMediaProps {
  src: string;
  alt: string;
  /** object-position của ảnh khi bị cắt về khung 16:9. */
  focus?: string;
  /** Có: hiện nút "Xoay 3D" (mở tab 3D của trang chi tiết). */
  onView3D?: () => void;
  /** Khoảng cách bên ngoài khung (mặc định cách nội dung bên dưới 1.5rem). */
  className?: string;
}

/**
 * Ảnh sản phẩm trong thẻ. Máy có chuột: rê chuột thì khung nghiêng tối đa vài độ, ảnh trượt ngược nhẹ và có vệt
 * sáng chạy theo con trỏ. Điện thoại / máy tính bảng / "giảm chuyển động": ảnh đứng yên. Không tải three.js.
 * Hiệu ứng ghi thẳng vào style của phần tử (không render lại React mỗi lần rê chuột).
 */
export default function ProductMedia({ src, alt, focus = "50% 50%", onView3D, className = "mb-6" }: ProductMediaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState(false);

  useEffect(() => {
    setTilt(hasFinePointer() && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  }, []);

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!tilt || !el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(1000px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg)`;
    el.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${((y + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--px", `${(-x * 12).toFixed(1)}px`);
    el.style.setProperty("--py", `${(-y * 8).toFixed(1)}px`);
    el.style.setProperty("--glare", "1");
  };
  const leave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = "";
    el.style.setProperty("--px", "0px");
    el.style.setProperty("--py", "0px");
    el.style.setProperty("--glare", "0");
  };

  return (
    <div
      ref={ref}
      onPointerMove={move}
      onPointerLeave={leave}
      className={`relative ${className} aspect-[16/9] overflow-hidden rounded-2xl border border-white/10 bg-black shadow-xl transition-transform duration-300 ease-out [transform-style:preserve-3d]`}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out"
        style={{ objectPosition: focus, transform: "translate3d(var(--px, 0px), var(--py, 0px), 0) scale(1.06)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: "var(--glare, 0)",
          background: "radial-gradient(circle at var(--gx, 50%) var(--gy, 50%), rgba(255,255,255,0.16), transparent 55%)",
        }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />
      {onView3D && (
        <button
          type="button"
          onClick={onView3D}
          className="absolute bottom-3 right-3 flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/80 px-3 py-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-white shadow-lg transition-colors hover:border-neon-blue/60 hover:text-neon-blue-bright"
        >
          <Rotate3d className="h-3.5 w-3.5" />
          Xoay 3D
        </button>
      )}
    </div>
  );
}
