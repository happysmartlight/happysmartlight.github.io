import data from "./generated/collections.json";
import type { CollectionKey } from "./collections-meta";

export type { CollectionKey } from "./collections-meta";
export { COLLECTION_META, COLLECTION_KEYS } from "./collections-meta";

export interface CollectionItem {
  slug: string;
  collection: string;
  url: string;
  title: string;
  metaTitle: string;
  image: string;
  bigimg: string;
  tags: string[];
  excerpt: string;
  html: string;
  /** ISO date (yyyy-mm-dd) the article/news was published — used to sort & filter. */
  date?: string;
}

const PORTED_PARTNERS: CollectionItem[] = [
  {
    slug: "partner-xLights",
    collection: "doi-tac",
    url: "/doi-tac/partner-xLights/",
    title: "Happy Smart Light hợp tác phát triển cùng xLights Việt Nam",
    metaTitle: "xLights Partner",
    image: "/img/partner/partner-xlights-banner.jpg",
    bigimg: "/img/partner/partner-xlights-banner.jpg",
    tags: ["partner", "xLights", "training"],
    excerpt: "Happy Smart Light tự hào hợp tác cùng xLights Việt Nam mang đến giải pháp trình diễn ánh sáng chuyên nghiệp.",
    html: ""
  },
  {
    slug: "partner-Moonlight-dance",
    collection: "doi-tac",
    url: "/doi-tac/partner-Moonlight-dance/",
    title: "Đối tác chiến lược ánh sáng biểu diễn Moonlight Dance Studio",
    metaTitle: "Moonlight Dance Partner",
    image: "/img/partner/partner-MOONLIGHT-DANCE-STUDIO/partner-MOONLIGHT-DANCE-STUDIO.jpg",
    bigimg: "/img/partner/partner-MOONLIGHT-DANCE-STUDIO/partner-MOONLIGHT-DANCE-STUDIO-banner.jpg",
    tags: ["partner", "led-dance", "performance"],
    excerpt: "Sự kết hợp nghệ thuật nhảy múa đương đại và công nghệ ánh sáng thông minh giữa HSL và MoonLight Dance.",
    html: ""
  },
  {
    slug: "partner-LedFx",
    collection: "doi-tac",
    url: "/doi-tac/partner-LedFx/",
    title: "Đồng bộ hiệu ứng âm thanh thời gian thực cùng đối tác LedFx",
    metaTitle: "LedFx Partner",
    image: "/img/partner/partner-LedFX.png",
    bigimg: "/img/partner/partner-LedFX-banner.png",
    tags: ["partner", "LedFx", "audio-sync"],
    excerpt: "LedFx phản hồi âm thanh thời gian thực (Reactive Audio) kết hợp hệ sinh thái phần cứng ARGB HSL cực nhạy.",
    html: ""
  },
  {
    slug: "partner-anonymous",
    collection: "doi-tac",
    url: "/doi-tac/partner-anonymous/",
    title: "Đối tác giấu tên — Dự án giải trí & Bar Club ngầm cao cấp",
    metaTitle: "Secret Club Partner",
    image: "/img/partner/partner-anonymous/avatar-anonymous.jpg",
    bigimg: "/img/partner/partner-anonymous/photo-anonymous.jpg",
    tags: ["partner", "club", "secret-project"],
    excerpt: "Thi công thiết kế hệ thống ánh sáng ma trận LED độc quyền cho các Bar Club ngầm cao cấp yêu cầu bảo mật thông tin.",
    html: ""
  },
  {
    slug: "partner-ESP32",
    collection: "doi-tac",
    url: "/doi-tac/partner-ESP32/",
    title: "Hợp tác kỹ thuật sâu rộng cùng Espressif Systems (ESP32 MCU)",
    metaTitle: "Espressif Partner",
    image: "/img/partner/partner-espressif.webp",
    bigimg: "/img/partner/partner-espressif-banner.jpg",
    tags: ["partner", "ESP32", "microcontroller"],
    excerpt: "Happy Smart Light tự hào sử dụng dòng vi xử lý ESP32 của Espressif mang lại hiệu năng điều khiển LED ổn định và mạnh mẽ.",
    html: ""
  },
  {
    slug: "partner-NCTA",
    collection: "doi-tac",
    url: "/doi-tac/partner-NCTA/",
    title: "NCTA — Người Chế Tạo: Đối tác sản xuất đạo cụ biểu diễn LED",
    metaTitle: "NCTA Partner",
    image: "/img/partner/partner-ncta.jpg",
    bigimg: "/img/partner/partner-ncta-anh-1.jpg",
    tags: ["partner", "led-dance", "manufacturing"],
    excerpt: "NCTA — Người Chế Tạo chuyên sản xuất đạo cụ biểu diễn LED nghệ thuật: led dance, trống LED, cờ LED — kết hợp công nghệ ARGB của HSL.",
    html: ""
  }
];

const PORTED_POSTS: CollectionItem[] = [
  {
    slug: "luu-y-khi-su-dung-xlights-voi-argb-hsl",
    collection: "post-news",
    url: "/post-news/luu-y-khi-su-dung-xlights-voi-argb-hsl/",
    title: "Lưu Ý Khi Sử Dụng xLights Với ARGB HSL — Điều Kiện Để Nhận Tín Hiệu Điều Khiển",
    metaTitle: "Lưu Ý Khi Dùng xLights Với ARGB HSL",
    image: "/img/partner/partner-xlights-banner.jpg",
    bigimg: "/img/partner/partner-xlights-banner.jpg",
    tags: ["xLights", "argb-hsl", "huong-dan", "port-mapping", "discover", "ddp-artnet", "espixelstick", "falcon"],
    excerpt: "Năm điều kiện bắt buộc để ARGB HSL nhận tín hiệu từ xLights: tắt Mode 2D và 2D Mapping, thiết bị cùng lớp mạng, Port Mapping 1024/1200 pixel mỗi port, Discover đúng thứ tự (sóng lên trước khi cấp nguồn), và chọn đúng Controller — ESPixelStick-4X + DDP cho 4.096 LED hoặc Falcon F16V2X + ArtNet cho 16.000 LED.",
    html: "",
    date: "2026-09-27"
  },
  {
    slug: "trang-phuc-led-robot-dance-happy-smart-light",
    collection: "post-news",
    url: "/post-news/trang-phuc-led-robot-dance-happy-smart-light/",
    title: "Trang Phục LED Robot Dance Happy Smart Light — Người LED Biểu Diễn Ánh Sáng Đỉnh Cao",
    metaTitle: "Trang Phục LED Robot Dance | Happy Smart Light",
    image: "/img/led-props/led-man/LED-Drummes-in-Sharjah1-scaled-2.jpg",
    bigimg: "/img/led-props/led-man/Visual-Tron456.jpg",
    tags: ["led-man", "robot-dance", "trang-phuc-led", "tron-dance", "bieu-dien-anh-sang"],
    excerpt: "Khám phá trang phục LED Robot Dance Happy Smart Light — bộ giáp LED Man phát sáng đồng bộ theo nhạc, biến tấu nhịp nhàng theo từng điệu nhảy robot, ấn tượng cho mọi sân khấu và sự kiện.",
    html: "",
    date: "2026-06-20"
  },
  {
    slug: "dao-cu-poi-led-happy-smart-light",
    collection: "post-news",
    url: "/post-news/dao-cu-poi-led-happy-smart-light/",
    title: "Đạo Cụ POI LED Happy Smart Light — Gậy Múa Trình Diễn Logo, Hình Ảnh Theo Chuyển Động",
    metaTitle: "Đạo Cụ POI LED Happy Smart Light | Gậy Múa LED Biểu Diễn",
    image: "/img/post-news/poi/hinh-anh-su-dung/hinh-dep/73a2539bc3aa4cf415bb47.jpg",
    bigimg: "/img/post-news/poi/hinh-anh-su-dung/z7404784963475_e832ec45e843c34caa5bc5cd46c44111.jpg",
    tags: ["poi", "dao-cu-led", "gay-mua-led", "san-pham", "bieu-dien-nghe-thuat"],
    excerpt: "Khám phá đạo cụ POI LED Happy Smart Light — gậy múa LED hiển thị logo, hình ảnh sống động theo từng vòng xoay, pin sạc bền bỉ, đồng bộ không dây cho cả nhóm biểu diễn.",
    html: "",
    date: "2026-05-22"
  },
  {
    slug: "su-dung-poi-voi-argb-hsl",
    collection: "post-news",
    url: "/post-news/su-dung-poi-voi-argb-hsl/",
    title: "Hướng dẫn thiết lập tính năng POI với ARGB HSL",
    metaTitle: "Hướng Dẫn POI",
    image: "/img/post-news/poi/LED.jpg",
    bigimg: "/img/post-news/poi/upload-img-poi.png",
    tags: ["poi", "performance", "guide"],
    excerpt: "Hướng dẫn chi tiết cách biên tập hình ảnh hiệu ứng POV và đồng bộ tính năng múa LED POI cùng phần mềm ARGB HSL.",
    html: "",
    date: "2026-04-18"
  },
  {
    slug: "nap-firmware-cau-hinh-wifi-argb-hsl",
    collection: "post-news",
    url: "/post-news/nap-firmware-cau-hinh-wifi-argb-hsl/",
    title: "Nạp Firmware Mới Và Cấu Hình WiFi Cho Mạch ARGB HSL",
    metaTitle: "Nạp Firmware & Cấu Hình WiFi Mạch ARGB HSL",
    image: "/img/post-news/nap-firmware/banner.png",
    bigimg: "/img/post-news/nap-firmware/banner.png",
    tags: ["firmware", "ota", "wifi", "guide"],
    excerpt: "Hướng dẫn từng bước cập nhật firmware cho mạch ARGB HSL bằng OTA không dây hoặc qua cổng Type-C, cấu hình WiFi bằng Tool ARGB HSL, và những việc cần chuẩn bị để không mất dữ liệu.",
    html: "",
    date: "2026-11-07"
  },
  {
    slug: "thu-vien-mau-poi",
    collection: "post-news",
    url: "/post-news/thu-vien-mau-poi/",
    title: "Thư Viện Mẫu POI: 306 Hình Có Sẵn Để Dùng Ngay",
    metaTitle: "Thư Viện 306 Mẫu POI | Happy Smart Light",
    image: "/img/post-news/thu-vien-mau/banner.webp",
    bigimg: "/img/post-news/thu-vien-mau/banner.webp",
    tags: ["poi", "thu-vien-mau", "guide"],
    excerpt: "Xem trước toàn bộ 306 ảnh mẫu có sẵn trong Công cụ POI của Tool ARGB HSL và POI HSL Studio, mô phỏng hình hiện ra khi gậy POI quay.",
    html: "",
    date: "2026-11-07"
  },
  {
    slug: "giao-dien-supernova-argb-hsl",
    collection: "post-news",
    url: "/post-news/giao-dien-supernova-argb-hsl/",
    title: "Giao Diện SuperNova Mới Của Mạch ARGB HSL: Làm Quen Từng Vùng Màn Hình",
    metaTitle: "Giao Diện SuperNova Mạch ARGB HSL | Hướng Dẫn Sử Dụng",
    image: "/img/post-news/giao-dien-supernova/banner.webp",
    bigimg: "/img/post-news/giao-dien-supernova/banner.webp",
    tags: ["supernova", "giao-dien", "web-ui", "guide"],
    excerpt: "Làm quen giao diện SuperNova trên trang điều khiển của mạch ARGB HSL: thanh trên cùng, dải LED xem trước, nút nguồn và độ sáng, các tab Màu sắc, Hiệu ứng, Phân đoạn, Presets, bảng Thông tin, Cổng LED và các trang cài đặt Đèn LED, Giao diện, WiFi, Ma trận 2D, Usermod, Bảo mật, trên cả điện thoại lẫn máy tính.",
    html: "",
    date: "2026-11-14"
  },
  {
    slug: "tab-timecode-tool-argb-hsl",
    collection: "post-news",
    url: "/post-news/tab-timecode-tool-argb-hsl/",
    title: "Tab Timecode Trong Tool ARGB HSL: Lập Trình Và Chạy Show Ánh Sáng Theo Nhạc Cho Nhiều Mạch",
    metaTitle: "Tab Timecode Tool ARGB HSL | Lập Trình Và Chạy Show Ánh Sáng Theo Nhạc",
    image: "/img/post-news/tab-timecode/banner.webp",
    bigimg: "/img/post-news/tab-timecode/banner.webp",
    tags: ["timecode", "tool-argb-hsl", "phan-doan", "show-anh-sang", "chay-show", "live-view", "guide"],
    excerpt: "Hướng dẫn tab Timecode của Tool ARGB HSL v4.0.0: dựng show theo nhạc, chia phân đoạn, chế độ Chạy show có Live view và Camera, Tổng quan cho buổi diễn nhiều mạch, đồng hồ show giữ các mạch lệch nhau khoảng 1 ms, lưu tới 7 show trong một mạch, quản lý mạch trong dự án.",
    html: "",
    date: "2026-11-26"
  },
  {
    slug: "tab-sao-chep-cau-hinh-tool-argb-hsl",
    collection: "post-news",
    url: "/post-news/tab-sao-chep-cau-hinh-tool-argb-hsl/",
    title: "Tab Sao Chép Cấu Hình Trong Tool ARGB HSL: Cài Đặt Nhiều Mạch Giống Nhau Trong Một Lần",
    metaTitle: "Tab Sao Chép Cấu Hình Tool ARGB HSL | Cài Đặt Nhiều Mạch Cùng Lúc",
    image: "/img/post-news/tab-sao-chep-cau-hinh/banner.webp",
    bigimg: "/img/post-news/tab-sao-chep-cau-hinh/banner.webp",
    tags: ["sao-chep-cau-hinh", "tool-argb-hsl", "cfg-json", "lap-dat", "guide"],
    excerpt: "Hướng dẫn dùng tab Sao chép cấu hình mới của Tool ARGB HSL v4.0.0: lấy cấu hình mẫu từ một mạch hoặc file cfg.json, chọn phần sẽ chép, đặt tên hàng loạt, gửi lần lượt cho nhiều mạch, vì sao WiFi và IP tĩnh không bị chép, và cách khôi phục từ bản sao lưu.",
    html: "",
    date: "2026-11-26"
  },
  {
    slug: "tab-tao-so-do-led-tool-argb-hsl",
    collection: "post-news",
    url: "/post-news/tab-tao-so-do-led-tool-argb-hsl/",
    title: "Tab Tạo Sơ Đồ LED Trong Tool ARGB HSL: Vẽ Sơ Đồ Ma Trận, Gửi Lên Mạch An Toàn",
    metaTitle: "Tab Tạo Sơ Đồ LED Tool ARGB HSL | Sơ Đồ Ma Trận ledmap.json",
    image: "/img/post-news/tab-tao-so-do-led/banner.webp",
    bigimg: "/img/post-news/tab-tao-so-do-led/banner.webp",
    tags: ["tao-so-do-led", "ledmap", "ma-tran-2d", "tool-argb-hsl", "guide"],
    excerpt: "Hướng dẫn dùng tab Tạo sơ đồ LED của Tool ARGB HSL v4.0.0: nhập kích thước, chọn cách đi dây bằng hình, đọc chiều tín hiệu ngay trên sơ đồ, ghép nhiều tấm, gửi sơ đồ lên nhiều mạch, chạy thử vạch quét, và vì sao Tool chặn sơ đồ quá lớn để mạch không lỗi khi khởi động.",
    html: "",
    date: "2026-11-26"
  },
  {
    slug: "tab-ve-so-do-tu-do-tool-argb-hsl",
    collection: "post-news",
    url: "/post-news/tab-ve-so-do-tu-do-tool-argb-hsl/",
    title: "Tab Vẽ Sơ Đồ Tự Do Trong Tool ARGB HSL: Vẽ LED Theo Hình Bất Kỳ, Gửi Thẳng Lên Mạch Hoặc Xuất Cho xLights",
    metaTitle: "Tab Vẽ Sơ Đồ Tự Do Tool ARGB HSL | Vẽ Sơ Đồ LED Theo Hình Bất Kỳ",
    image: "/img/post-news/tab-ve-so-do-tu-do/banner.webp",
    bigimg: "/img/post-news/tab-ve-so-do-tu-do/banner.webp",
    tags: ["ve-so-do-tu-do", "tool-argb-hsl", "ledmap", "xLights", "oneled", "guide"],
    excerpt: "Hướng dẫn dùng tab Vẽ sơ đồ tự do (tên cũ xLights Model) của Tool ARGB HSL v4.0.0: vẽ LED theo hình robot, chữ, logo, đạo cụ, mỗi hình thành một đoạn dây liền; chia cổng, nhóm, vẽ đối xứng, dò theo ảnh nền, nhập file OneLED, gửi sơ đồ thẳng lên mạch có lớp chặn an toàn, chạy thử thứ tự dây, soi từng bóng và xuất cho xLights.",
    html: "",
    date: "2026-11-26"
  },
  {
    slug: "thanh-led-super-led-apa102-hai-mat",
    collection: "post-news",
    url: "/post-news/thanh-led-super-led-apa102-hai-mat/",
    title: "Thanh LED Hai Mặt Super LED APA102 Dài 430 mm: 2 × 160 LED, Pad Mạ Vàng, Bản Mạch Đen Và Trắng",
    metaTitle: "Thanh LED Hai Mặt Super LED APA102 430 mm | Happy Smart Light",
    image: "/img/post-news/thanh-led-apa102/banner.webp",
    bigimg: "/img/post-news/thanh-led-apa102/banner.webp",
    tags: ["thanh-led", "apa102", "super-led", "led-hai-mat", "poi", "san-pham", "3d"],
    excerpt: "Thanh LED hai mặt Happy Smart Light dài 430 mm: 160 Super LED APA102 mỗi mặt, bước 2,6 mm, mỗi LED một tụ lọc 100nF, pad đấu dây mạ vàng ở cả hai mặt, có bản mạch đen và trắng. Xem mô hình 3D xoay được ngay trên trang.",
    html: "",
    date: "2026-12-02"
  },
  {
    slug: "hsl-2x-pro-1s-pin-li-ion-sac-type-c",
    collection: "post-news",
    url: "/post-news/hsl-2x-pro-1s-pin-li-ion-sac-type-c/",
    title: "HSL 2X Pro 1S Sắp Ra Mắt Quý 1/2027: Mạch Điều Khiển LED Chạy Pin Li-ion 1S, Sạc Type-C, Ăng-ten Liền Mạch",
    metaTitle: "HSL 2X Pro 1S: Mạch Điều Khiển LED Chạy Pin 1S, Sạc Type-C | Happy Smart Light",
    image: "/img/post-news/hsl2x-pro-1s/banner.webp",
    bigimg: "/img/post-news/hsl2x-pro-1s/banner.webp",
    tags: ["hsl-2x-pro-1s", "pin-li-ion", "sac-type-c", "poi", "san-pham", "sap-ra-mat", "3d"],
    excerpt: "HSL 2X Pro 1S ra mắt quý 1/2027: hàn một cell pin Li-ion 1S vào là dùng, sạc qua cổng Type-C, ăng-ten liền mạch, nút nguồn tắt hẳn mạch và LED, bảo vệ pin nhiều lớp, báo phần trăm pin. Giá dự kiến 1.800.000 VND đã gồm VAT. Có bảng so sánh ưu nhược điểm với 2X Pro và mô hình 3D xoay được ngay trên trang.",
    html: "",
    date: "2026-12-06"
  }
];

const typedData = data as Record<CollectionKey, CollectionItem[]>;

export const COLLECTIONS: Record<CollectionKey, CollectionItem[]> = {
  ...typedData,
  "doi-tac": [...(typedData["doi-tac"] ?? []), ...PORTED_PARTNERS],
  "post-news": [...(typedData["post-news"] ?? []), ...PORTED_POSTS],
};

export function getItem(collection: CollectionKey, slug: string): CollectionItem | undefined {
  return COLLECTIONS[collection]?.find((i) => i.slug === slug);
}

/** Newest post-news articles first (by `date`), capped at `n`. */
export function latestPosts(n = 3): CollectionItem[] {
  return [...(COLLECTIONS["post-news"] ?? [])]
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    .slice(0, n);
}

