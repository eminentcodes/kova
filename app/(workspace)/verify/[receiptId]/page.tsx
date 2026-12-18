import Verify from "@/components/workspace/Verify";

export const metadata = { title: "Verify receipt" };

export default async function Page({ params }: { params: Promise<{ receiptId: string }> }) {
  const { receiptId } = await params;
  return <Verify key={receiptId} initialReceiptId={receiptId} />;
}
