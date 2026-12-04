// Mốc cuộn của phần Hệ sinh thái, dùng chung cho Ecosystem.tsx (thẻ từng phần mềm, thanh số) và ecoEngine.ts.
// File này KHÔNG import three.js (Ecosystem.tsx nằm trong gói chính).

/** Phần mềm theo thứ tự mốc 1..4 (mốc 5 = bộ chuyển mức Level Shifter trên bo, giữ phần mềm cuối). */
export const ECO_SOFTWARE = ["xlights", "ledfx", "wled", "artnet"] as const;
export type EcoSoftware = (typeof ECO_SOFTWARE)[number];

/** Vị trí cuộn (0..1 trong phần Hệ sinh thái) ở giữa mốc 1..5. */
export const ECO_STOPS = [0.18, 0.35, 0.52, 0.69, 0.88] as const;
/** Nửa khoảng đứng yên ở mỗi mốc. */
export const ECO_HOLD = 0.05;
/** Hết khoảng này (vị trí cuộn) thì tiêu đề mở đầu đã mờ hẳn. */
export const ECO_INTRO = 0.05;
