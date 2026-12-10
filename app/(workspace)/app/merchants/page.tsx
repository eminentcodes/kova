import { redirect } from "next/navigation";
export default async function Page({searchParams}:{searchParams:Promise<{panel?:string}>}) {
  const {panel}=await searchParams;
  redirect(panel==="find" || panel==="register" ? `/app/profile?panel=${panel}` : "/app/profile");
}
