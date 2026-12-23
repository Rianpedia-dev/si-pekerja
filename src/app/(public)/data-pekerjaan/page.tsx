import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicPageContent } from "@/components/public/public-page-content";
import { PublicPekerjaanSkeleton } from "@/components/public/public-page-skeleton";
import { PublicPekerjaanView } from "@/components/public/public-pekerjaan-view";
import { APP_NAME } from "@/lib/brand";
import { fetchPublicMonitoringData } from "@/lib/public-queries";

export const metadata: Metadata = {
  title: `Data Pekerjaan — Monitoring Observer | ${APP_NAME}`,
  description:
    "Daftar pekerjaan aktif pada monitoring observer beserta progres, nilai kontrak, dan masa pelaksanaannya.",
};

async function PublicPekerjaanContent() {
  const data = await fetchPublicMonitoringData();
  return (
    <PublicPageContent
      title="Data Pekerjaan"
      lastUpdatedAt={data.lastUpdatedAt}
    >
      <PublicPekerjaanView data={data} />
    </PublicPageContent>
  );
}

export default function PublicPekerjaanPage() {
  return (
    <Suspense fallback={<PublicPekerjaanSkeleton />}>
      <PublicPekerjaanContent />
    </Suspense>
  );
}
