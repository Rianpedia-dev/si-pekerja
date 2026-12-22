"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export type FolderColor = "blue" | "black" | "grey" | "yellow" | "orange" | "red";
export type FolderSize = "sm" | "md" | "lg";

export type FolderProps = {
  color?: FolderColor;
  size?: FolderSize;
  label?: string;
  value?: React.ReactNode;
  valueTitle?: string;
  footer?: React.ReactNode;
  fullWidth?: boolean;
  className?: string;
};

const sizeMap: Record<
  FolderSize,
  {
    container: string;
    tabLeft: string;
    tabRight: string;
    tabBridge: string;
    flapBody: string;
    papers: string;
    paperOffset: string;
    paperH: string;
    paperContent: string;
    label: string;
    hoverY: number;
    hoverBackY: number;
  }
> = {
  sm: {
    container: "size-24 rounded-[24px]",
    tabLeft: "w-9 h-3 rounded-tl-lg",
    tabRight: "w-2 h-3 rounded-tr-[24px]",
    tabBridge: "w-2 h-2",
    flapBody: "h-9",
    papers: "inset-x-5 top-2",
    paperOffset: "top-1",
    paperH: "h-16",
    paperContent: "pt-2.5 px-2.5 space-y-1",
    label: "bottom-2 left-2 text-[9px] py-0.5 px-1.5",
    hoverY: -3,
    hoverBackY: -4,
  },
  md: {
    container: "size-32 rounded-[32px]",
    tabLeft: "w-12 h-4 rounded-tl-lg",
    tabRight: "w-2.5 h-4 rounded-tr-[32px]",
    tabBridge: "w-2.5 h-2.5",
    flapBody: "h-12",
    papers: "inset-x-6 top-3",
    paperOffset: "top-1.5",
    paperH: "h-24",
    paperContent: "pt-3 px-3 space-y-1",
    label: "bottom-3 left-3 text-[10px] py-0.5 px-1.5",
    hoverY: -3,
    hoverBackY: -5,
  },
  lg: {
    container: "size-40 rounded-[40px]",
    tabLeft: "w-16 h-5.5 rounded-tl-xl",
    tabRight: "w-3.25 h-5.5 rounded-tr-[40px]",
    tabBridge: "w-3.25 h-3.25",
    flapBody: "h-16",
    papers: "inset-x-8 top-4",
    paperOffset: "top-2",
    paperH: "h-30",
    paperContent: "pt-4 px-4 space-y-1.5",
    label: "bottom-4 left-4 text-xs py-1 px-2",
    hoverY: -4,
    hoverBackY: -6,
  },
};

const colorMap: Record<
  FolderColor,
  {
    folder: string;
    flap: string;
    paperBack: string;
    paperFront: string;
    paperLine: string;
    paperBorder: string;
    labelBg: string;
    folderBorder: string;
  }
> = {
  blue: {
    folder: "from-blue-500 to-blue-600",
    flap: "bg-blue-400/55",
    paperBack: "bg-blue-100/65",
    paperFront: "bg-blue-50",
    paperLine: "bg-blue-300/50",
    paperBorder: "border-blue-200",
    labelBg: "bg-blue-950/25",
    folderBorder: "border-white/30",
  },
  black: {
    folder: "from-neutral-800 to-neutral-900",
    flap: "bg-neutral-700/65",
    paperBack: "bg-neutral-500/60",
    paperFront: "bg-neutral-100",
    paperLine: "bg-neutral-300",
    paperBorder: "border-neutral-400",
    labelBg: "bg-white/15",
    folderBorder: "border-white/15",
  },
  yellow: {
    folder: "from-yellow-500 to-amber-500",
    flap: "bg-yellow-300/55",
    paperBack: "bg-yellow-100/65",
    paperFront: "bg-yellow-50",
    paperLine: "bg-yellow-400/45",
    paperBorder: "border-yellow-200",
    labelBg: "bg-amber-950/25",
    folderBorder: "border-white/30",
  },
  orange: {
    folder: "from-orange-500 to-orange-600",
    flap: "bg-orange-300/55",
    paperBack: "bg-orange-100/65",
    paperFront: "bg-orange-50",
    paperLine: "bg-orange-400/45",
    paperBorder: "border-orange-200",
    labelBg: "bg-orange-950/25",
    folderBorder: "border-white/30",
  },
  red: {
    folder: "from-red-500 to-red-600",
    flap: "bg-red-300/55",
    paperBack: "bg-red-100/65",
    paperFront: "bg-red-50",
    paperLine: "bg-red-400/45",
    paperBorder: "border-red-200",
    labelBg: "bg-red-950/25",
    folderBorder: "border-white/30",
  },
  grey: {
    folder: "from-gray-500 to-gray-600",
    flap: "bg-gray-300/55",
    paperBack: "bg-gray-200/65",
    paperFront: "bg-gray-100",
    paperLine: "bg-gray-400/45",
    paperBorder: "border-gray-300",
    labelBg: "bg-gray-900/25",
    folderBorder: "border-white/35",
  },
};

const spring = { type: "spring", stiffness: 300, damping: 22 } as const;

export const Folder = ({
  color = "blue",
  size = "lg",
  label,
  value,
  valueTitle,
  footer,
  fullWidth = false,
  className,
}: FolderProps) => {
  const c = colorMap[color];
  const s = sizeMap[size];

  if (fullWidth) {
    return (
      <motion.div
        aria-label={label ?? "Folder"}
        initial="rest"
        whileHover="hover"
        whileTap="hover"
        animate="rest"
        variants={{ rest: {}, hover: {} }}
        className={cn(
          "relative h-36 sm:h-40 w-full min-w-0 cursor-pointer overflow-hidden rounded-[22px] sm:rounded-[26px] border-t-2 bg-linear-to-b shadow-sm",
          c.folder,
          c.folderBorder,
          className
        )}
      >
        {/* Papers */}
        <div className="absolute inset-x-4 sm:inset-x-6 top-3 sm:top-3.5 z-10">
          {/* Back paper — fans right */}
          <motion.div
            variants={{
              rest: { rotate: 3, y: 0, transition: spring },
              hover: { rotate: 5, y: -5, transition: spring },
            }}
            style={{ originY: 1 }}
            className={cn(
              "absolute inset-x-0 top-1.5 h-24 rounded-2xl",
              c.paperBack
            )}
          />
          {/* Back paper — fans left */}
          <motion.div
            variants={{
              rest: { rotate: -3, y: 0, transition: spring },
              hover: { rotate: -5, y: -5, transition: spring },
            }}
            style={{ originY: 1 }}
            className={cn(
              "absolute inset-x-0 top-1.5 h-24 rounded-2xl",
              c.paperBack
            )}
          />
          {/* Front paper — lifts straight up */}
          <motion.div
            variants={{
              rest: { y: 0, transition: spring },
              hover: { y: -4, transition: spring },
            }}
            className={cn(
              "absolute inset-x-0 top-0 h-24 rounded-xl border-t",
              c.paperFront,
              c.paperBorder
            )}
          >
            <div className="space-y-1.5 px-3.5 pt-3">
              <div className={cn("h-1 w-3/4 rounded-full", c.paperLine)} />
              <div className={cn("h-1 w-1/2 rounded-full", c.paperLine)} />
              <div className={cn("h-1 w-2/3 rounded-full", c.paperLine)} />
            </div>
          </motion.div>
        </div>

        {/* Front flap */}
        <div className="absolute right-0 bottom-0 left-0 z-20">
          <div className="flex items-end">
            <div className={cn("h-4 w-20 sm:w-28 rounded-tl-lg backdrop-blur-sm", c.flap)} />
            <div className={cn("h-4 w-3 rounded-tr-[18px] backdrop-blur-sm", c.flap)} />
            <div
              className={cn(
                "h-3 w-3 mask-[radial-gradient(200%_200%_at_100%_0%,transparent_50%,black_50%)]",
                c.flap
              )}
            />
          </div>
          <div
            className={cn(
              "flex min-h-[78px] sm:min-h-[86px] flex-col justify-between rounded-tr-xl px-3 pt-2.5 pb-3 sm:px-4 sm:pt-3 sm:pb-3.5 backdrop-blur-md",
              c.flap
            )}
          >
            {label && (
              <span
                className={cn(
                  "inline-flex w-fit max-w-full truncate rounded-full px-1.5 py-0.5 text-[10px] sm:px-2 sm:text-[11px] font-medium text-white",
                  c.labelBg
                )}
              >
                {label}
              </span>
            )}
            <div className="space-y-1 pt-0.5 sm:space-y-1.5 sm:pt-1">
              {value !== undefined && (
                <p
                  title={valueTitle}
                  className="truncate text-base min-[420px]:text-lg sm:text-2xl font-bold leading-none tracking-tight text-white tabular-nums drop-shadow-xs"
                >
                  {value}
                </p>
              )}
              {footer}
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      aria-label="Folder"
      initial="rest"
      whileHover="hover"
      animate="rest"
      variants={{ rest: {}, hover: {} }}
      className={cn(
        "relative min-w-0 cursor-pointer overflow-hidden border-t-2 bg-linear-to-b",
        s.container,
        c.folder,
        c.folderBorder,
        className
      )}
    >
      {/* Front flap */}
      <div className="absolute right-0 bottom-0 left-0 z-20">
        <div className="flex items-end">
          <div className={cn(s.tabLeft, "backdrop-blur-sm", c.flap)} />
          <div className={cn(s.tabRight, "backdrop-blur-sm", c.flap)} />
          <div
            className={cn(
              s.tabBridge,
              "mask-[radial-gradient(200%_200%_at_100%_0%,transparent_50%,black_50%)]",
              c.flap
            )}
          />
        </div>
        <div
          className={cn(s.flapBody, "rounded-tr-xl backdrop-blur-sm", c.flap)}
        />
      </div>

      {/* Papers */}
      <div className={cn("absolute z-10", s.papers)}>
        {/* Back paper — fans right */}
        <motion.div
          variants={{
            rest: { rotate: 4, y: 0, transition: spring },
            hover: { rotate: 6, y: s.hoverBackY, transition: spring },
          }}
          style={{ originY: 1 }}
          className={cn(
            "absolute inset-x-0 rounded-2xl",
            s.paperOffset,
            s.paperH,
            c.paperBack
          )}
        />
        {/* Back paper — fans left */}
        <motion.div
          variants={{
            rest: { rotate: -4, y: 0, transition: spring },
            hover: { rotate: -6, y: s.hoverBackY, transition: spring },
          }}
          style={{ originY: 1 }}
          className={cn(
            "absolute inset-x-0 rounded-2xl",
            s.paperOffset,
            s.paperH,
            c.paperBack
          )}
        />
        {/* Front paper — lifts straight up */}
        <motion.div
          variants={{
            rest: { y: 0, transition: spring },
            hover: { y: s.hoverY, transition: spring },
          }}
          className={cn(
            "absolute inset-x-0 top-0 rounded-xl border-t",
            s.paperH,
            c.paperFront,
            c.paperBorder
          )}
        >
          <div className={s.paperContent}>
            <div className={cn("h-1 w-3/4 rounded-full", c.paperLine)} />
            <div className={cn("h-1 w-1/2 rounded-full", c.paperLine)} />
            <div className={cn("h-1 w-2/3 rounded-full", c.paperLine)} />
          </div>
        </motion.div>
      </div>

      {/* Label */}
      {label && (
        <div className={cn("absolute z-20 rounded-full", s.label, c.labelBg)}>
          <span className="font-medium text-white">{label}</span>
        </div>
      )}
    </motion.div>
  );
};

export default Folder;
