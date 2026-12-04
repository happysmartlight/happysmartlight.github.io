import { useEffect, useRef, type RefObject } from "react";

/**
 * Dựng engine 3D khi `target` còn cách màn hình khoảng `margin`, huỷ khi nó ra xa hơn khoảng đó quá `keepMs`.
 * Trang chủ có nhiều cảnh 3D: huỷ cảnh đã cuộn qua để giải phóng WebGL context (trình duyệt điện thoại chỉ giữ được
 * vài context cùng lúc, quá thì tự huỷ context cũ nhất). `create` nạp engine bằng import() động rồi dựng nó; lỗi nạp
 * → `onFail` (component quay về bản tĩnh). File này KHÔNG import three.js.
 */
export function useLazyEngine<E extends { dispose(): void }>(
  active: boolean,
  target: RefObject<Element | null>,
  create: () => Promise<E | null>,
  onFail: () => void,
  { margin = "100% 0px", keepMs = 1500 }: { margin?: string; keepMs?: number } = {},
) {
  // create / onFail đổi theo mỗi lần render: giữ bản mới nhất, effect chỉ chạy lại khi bật / tắt.
  const fns = useRef({ create, onFail });
  fns.current = { create, onFail };

  useEffect(() => {
    const el = target.current;
    if (!active || !el) return;
    let engine: E | null = null;
    let loading = false;
    let near = false;
    let cancelled = false;
    let timer = 0;
    const drop = () => {
      engine?.dispose();
      engine = null;
    };
    const start = () => {
      if (engine || loading) return;
      loading = true;
      fns.current
        .create()
        .then((e) => {
          loading = false;
          if (cancelled || !near) e?.dispose();
          else engine = e;
        })
        .catch(() => {
          loading = false;
          if (!cancelled) fns.current.onFail();
        });
    };
    const io = new IntersectionObserver(
      (entries) => {
        near = entries[entries.length - 1].isIntersecting;
        window.clearTimeout(timer);
        if (near) start();
        else timer = window.setTimeout(drop, keepMs);
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      io.disconnect();
      drop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
}
