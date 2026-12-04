// Bản macOS của ARGB HSL Tool, đọc từ documents/app_manifest_macos.json (xem macosRelease.ts).
import manifest from "../documents/app_manifest_macos.json";
import { readMacBuilds } from "./macosRelease";

/** Mỗi chip một bản (chip Apple trước, chip Intel sau); rỗng = chưa có bản macOS. */
export const MACOS_TOOL_BUILDS = readMacBuilds(manifest);
/** Bản chính (chip Apple khi có); null = chưa có bản macOS → trang web ẩn nút tải macOS. */
export const MACOS_TOOL = MACOS_TOOL_BUILDS[0] ?? null;
