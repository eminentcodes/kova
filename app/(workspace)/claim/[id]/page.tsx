import Claim from "@/components/workspace/Claim";
export const metadata={title:"Claim link"};
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;return <Claim key={id} id={id}/>;}
