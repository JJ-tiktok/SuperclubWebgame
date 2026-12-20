import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isDevEnvironment } from "@/lib/dev/dev-tools";

/** Test pages exist only in local development; in production they answer 404. */
export function DevOnlyLayout({ children }: { children: ReactNode }) {
  if (!isDevEnvironment()) {
    notFound();
  }
  return children;
}
