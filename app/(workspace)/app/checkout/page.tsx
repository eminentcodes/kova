import Counter from "@/components/workspace/Counter";
import { handlePattern } from "@/lib/workspace";

export const metadata = { title: "Checkout" };
export default async function Page({ searchParams }: { searchParams: Promise<{ merchant?: string }> }) {
  const { merchant } = await searchParams;
  const handle = merchant && handlePattern.test(merchant) ? merchant : "";
  return <Counter key={handle} initialHandle={handle}/>;
}
