import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicPageContent } from "@/components/public/public-page-content";
import { PublicDashboardSkeleton } from "@/components/public/public-page-skeleton";
import { PublicDashboardView } from "@/components/public/public-dashboard-view";
import { APP_NAME, APP_SUBTITLE } from "@/lib/brand";
import { fetchPublicMonitoringData } from "@/lib/public-queries";

export const metadata: Metadata = {
  title: `Dashboard Monitoring Publik — ${APP_NAME} | ${APP_SUBTITLE}`,
  description:
    "Ringkasan publik monitoring pekerjaan: progres, status, nilai kontrak, dan tenggat pekerjaan.",
};

async function PublicDashboardContent() {
  const data = await fetchPublicMonitoringData();
  return (
    <PublicPageContent
      title="Dashboard"
      lastUpdatedAt={data.lastUpdatedAt}
    >
      <PublicDashboardView data={data} />
    </PublicPageContent>
  );
}

export default function PublicDashboardPage() {
  return (
    <Suspense fallback={<PublicDashboardSkeleton />}>
      <PublicDashboardContent />
    </Suspense>
  );
}
