// Thứ tự bệ và mốc cuộn của phần Sản phẩm, dùng chung cho Products.tsx (thẻ tóm tắt, nút nhảy tới từng sản phẩm)
// và showroomEngine.ts. File này KHÔNG import three.js (Products.tsx nằm trong gói chính).

/** Thứ tự bệ trên bàn xoay = thứ tự sản phẩm trong Products.tsx. */
export const SHOWROOM_ITEMS = ["hsl2x-pro", "hsl4x", "matrix", "poi"] as const;
export type ShowroomItem = (typeof SHOWROOM_ITEMS)[number];

/** Vị trí cuộn (0..1 trong phần Sản phẩm) mà bàn xoay dừng ở giữa sản phẩm 1..4. */
export const SHOWROOM_STOPS = [0.2, 0.43, 0.66, 0.89] as const;
/** Nửa khoảng bàn xoay đứng yên ở mỗi sản phẩm (thẻ tóm tắt hiện đầy đủ, bấm nút được). */
export const SHOWROOM_HOLD = 0.065;
/** Hết khoảng này (vị trí cuộn) thì tiêu đề mở đầu đã mờ hẳn. */
export const SHOWROOM_INTRO = 0.06;
