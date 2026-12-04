// Mốc cuộn của phần Tính năng, dùng chung cho Features.tsx (nút nhảy tới từng trạm) và featuresEngine.ts.
// File này KHÔNG import three.js (Features.tsx nằm trong gói chính).

/** Vị trí cuộn (0..1 trong phần Tính năng) mà máy quay dừng ở giữa trạm 1..6. */
export const FEATURE_STOPS = [0.135, 0.283, 0.431, 0.579, 0.727, 0.875] as const;
/** Nửa khoảng máy quay đứng ở mỗi trạm (chú thích hiện đầy đủ trong khoảng này). */
export const FEATURE_HOLD = 0.035;
