import { useEffect } from "react";
import { useNavigate, useLocation, useParams, useOutletContext } from "react-router-dom";
import { motion } from "motion/react";
import { Head } from "vite-react-ssg";
import ProductDetailsPage from "../components/ProductDetailsPage";
import Seo from "../components/Seo";
import type { AppOutletContext } from "../Layout";

const SITE = "https://happysmartlight.com";

const PRODUCT_META: Record<string, { title: string; description: string; image: string; name: string; priceVnd: number | null }> = {
  "hsl2x-pro": {
    title: "Bộ Điều Khiển ARGB HSL 2X PRO — LED Pixel & POI | HSL",
    description: "Bộ điều khiển LED pixel ARGB HSL 2X PRO: chip ESP32-S3, 2 cổng ARGB độc lập, tối đa 4.096 LED, PCB 4 lớp, anten rời — tối ưu cho sân khấu & mạch POI. Xem mô hình 3D tương tác.",
    image: "/img/products/hsl2x-pro/hsl2x-og.jpg",
    name: "Bộ Điều Khiển ARGB Happy Smart Light 2X PRO",
    priceVnd: 850000,
  },
  matrix: {
    title: "LED Matrix Driver Pro — Điều Khiển Ma Trận LED | HSL",
    description: "Matrix Driver Pro — bộ điều khiển ma trận LED chuyên nghiệp của Happy Smart Light cho màn hình LED, mặt dựng và hiệu ứng pixel quy mô lớn.",
    image: "/img/products/matrix/matrix-og.jpg",
    name: "Happy Smart LED Matrix Driver Pro",
    priceVnd: null,
  },
  hsl4x: {
    title: "Bộ Điều Khiển ARGB HSL 4X — 4 Cổng, 8.192 LED | HSL",
    description: "Happy Smart Light 4X: bộ điều khiển ARGB 4 cổng, chip ESP32-S3, tối đa 8.192 LED pixel cho matrix, trống LED, cờ LED sự kiện. Cấp nguồn 5V qua USB Type-C, anten rời.",
    image: "/img/products/hsl4x/hsl4x-og.jpg",
    name: "Bộ Điều Khiển ARGB Happy Smart Light 4X",
    priceVnd: 930000,
  },
  poi: {
    title: "Happy POI Performance Wand — Gậy LED Biểu Diễn | HSL",
    description: "Happy POI Performance Wand — gậy múa LED biểu diễn POV, Super LED APA102 tần số cao, pin sạc bền, đồng bộ không dây — dành cho nghệ sĩ trình diễn POI chuyên nghiệp.",
    image: "/img/products/poi/poi-og.jpg",
    name: "Happy POI Performance Wand (Gậy LED Biểu Diễn)",
    priceVnd: null,
  },
};

// Chính sách giao hàng & đổi trả dùng chung cho mọi sản phẩm có giá (Google "Trang thông tin người bán").
// HSL: đơn dưới 10 triệu phí giao theo đơn vị vận chuyển, tối đa 50.000đ (mạch lẻ luôn dưới 10 triệu);
// đơn từ 10 triệu miễn phí giao (ghi ở trang Chính sách bán hàng). Không nhận trả hàng.
const SHIPPING_DETAILS = {
  "@type": "OfferShippingDetails",
  shippingRate: { "@type": "MonetaryAmount", maxValue: 50000, currency: "VND" },
  shippingDestination: { "@type": "DefinedRegion", addressCountry: "VN" },
  deliveryTime: {
    "@type": "ShippingDeliveryTime",
    handlingTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 3, unitCode: "DAY" },
    transitTime: { "@type": "QuantitativeValue", minValue: 3, maxValue: 7, unitCode: "DAY" },
  },
};

const RETURN_POLICY = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: "VN",
  returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
};

function buildProductJsonLd(pid: string, meta: typeof PRODUCT_META[string]) {
  const url = `${SITE}/san-pham/${pid}/`;
  const json: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: meta.name,
    description: meta.description,
    image: [`${SITE}${meta.image}`],
    brand: { "@type": "Brand", name: "Happy Smart Light" },
    url,
  };
  if (meta.priceVnd) {
    json.offers = {
      "@type": "Offer",
      price: String(meta.priceVnd),
      priceCurrency: "VND",
      availability: "https://schema.org/InStock",
      url,
      shippingDetails: SHIPPING_DETAILS,
      hasMerchantReturnPolicy: RETURN_POLICY,
    };
  }
  return json;
}

function buildBreadcrumbJsonLd(pid: string, name: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "Sản phẩm", item: `${SITE}/#products` },
      { "@type": "ListItem", position: 3, name, item: `${SITE}/san-pham/${pid}/` },
    ],
  };
}

export default function ProductDetailsRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams<{ id: string }>();
  const { setThemeGlow, requestQuote } = useOutletContext<AppOutletContext>();
  const pid = id ?? "hsl2x-pro";
  const meta = PRODUCT_META[pid] ?? PRODUCT_META["hsl2x-pro"];

  // Update ambient glow theme to match the product's glowColor on mount / route change
  useEffect(() => {
    const themeMap: Record<string, "pink" | "blue" | "emerald" | "amber" | "purple" | "yellow"> = {
      "hsl2x-pro": "yellow",
      matrix: "blue",
      hsl4x: "purple",
      poi: "pink",
    };
    const mappedGlow = themeMap[pid] ?? "pink";
    setThemeGlow(mappedGlow);
  }, [pid, setThemeGlow]);

  // Consistent with the other detail pages: go back (restores scroll) when we have
  // history, otherwise fall back to the products section on the home page.
  const onBack = () =>
    location.key !== "default" ? navigate(-1) : navigate("/#products");

  return (
    <motion.div
      key={pid}
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
    >
      <Seo title={meta.title} description={meta.description} path={`/san-pham/${pid}/`} image={meta.image} />
      <Head>
        <script type="application/ld+json">{JSON.stringify(buildProductJsonLd(pid, meta))}</script>
        <script type="application/ld+json">{JSON.stringify(buildBreadcrumbJsonLd(pid, meta.name))}</script>
      </Head>
      <ProductDetailsPage
        productId={pid}
        onBack={onBack}
        onQuoteRequested={requestQuote}
        onNavigateToProduct={(nextId) => navigate(`/san-pham/${nextId}`)}
      />
    </motion.div>
  );
}
