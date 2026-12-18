import ReceiptView from "@/components/workspace/ReceiptView";

export const metadata = { title: "Receipt" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReceiptView key={id} id={id} />;
}
