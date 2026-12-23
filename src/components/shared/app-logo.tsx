import * as React from "react";
import {
  APP_LOGO_DARK_SRC,
  APP_LOGO_LIGHT_SRC,
  APP_NAME,
} from "@/lib/brand";
import { cn } from "@/lib/utils";

type AppLogoSize = "sm" | "md" | "lg";

const SIZE_CLASSES: Record<AppLogoSize, string> = {
  sm: "h-7 w-auto max-w-[76px]",
  md: "h-8 w-auto max-w-[88px]",
  lg: "h-12 w-auto max-w-[168px]",
};

export function AppLogo({
  size = "md",
  forceLight = false,
  className,
}: {
  size?: AppLogoSize;
  forceLight?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden bg-transparent",
        SIZE_CLASSES[size],
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={APP_LOGO_LIGHT_SRC}
        alt={APP_NAME}
        className={cn(
          "h-full w-auto object-contain",
          !forceLight && "dark:hidden"
        )}
      />
      {!forceLight && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={APP_LOGO_DARK_SRC}
          alt={APP_NAME}
          className="hidden h-full w-auto object-contain dark:block"
        />
      )}
    </span>
  );
}
