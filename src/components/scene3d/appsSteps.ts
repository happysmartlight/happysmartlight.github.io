// Thứ tự cảnh và mốc cuộn của phần Ứng dụng thực tế, dùng chung cho InteractiveAppShowcase.tsx (thẻ từng ứng dụng,
// thanh số, menu "Giải pháp" nhảy tới đúng ứng dụng) và appsEngine.ts. File này KHÔNG import three.js.

/** Thứ tự ứng dụng = thứ tự hình trong appsEngine.ts = thứ tự menu "Giải pháp" trong Header.tsx. */
export const APPS_ORDER = ["poi", "dance", "stage", "gaming", "matrix", "car"] as const;
export type AppId = (typeof APPS_ORDER)[number];

/** Vị trí cuộn (0..1 trong khung dính) ở giữa ứng dụng 1..6. */
export const APPS_STOPS = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9] as const;
/** Nửa khoảng đứng yên ở mỗi ứng dụng (thẻ hiện đầy đủ). */
export const APPS_HOLD = 0.045;
/** Hết khoảng này (vị trí cuộn) thì tiêu đề mở đầu đã mờ hẳn. */
export const APPS_INTRO = 0.05;
