"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const BOTTOM_STACK_ID = "game-bottom-stack";

/**
 * One place at the bottom of the screen for transient notices (turn banner,
 * open decisions). They stack above the events dock instead of overlapping
 * each other; the chat button keeps the right corner.
 */
export function BottomStack() {
  return (
    <div
      className="pointer-events-none fixed inset-x-3 bottom-[calc(var(--dock-h,0px)+0.75rem)] z-40 mx-auto flex max-w-md flex-col-reverse items-stretch gap-2 pr-14 sm:pr-0"
      id={BOTTOM_STACK_ID}
    />
  );
}

// The stack mounts in the same commit as its items: check again after a frame.
function subscribeNextFrame(callback: () => void) {
  const frame = requestAnimationFrame(callback);
  return () => cancelAnimationFrame(frame);
}

export function BottomStackItem({ children }: { children: ReactNode }) {
  const target = useSyncExternalStore(
    subscribeNextFrame,
    () => document.getElementById(BOTTOM_STACK_ID),
    () => null,
  );
  if (!target) return null;
  return createPortal(<div className="pointer-events-auto">{children}</div>, target);
}

/** Publishes the dock's height so fixed elements can sit above it. */
export function useDockHeightVariable(element: HTMLElement | null) {
  useEffect(() => {
    const root = document.documentElement;
    if (!element) {
      root.style.removeProperty("--dock-h");
      return;
    }
    const update = () => root.style.setProperty("--dock-h", `${Math.round(element.getBoundingClientRect().height)}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--dock-h");
    };
  }, [element]);
}
