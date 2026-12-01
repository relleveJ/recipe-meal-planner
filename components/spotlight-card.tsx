"use client";

import { useRef } from "react";
import type { MouseEvent, ReactNode } from "react";
import { Card } from "@/components/ui/card";

type SpotlightCardProps = {
  children: ReactNode;
  className?: string;
};

/**
 * Card wrapper with a smooth cursor-following radial spotlight using CSS variables.
 * Updates DOM style directly on mouse move so there are zero React re-renders.
 */
export function SpotlightCard({ children, className = "" }: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  }

  return (
    <Card
      ref={cardRef}
      onMouseMove={handleMouseMove}
      className={`group/spot relative overflow-hidden ${className}`}
    >
      {/* Subtle Cursor Spotlight Overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/spot:opacity-100 motion-reduce:hidden"
        style={{
          background:
            "radial-gradient(320px circle at var(--spot-x, 50%) var(--spot-y, 50%), color-mix(in oklab, var(--primary) 13%, transparent), transparent 70%)",
        }}
      />
      <div className="relative z-10 flex flex-col justify-between h-full">{children}</div>
    </Card>
  );
}
