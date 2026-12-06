import { Suspense, lazy } from "react";
import { useParams, Navigate } from "react-router-dom";
import CollectionItem from "../components/CollectionItem";
import { getItem, COLLECTION_META } from "../content/collections";
import type { CollectionKey } from "../content/collections-meta";

// Hand-crafted article overrides — lazy-loaded so each page is a separate chunk.
// Key format: "collection/slug"
const CUSTOM_ARTICLES: Record<string, React.LazyExoticComponent<React.ComponentType>> = {
  "doi-tac/partner-xLights": lazy(() => import("../components/articles/PartnerXLights")),
  "doi-tac/partner-Moonlight-dance": lazy(() => import("../components/articles/PartnerMoonlight")),
  "doi-tac/partner-LedFx": lazy(() => import("../components/articles/PartnerLedFx")),
  "doi-tac/partner-anonymous": lazy(() => import("../components/articles/PartnerAnonymous")),
  "doi-tac/partner-ESP32": lazy(() => import("../components/articles/PartnerESP32")),
  "doi-tac/partner-NCTA": lazy(() => import("../components/articles/PartnerNCTA")),
  "post-news/su-dung-poi-voi-argb-hsl": lazy(() => import("../components/articles/ArticlePoiGuide")),
  "post-news/nap-firmware-cau-hinh-wifi-argb-hsl": lazy(() => import("../components/articles/ArticleNapFirmwareWifi")),
  "post-news/thu-vien-mau-poi": lazy(() => import("../components/articles/ArticlePoiGallery")),
  "post-news/giao-dien-supernova-argb-hsl": lazy(() => import("../components/articles/ArticleGiaoDienSuperNova")),
  "post-news/tab-timecode-tool-argb-hsl": lazy(() => import("../components/articles/ArticleTabTimecode")),
  "post-news/tab-sao-chep-cau-hinh-tool-argb-hsl": lazy(() => import("../components/articles/ArticleTabSaoChepCauHinh")),
  "post-news/tab-tao-so-do-led-tool-argb-hsl": lazy(() => import("../components/articles/ArticleTabTaoSoDoLed")),
  "post-news/tab-ve-so-do-tu-do-tool-argb-hsl": lazy(() => import("../components/articles/ArticleTabVeSoDoTuDo")),
  "post-news/luu-y-khi-su-dung-xlights-voi-argb-hsl": lazy(() => import("../components/articles/ArticleXLightsNotes")),
  "post-news/dao-cu-poi-led-happy-smart-light": lazy(() => import("../components/articles/ArticlePoiProduct")),
  "post-news/trang-phuc-led-robot-dance-happy-smart-light": lazy(() => import("../components/articles/ArticleLedManRobotDance")),
  "post-news/thanh-led-super-led-apa102-hai-mat": lazy(() => import("../components/articles/ArticleThanhLedApa102")),
  "post-news/hsl-2x-pro-1s-pin-li-ion-sac-type-c": lazy(() => import("../components/articles/ArticleHsl2xPro1s")),
};

// Exported as `Component` for lazy loading (keeps collection JSON out of main bundle).
export function Component() {
  const { collection, slug } = useParams<{ collection: string; slug: string }>();
  const isKnown = collection && collection in COLLECTION_META;

  // Check for a hand-crafted TSX override first
  const customKey = collection && slug ? `${collection}/${slug}` : "";
  const CustomArticle = customKey ? CUSTOM_ARTICLES[customKey] : undefined;

  if (CustomArticle) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#020204]" />}>
        <CustomArticle />
      </Suspense>
    );
  }

  // Fallback: render from generated markdown HTML
  const item = isKnown && slug ? getItem(collection as CollectionKey, slug) : undefined;

  if (!item) {
    const fallback = isKnown ? COLLECTION_META[collection as CollectionKey].path + "/" : "/";
    return <Navigate to={fallback} replace />;
  }
  return <CollectionItem item={item} />;
}
