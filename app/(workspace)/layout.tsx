import type { Metadata } from "next";
import WorkspaceShell from "@/components/workspace/Shell";
import { getSessionUser } from "@/lib/auth";
import "./workspace.css";
import "./controls.css";
import "./desk.css";
import "@/components/workspace/web2.css";

export const metadata: Metadata = { title: { default: "Payments · Kova", template: "%s · Kova" }, referrer: "no-referrer", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return <WorkspaceShell initialUser={user}>{children}</WorkspaceShell>;
}
