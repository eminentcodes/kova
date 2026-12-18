import { redirect } from "next/navigation";
import Withdraw from "@/components/workspace/Withdraw";
import { getSessionUser } from "@/lib/auth";

export const metadata = { title: "Withdraw" };

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "MERCHANT") redirect("/dashboard");
  return <Withdraw initialUser={user} />;
}
