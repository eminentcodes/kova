import { redirect } from "next/navigation";
import WhatsAppDesk from "@/components/workspace/WhatsAppDesk";
import { getSessionUser } from "@/lib/auth";

export const metadata = { title: "WhatsApp" };

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return <WhatsAppDesk initialUser={user} />;
}
