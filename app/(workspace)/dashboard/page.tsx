import { redirect } from "next/navigation";
import Home from "@/components/workspace/Home";
import { getSessionUser } from "@/lib/auth";

export const metadata = { title: "Dashboard" };

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return <Home initialUser={user} />;
}
