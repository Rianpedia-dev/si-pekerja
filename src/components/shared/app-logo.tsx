import * as React from "react";
import { APP_LOGO_SRC, APP_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

type AppLogoSize = "sm" | "md" | "lg";

const SIZE_CLASSES: Record<AppLogoSize, string> = {
  sm: "size-7",
  md: "size-8",
  lg: "size-14",
};

export function AppLogo({
  size = "md",
  className,
}: {
  size?: AppLogoSize;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 shadow-xs ring-1 ring-border/50",
        SIZE_CLASSES[size],
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={APP_LOGO_SRC}
        alt={APP_NAME}
        className="size-full rounded-full object-contain"
      />
    </span>
  );
}
