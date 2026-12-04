// Mốc cuộn của phần Giới thiệu, dùng chung cho About.tsx (thẻ 4 trụ cột, thanh số) và aboutEngine.ts.
// File này KHÔNG import three.js (About.tsx nằm trong gói chính).

/** Vị trí cuộn (0..1 trong khung dính phần Giới thiệu) ở giữa hình 1..4 (chip, quỹ đạo, ma trận, khiên). */
export const ABOUT_STOPS = [0.2, 0.43, 0.66, 0.89] as const;
/** Nửa khoảng đứng yên ở mỗi hình (thẻ hiện đầy đủ). */
export const ABOUT_HOLD = 0.065;
/** Hết khoảng này (vị trí cuộn) thì tiêu đề mở đầu đã mờ hẳn. */
export const ABOUT_INTRO = 0.06;
