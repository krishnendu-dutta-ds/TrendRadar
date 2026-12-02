import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { DemoBanner } from "@/components/layout/demo-banner";
import { getQuota } from "@/lib/ai/quota";
import { isLocalAiProvider } from "@/lib/ai/provider";
import { requireUser } from "@/lib/auth";
import { getStore, isDemoMode } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const store = getStore();
  const [quota, notifications] = await Promise.all([
    getQuota(user.uid),
    store.listNotifications(user.uid, 20),
  ]);

  return (
    <div className="flex min-h-screen bg-slate-50/50">
      <Sidebar plan={user.plan} aiUsed={quota.used} aiLimit={quota.limit} localModel={isLocalAiProvider()} email={user.email} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar user={user} notifications={notifications} />
        {isDemoMode() && <DemoBanner />}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
        <footer className="border-t border-border/60 px-4 py-4 text-[11px] text-slate-400 sm:px-6 lg:px-8">
          TrendRadar analyses the public Google Trends RSS feed. Traffic labels are the source&apos;s
          approximations; TrendRadar does not report exact search volumes or Google ranking positions.
        </footer>
      </div>
    </div>
  );
}
