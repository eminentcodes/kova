import Pay from "@/components/workspace/Pay";
export const metadata = { title:"Customer checkout" };
export default async function Page({params}:{params:Promise<{id:string}>}) {const {id}=await params;return <Pay key={id} id={id}/>;}
