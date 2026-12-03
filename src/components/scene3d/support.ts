// Kiểm tra máy có nên chạy cảnh 3D không. File này KHÔNG import three.js: các component gọi nó trước khi
// quyết định có tải engine (chunk riêng) hay chỉ hiện ảnh tĩnh.

export type Quality = "high" | "low";

/** Tham số ?q=low / ?q=high / ?q=off trên địa chỉ để thử từng nhánh trên máy tính. */
function forced(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("q");
}

let webglOk: boolean | null = null;
function hasWebGL(): boolean {
  if (webglOk !== null) return webglOk;
  try {
    const c = document.createElement("canvas");
    webglOk = !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    webglOk = false;
  }
  return webglOk;
}

/**
 * Có chạy 3D không: cần WebGL, không bật "giảm chuyển động", không bật tiết kiệm dữ liệu,
 * không phải máy quá yếu (≤ 2 nhân hoặc ≤ 2 GB RAM). Sai một điều kiện là dùng ảnh tĩnh.
 */
export function canRun3D(): boolean {
  if (typeof window === "undefined") return false;
  const q = forced();
  if (q === "off") return false;
  if (q === "low" || q === "high") return hasWebGL();
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (nav.connection?.saveData) return false;
  if ((nav.hardwareConcurrency || 4) <= 2) return false;
  if (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) return false;
  return hasWebGL();
}

/**
 * "high" = máy tính có chuột, màn rộng: bật bloom. "low" = điện thoại / máy tính bảng / màn hẹp:
 * không bloom, ít LED hơn, độ phân giải thấp hơn. Engine còn tự hạ xuống "low" nếu đo thấy chậm.
 */
export function qualityTier(): Quality {
  const q = forced();
  if (q === "low" || q === "high") return q;
  if (typeof window === "undefined") return "low";
  const fine = window.matchMedia?.("(pointer: fine)").matches ?? false;
  return fine && window.innerWidth >= 900 && (navigator.hardwareConcurrency || 4) >= 4 ? "high" : "low";
}

/** Máy có chuột (rê chuột được) — chỉ khi đó mới nghiêng theo chuột / kéo xoay. */
export function hasFinePointer(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;
}
