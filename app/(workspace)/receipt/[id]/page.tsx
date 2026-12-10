import ReceiptView from "@/components/workspace/ReceiptView";
export const metadata={title:"Receipt"};
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{by?:string;fx?:string}>}){const [{id},search]=await Promise.all([params,searchParams]);return <ReceiptView key={id} id={id} byOrder={search.by==="order"} fx={search.fx}/>;}
