import { Dashboard } from "@/components/dashboard";
import { notFound } from "next/navigation";
export function generateStaticParams(){return ["overview","results","content","fixes","comments","websites","team"].map(section=>({section}))}
export default async function Page({params}){const {section}=await params;if(!["overview","results","content","fixes","comments","websites","team"].includes(section))notFound();return <Dashboard section={section}/>}
