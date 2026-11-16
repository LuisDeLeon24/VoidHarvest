import type { ReactNode } from "react";
import { ToolNav } from "@/components/tool-nav";

export default function ToolsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ToolNav />
      {children}
    </>
  );
}
