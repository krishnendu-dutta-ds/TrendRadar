import type { Metadata } from "next";
import { Bookmark } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { SavedTabs } from "@/components/saved/saved-tabs";
import { requireUser } from "@/lib/auth";
import { getSavedData } from "@/lib/data/queries";
import { getStore } from "@/lib/store";

export const metadata: Metadata = { title: "Saved Trends" };
export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const user = await requireUser("/saved");
  const [saved, titles] = await Promise.all([
    getSavedData(user.uid),
    getStore().listSavedTitles(user.uid),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Saved Trends"
        description="Keywords you bookmarked and titles you kept. Saved items stay attached to your account only."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            <Bookmark className="h-3 w-3" />
            {saved.items.length} keyword{saved.items.length === 1 ? "" : "s"} · {titles.length} title
            {titles.length === 1 ? "" : "s"}
          </span>
        }
      />

      <SavedTabs
        trends={saved.items.map((item) => ({
          id: item.id,
          trendId: item.trendId,
          query: item.query,
          geo: item.geo,
          category: item.category,
          note: item.note,
          approxTraffic: item.approxTraffic,
          status: item.trendStatus,
          savedAt: item.savedAt,
        }))}
        titles={titles.map((title) => ({
          id: title.id,
          trendId: title.trendId,
          keyword: title.keyword,
          text: title.text,
          contentType: title.contentType,
          qualityScore: title.qualityScore,
          createdAt: title.createdAt,
        }))}
      />
    </div>
  );
}
