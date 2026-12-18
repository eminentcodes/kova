import { redirect } from "next/navigation";
import AuthForm from "@/components/workspace/Auth";
import { getSessionUser } from "@/lib/auth";

export const metadata = { title: "Sign in" };

export default async function Page() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  return <AuthForm mode="login" />;
}
