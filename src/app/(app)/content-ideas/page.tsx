import type { Metadata } from "next";
import { Lightbulb } from "lucide-react";

import { ContentIdeasBoard } from "@/components/ai/content-ideas-board";
import { PageHeader } from "@/components/layout/page-header";
import { CountrySelect } from "@/components/shared/country-select";
import { Badge } from "@/components/ui/badge";
import { getQuota } from "@/lib/ai/quota";
import { hasAiAccess, isLocalAiProvider } from "@/lib/ai/provider";
import { requireUser } from "@/lib/auth";
import { DEFAULT_GEO, isSupportedGeo } from "@/lib/countries";
import { getStore } from "@/lib/store";
import { utcDateKey } from "@/lib/store/dates";

export const metadata: Metadata = { title: "Daily Content Ideas" };
export const dynamic = "force-dynamic";

export default async function ContentIdeasPage({
  searchParams,
}: {
  searchParams: Promise<{ geo?: string }>;
}) {
  const user = await requireUser("/content-ideas");
  const params = await searchParams;
  const settings = await getStore().getSettings(user.uid);
  const geo = params.geo && isSupportedGeo(params.geo) ? params.geo.toUpperCase() : settings.defaultGeo ?? DEFAULT_GEO;
  const date = utcDateKey();

  const store = getStore();
  const [ideas, quota] = await Promise.all([
    store.listContentIdeas({ date, geo, limit: 40 }),
    getQuota(user.uid),
  ]);
  const aiConfigured = await hasAiAccess(user.uid);
  const localModel = isLocalAiProvider();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Content Ideas"
        description={`Five titles for each of today's top eligible keywords — generated once per day and stored, so nothing is regenerated unnecessarily.`}
        actions={
          <>
            <Badge variant="muted" className="gap-1">
              <Lightbulb className="h-3 w-3" />
              {date}
            </Badge>
            <CountrySelect value={geo} />
          </>
        }
      />

      <ContentIdeasBoard
        ideas={ideas}
        geo={geo}
        configured={aiConfigured}
        localModel={localModel}
        remaining={quota.remaining}
      />
    </div>
  );
}
