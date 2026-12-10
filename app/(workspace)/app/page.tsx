import { redirect } from "next/navigation";
import Home from "@/components/workspace/Home";
import { handlePattern } from "@/lib/workspace";

export default async function Page({searchParams}:{searchParams:Promise<{merchant?:string}>}) {
  const {merchant} = await searchParams;
  if (merchant && handlePattern.test(merchant)) redirect(`/app/checkout?merchant=${merchant}`);
  return <Home/>;
}
