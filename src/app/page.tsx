import {mapKeys} from '@/lib/map-link';
import {redirect} from 'next/navigation';
import ObservatoryHome from '@/components/visual/ObservatoryHome';
import GalaxyGateway from '@/components/GalaxyGateway';

export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams;
 if(mapKeys.some(key=>params[key]!==undefined)){
  const query=new URLSearchParams();
  for(const [key,value] of Object.entries(params)){
   for(const item of Array.isArray(value)?value:value===undefined?[]:[value])query.append(key,item);
  }
  redirect('/map/?'+query);
 }
 return params.gateway==='classic'?<GalaxyGateway/>:<ObservatoryHome/>;
}
