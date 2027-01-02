import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { Head } from "vite-react-ssg";
import SoftwareDetailsPage from "../components/SoftwareDetailsPage";
import Seo from "../components/Seo";
import { POI_STUDIO_VERSION, POI_STUDIO_MAC, POI_STUDIO_MAC_BUILDS } from "../poiStudio";

// Dữ liệu có cấu trúc SoftwareApplication. softwareVersion chỉ ghi khi mọi bản (Windows / macOS) cùng số phiên bản.
const SAME_VERSION = POI_STUDIO_MAC_BUILDS.every((b) => b.version === POI_STUDIO_VERSION);
const SOFTWARE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "POI HSL Studio",
  url: "https://happysmartlight.com/poi-hsl-studio-pc/",
  applicationCategory: "MultimediaApplication",
  operatingSystem: POI_STUDIO_MAC ? "Windows 10, Windows 11, macOS" : "Windows 10, Windows 11",
  ...(SAME_VERSION ? { softwareVersion: POI_STUDIO_VERSION } : {}),
  inLanguage: "vi",
  offers: { "@type": "Offer", price: "0", priceCurrency: "VND" },
  publisher: { "@type": "Organization", name: "Happy Smart Light", url: "https://happysmartlight.com/" },
};

export default function PoiStudioDetailsRoute() {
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
        title={`POI HSL Studio ${POI_STUDIO_VERSION} — App Nạp Ảnh Gậy POI ${POI_STUDIO_MAC ? "Windows & macOS" : "Windows"} | HSL`}
        description={`App ${POI_STUDIO_MAC ? "Windows / macOS" : "Windows"} miễn phí nạp ảnh cho gậy POI dùng mạch ARGB HSL Controller 2X Pro: kéo-thả ảnh hoặc chọn 306 mẫu, gửi ảnh cho cả đội.`}
        path="/poi-hsl-studio-pc/"
      />
      <Head>
        <script type="application/ld+json">{JSON.stringify(SOFTWARE_JSON_LD)}</script>
      </Head>
      <SoftwareDetailsPage type="poi" onBack={onBack} />
    </motion.div>
  );
}
