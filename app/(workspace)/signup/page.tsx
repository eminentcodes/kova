import { redirect } from "next/navigation";
import AuthForm from "@/components/workspace/Auth";
import { getSessionUser } from "@/lib/auth";

export const metadata = { title: "Create account" };

export default async function Page() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  return <AuthForm mode="signup" />;
}
