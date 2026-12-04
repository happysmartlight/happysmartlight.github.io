import { useEffect, useRef, useState, type ReactNode } from "react";
import { canRun3D, qualityTier } from "./scene3d/support";
import { useLazyEngine } from "./scene3d/useLazyEngine";
import type { BackdropEngine } from "./scene3d/backdropEngine";

/**
 * Nền 3D chung cho các phần nhiều chữ / nút / biểu mẫu ở nửa dưới trang chủ (Tải phần mềm, Phân phối, Vì sao chọn,
 * Báo giá, Đối tác). Các phần này KHÔNG khoá cuộn như khung dính 3D phía trên (người xem cần đọc, bấm tải, điền form),
 * nên 3D chỉ làm nền: một lớp dính h-svh phía sau (-mb-[100svh] để không chiếm chỗ), sàn LED nhìn về chân trời,
 * máy quay tiến dần theo vị trí cuộn trong vùng này (scene3d/backdropEngine.ts).
 *
 * Chỉ bật từ md trở lên và khi máy chạy được 3D: trên điện thoại, kính mờ (backdrop-blur) của thẻ phủ lên canvas đang
 * vẽ là quá nặng. HTML tĩnh (SSR) và bản tĩnh không có lớp nền này, các phần hiển thị như cũ.
 */
export default function Backdrop3D({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setOn(mq.matches && canRun3D());
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const fail = () => setOn(false);
  useLazyEngine<BackdropEngine>(
    on,
    wrapRef,
    async () => {
      const host = hostRef.current;
      const section = wrapRef.current;
      if (!host || !section) return null;
      const { createBackdropEngine } = await import("./scene3d/backdropEngine");
      return createBackdropEngine({ host, section, quality: qualityTier(), onReady: () => {}, onError: fail });
    },
    fail,
    { margin: "25% 0px" },
  );

  return (
    <div ref={wrapRef} className="relative" data-backdrop={on ? "3d" : undefined}>
      {on && (
        <div aria-hidden="true" className="pointer-events-none sticky top-0 -mb-[100svh] h-svh overflow-hidden bg-cyber-dark">
          <div ref={hostRef} className="absolute inset-0 opacity-80" />
          {/* Nối mép với phần phía trên / dưới, và làm tối giữa màn hình cho chữ dễ đọc. */}
          <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-cyber-dark to-transparent" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_42%,rgba(2,2,4,0.72),rgba(2,2,4,0.25)_70%,transparent)]" />
        </div>
      )}
      <div className="relative isolate">{children}</div>
    </div>
  );
}
