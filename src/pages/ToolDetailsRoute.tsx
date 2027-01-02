import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { Head } from "vite-react-ssg";
import SoftwareDetailsPage from "../components/SoftwareDetailsPage";
import Seo from "../components/Seo";
import { WINDOWS_TOOL_VERSION } from "../windowsTool";
import { MACOS_TOOL_BUILDS } from "../macosTool";
import { macChips } from "../macosRelease";

// Hệ điều hành ghi trong mô tả SEO: bản macOS chỉ nhắc khi manifest macOS đã có .dmg (ghi đúng các chip đang có bản).
const PLATFORMS = MACOS_TOOL_BUILDS.length
  ? `Windows 10/11 và macOS (Mac ${macChips(MACOS_TOOL_BUILDS, true)})`
  : "Windows 10/11";

// Dữ liệu có cấu trúc SoftwareApplication. softwareVersion chỉ ghi khi mọi bản (Windows / macOS) cùng số phiên bản.
const SAME_VERSION = MACOS_TOOL_BUILDS.every((b) => b.version === WINDOWS_TOOL_VERSION);
const SOFTWARE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Tool ARGB HSL",
  url: "https://happysmartlight.com/argb-hsl-tool-pc/",
  image: "https://happysmartlight.com/img/argb-hsl-tool-pc/tool-argb-hsl-og.jpg",
  applicationCategory: "UtilitiesApplication",
  operatingSystem: MACOS_TOOL_BUILDS.length ? "Windows 10, Windows 11, macOS" : "Windows 10, Windows 11",
  ...(SAME_VERSION ? { softwareVersion: WINDOWS_TOOL_VERSION } : {}),
  inLanguage: "vi",
  offers: { "@type": "Offer", price: "0", priceCurrency: "VND" },
  publisher: { "@type": "Organization", name: "Happy Smart Light", url: "https://happysmartlight.com/" },
};

export default function ToolDetailsRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const onBack = () => (location.key !== "default" ? navigate(-1) : navigate("/"));
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
    >
      <Seo
        title={`Tải Tool ARGB HSL ${WINDOWS_TOOL_VERSION} — Phần Mềm Điều Khiển Mạch LED | HSL`}
        description={`Tool ARGB HSL miễn phí cho ${PLATFORMS}: cập nhật firmware nhiều mạch ARGB HSL, nạp ảnh POI, Matrix LED, vẽ sơ đồ LED, show nhạc Timecode.`}
        path="/argb-hsl-tool-pc/"
        image="/img/argb-hsl-tool-pc/tool-argb-hsl-og.jpg"
      />
      <Head>
        <script type="application/ld+json">{JSON.stringify(SOFTWARE_JSON_LD)}</script>
      </Head>
      <SoftwareDetailsPage type="tool" onBack={onBack} />
    </motion.div>
  );
}
