import { get } from "@/api/client";
import type { SiteStatus } from "@/types/status";

export function getSiteStatus() {
  return get<SiteStatus>("/status");
}
