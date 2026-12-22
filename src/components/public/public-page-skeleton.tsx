import * as React from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function PublicPageHeaderSkeleton() {
  return (
    <div className="mb-3 flex justify-end sm:mb-4 xl:mb-5">
      <Skeleton className="h-3 w-40 max-w-full" />
    </div>
  );
}

function PublicPageSkeletonFrame({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className="w-full min-w-0 px-3 py-4 sm:px-4 sm:py-5 md:px-6 md:py-6 lg:px-8 xl:px-10 xl:py-7 2xl:px-12"
      aria-busy="true"
    >
      <PublicPageHeaderSkeleton />
      {children}
    </div>
  );
}

export function PublicDashboardSkeleton() {
  return (
    <PublicPageSkeletonFrame>
      <div className="min-w-0 space-y-4 sm:space-y-5 xl:space-y-6">
        <div className="min-w-0">
          <div className="md:hidden">
            <Skeleton className="h-11 w-full rounded-lg sm:w-40" />
          </div>
          <div className="hidden min-w-0 gap-3 md:grid md:grid-cols-2 lg:grid-cols-4 xl:gap-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="min-w-0 space-y-1.5">
                <Skeleton className="h-2.5 w-16" />
                <Skeleton className="h-10 w-full xl:h-11" />
              </div>
            ))}
          </div>
        </div>

        <div className="grid min-w-0 grid-cols-2 gap-2.5 min-[420px]:gap-3 sm:gap-3.5 md:grid-cols-4 lg:gap-4 xl:gap-5">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton
              key={index}
              className="h-36 min-w-0 rounded-[22px] sm:h-40 sm:rounded-[26px] xl:h-44 2xl:h-48"
            />
          ))}
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-3 xl:gap-5">
          <Card className="min-w-0 space-y-4 p-4 md:col-span-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-[200px] w-full sm:h-[230px] lg:h-[250px] xl:h-[320px] 2xl:h-[340px]" />
          </Card>
          <Card className="min-w-0 space-y-4 p-4 md:col-span-1">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mx-auto size-36 rounded-full" />
            <Skeleton className="mx-auto h-3 w-44 max-w-full" />
          </Card>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-3 xl:gap-5">
          <Card className="min-w-0 space-y-4 p-4 md:col-span-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-[200px] w-full sm:h-[230px] lg:h-[250px] xl:h-[320px] 2xl:h-[340px]" />
          </Card>
          <Card className="min-w-0 space-y-3 p-4 md:col-span-1">
            <Skeleton className="h-4 w-36" />
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-3 py-1"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-4/5" />
                  <Skeleton className="h-2.5 w-1/2" />
                </div>
                <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
              </div>
            ))}
          </Card>
        </div>
      </div>
    </PublicPageSkeletonFrame>
  );
}

export function PublicPekerjaanSkeleton() {
  return (
    <PublicPageSkeletonFrame>
      <div className="min-w-0 space-y-3.5 sm:space-y-4 xl:space-y-5">
        <div className="min-w-0 space-y-2.5">
          <div className="space-y-2 md:hidden">
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-11 w-full rounded-lg sm:w-40" />
          </div>
          <div className="hidden min-w-0 md:flex md:items-end md:gap-3 xl:gap-4">
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-2.5 md:gap-3 lg:grid-cols-3 xl:grid-cols-[minmax(0,1.35fr)_repeat(5,minmax(0,1fr))] xl:gap-4">
              <div className="min-w-0 space-y-1.5 md:col-span-2 lg:col-span-3 xl:col-span-1">
                <Skeleton className="h-2.5 w-16" />
                <Skeleton className="h-10 w-full xl:h-11" />
              </div>
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="min-w-0 space-y-1.5">
                  <Skeleton className="h-2.5 w-14" />
                  <Skeleton className="h-10 w-full xl:h-11" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2.5 md:hidden">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-48 w-full rounded-xl" />
          ))}
        </div>

        <Card className="hidden min-w-0 space-y-3 p-4 md:block">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="h-3 w-20 shrink-0" />
              <Skeleton className="h-3 min-w-0 flex-1" />
              <Skeleton className="hidden h-3 w-24 shrink-0 lg:block" />
              <Skeleton className="h-3 w-16 shrink-0" />
            </div>
          ))}
        </Card>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 sm:px-3.5">
          <Skeleton className="h-3 w-32" />
          <div className="flex shrink-0 gap-1.5">
            <Skeleton className="size-10 rounded-lg sm:size-8 md:size-7" />
            <Skeleton className="size-10 rounded-lg sm:size-8 md:size-7" />
          </div>
        </div>
      </div>
    </PublicPageSkeletonFrame>
  );
}
