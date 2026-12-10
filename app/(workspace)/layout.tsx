import type { Metadata } from "next";
import WorkspaceShell from "@/components/workspace/Shell";
import "./workspace.css";
import "./controls.css";
import "./desk.css";

export const metadata: Metadata = { title: { default: "Payment desk · Kova", template: "%s · Kova" }, referrer: "no-referrer", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
