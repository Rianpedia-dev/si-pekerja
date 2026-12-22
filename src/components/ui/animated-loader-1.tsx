import * as React from "react";
import { cn } from "@/lib/utils";

type LoaderSize = "xs" | "sm" | "md" | "lg";

const SIZE_WRAPPER_CLASS: Record<LoaderSize, string> = {
  xs: "size-4",
  sm: "size-5",
  md: "size-12",
  lg: "size-24",
};

const SIZE_SCALE_CLASS: Record<LoaderSize, string> = {
  xs: "scale-[0.1667]",
  sm: "scale-[0.2083]",
  md: "scale-[0.5]",
  lg: "scale-100",
};

export function SquareLoader({
  size = "lg",
  className,
  squareClassName,
}: {
  size?: LoaderSize;
  className?: string;
  squareClassName?: string;
}) {
  return (
    <span
      role="status"
      aria-label="Memuat"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-visible",
        SIZE_WRAPPER_CLASS[size],
        className
      )}
    >
      <span
        className={cn(
          "relative block size-24 shrink-0 rotate-45 origin-center",
          SIZE_SCALE_CLASS[size]
        )}
      >
        {Array.from({ length: 7 }, (_, i) => (
          <span
            key={i}
            className={cn(
              "absolute top-0 left-0 m-0.5 block size-7 animate-square bg-foreground",
              squareClassName
            )}
            style={{
              animationDelay: `${-1.4285714286 * i}s`,
            }}
          />
        ))}
      </span>
    </span>
  );
}

export function AnimatedLoader({
  fullScreen = true,
  label,
  className,
}: {
  fullScreen?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex w-full flex-col items-center justify-center overflow-hidden transition-colors duration-300",
        fullScreen
          ? "min-h-screen bg-background/25 backdrop-blur-[2px]"
          : "min-h-[55vh] rounded-lg border border-border bg-background/45 backdrop-blur-sm",
        className
      )}
    >
      <div className="bg-loader-grid pointer-events-none absolute inset-0 opacity-60 dark:opacity-40" />
      <div className="relative z-10 flex flex-col items-center gap-6">
        <SquareLoader size="lg" />
        {label && (
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
        )}
      </div>
    </div>
  );
}

export default AnimatedLoader;
