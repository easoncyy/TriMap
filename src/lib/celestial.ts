export type Direction={x:number;y:number;z:number};
export type XY={x:number;y:number};
export function unit(x:number,y:number,z:number):Direction{
 const d=Math.hypot(x,y,z)||1;
 return {x:x/d,y:y/d,z:z/d};
}
// Inverse stereographic projection. North is at negative screen y.
export function lift(x:number,y:number):Direction{
 const r=x*x+y*y,d=1+r;
 return {x:2*x/d,y:2*y/d,z:(1-r)/d};
}
export function aim(v:Direction){
 return {x:Math.atan2(v.x,v.z),y:Math.asin(Math.max(-1,Math.min(1,v.y)))};
}
export function camera(yaw:number,pitch:number){
 const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
 return (v:Direction)=>{
  const z=b*v.x+a*v.z;
  return {x:a*v.x-b*v.z,y:c*v.y-d*z,z:d*v.y+c*z};
 };
}
export function project(v:Direction,scale:number,cx:number,cy:number){
 const f=scale/Math.max(1e-8,1+v.z);
 return {x:cx+f*v.x,y:cy+f*v.y};
}
export function arc(a:Direction,b:Direction,t:number){
 return unit(a.x*(1-t)+b.x*t,a.y*(1-t)+b.y*t,a.z*(1-t)+b.z*t);
}
export function skyHash(id:string){
 let n=2166136261;
 for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619);
 n=Math.imul(n^(n>>>16),0x7feb352d);
 return ((n^(n>>>15))>>>0)/4294967296;
}
