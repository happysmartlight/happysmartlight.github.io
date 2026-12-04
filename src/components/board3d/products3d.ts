// Sản phẩm có mô hình 3D xoay được (tab "3D" ở trang chi tiết, mở thẳng bằng /san-pham/<id>/#3d).
// File riêng, không import gì: trang chủ dùng được mà không kéo theo trang chi tiết hay three.js.
export const PRODUCTS_WITH_3D: ReadonlySet<string> = new Set(["hsl2x-pro", "hsl4x", "poi"]);
