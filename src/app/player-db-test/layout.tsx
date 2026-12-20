import type { ReactNode } from "react";
import { DevOnlyLayout } from "@/lib/dev/dev-only-layout";

export default function Layout({ children }: { children: ReactNode }) {
  return <DevOnlyLayout>{children}</DevOnlyLayout>;
}
