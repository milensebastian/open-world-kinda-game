import {roofSite,roofHeight} from './terraces'
import {countryPlaces} from './countryPlan'
import {streetBend,creekZ,arrivalClearing,lanes,paths,shoreDistance,terrainHeight,nearTrail,seaLevel} from './geography'

export type Footprint={x:number;z:number;w:number;d:number}
export const houses=[
 [-8,-9,6,9,5],[7,-10,6,12,5],[-9,9,6,10,5],[9,9,5,9,5],
 [24,-6,8,14,5],[31,7,6,22,6],[-7,27,6,18,7],[7,29,7,10,7],
 [-6,-29,7,12,6],[6,-29,6,11,6],[-29,-7,5,8,5],
 [-8,-16,7,14,7],[8,-17,7,23,7],[-16,-10,7,19,7],[15,-10,7,12,7],
 [-16,10,6,12,7],[17,10,7,14,7],[9,18,7,9,7],[-9,18,7,13,7],
 [24,11,6,22,7],[-17,-18,7,24,7]
]
export const countryHomes:{x:number;z:number;angle:number;place:number}[]=[]
// Each village has a different street frontage, yard depth and building mix.
countryPlaces.forEach((place,index)=>{
 for(let j=0;j<66&&countryHomes.filter(h=>h.place===index).length<13+(index%3);j++){
   const a=j*2.399+index*.71,r=9+(j%5)*4.4
   const x=place.x+Math.cos(a)*r,z=place.z+Math.sin(a)*r
   const w=4.3+(j%3)*.8,d=4.2+(j%2)*1.2,angle=Math.atan2(place.x-x,place.z-z)+(z>=0?Math.PI:0)
   const bw=Math.abs(Math.cos(angle))*w+Math.abs(Math.sin(angle))*d
   const bd=Math.abs(Math.sin(angle))*w+Math.abs(Math.cos(angle))*d
   if(nearTrail(x,z,Math.hypot(bw,bd)/2+1.8)||shoreDistance(x,z)<10||terrainHeight(x,z)<seaLevel+2.8)continue
   if(houses.some(([hx,hz,hw,,hd,a=0])=>{
     const c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
     return Math.abs(hx-x)<(hw*c+hd*s+bw)/2+2&&Math.abs(hz-z)<(hd*c+hw*s+bd)/2+2
   }))continue
   const ground=terrainHeight(x,z)
   if([-1,1].some(i=>[-1,1].some(k=>Math.abs(terrainHeight(x+i*bw/2,z+k*bd/2)-ground)>1)))continue
   houses.push([x,z,w,3.3+(j%3)*.85,d,angle])
   countryHomes.push({x,z,angle,place:index})
 }
})
// Infill on the level town terrace. Keep the park, mill and landmark
// squares open, with room between the shopfronts and every path.
export const firstNewShop=houses.length
const shopSites=[
 [40.5,-6.8],[51,-6.8],[29.2,-16.9],[-29.2,-16.9],[17.4,17.3],[-29.2,17.3],
 [-17.4,-27.8],[5.6,-39],[11.5,-39],[26,-39],[-5.6,39],[-11.5,39],[-17.4,39],
 [5.6,-49],[11.5,-49],[17.4,-49],[-20,-49],[-5.6,49],[-11.5,49],[17.4,49],
 [-17.4,49],[14.5,-28.8],[-17.4,29.4],[-2,-49]
]
shopSites.forEach(([x,z],i)=>houses.push([x,z,4.8,roofSite(x,z)?roofHeight:[8.6,11,7.2,13.4,9.2,15.2][i%6],4.1]))
// Keep the building, storefront, collision box and signage on one bearing.
export function frontageYaw(x:number,z:number,angle?:number){
  const face=z>0?Math.PI:0
  if(angle!==undefined)return angle+face
  if(x===40.5||x===51)return x===51?-Math.PI/2:Math.PI/2
  if(Math.abs(z)===39)return face+Math.PI
  if(Math.abs(z)===17.3||Math.abs(z)===16.9)return face+Math.PI
  if(Math.abs(x)>12&&Math.abs(x)<23&&Math.abs(z)<=11){
    const a=Math.abs(x)
    return face-Math.sign(x)*.38*(streetBend(a+1)-streetBend(a-1))/2
  }
  return face
}
export const benches=[[-5,3],[5,-3],[-26,-3],[3,-24]]
export const lamps=[[-5,-4],[5,4],[4,-6],[-5,5],[-25.43,4.39],[4,26]]

// Reserve swept road widths and the actual footprints before placing vegetation.
export function plantingPlan(){
 const trunks:{x:number;z:number;r:number}[]=[]
 const cells=new Map<string,Footprint[]>()
 const key=(x:number,z:number)=>Math.floor(x/5)+','+Math.floor(z/5)
 function reserve(x:number,z:number,w:number,d:number){
   const shape={x,z,w,d}
   for(let i=Math.floor((x-w/2)/5);i<=Math.floor((x+w/2)/5);i++)
     for(let j=Math.floor((z-d/2)/5);j<=Math.floor((z+d/2)/5);j++){
       const k=i+','+j;if(!cells.has(k))cells.set(k,[]);cells.get(k)!.push(shape)
     }
 }
 reserve(10,-52.5,21,4.6)
 reserve(1.8,-49,2.9,6)
 reserve(16.5,0,7.5,10)
 reserve(-16.5,3.5,7.5,3)
 houses.forEach(([x,z,w,,d,angle])=>{
 const a=frontageYaw(x,z,angle)
 const c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
 reserve(x,z,w*c+d*s+2.4,d*c+w*s+3.4)
})
 benches.forEach(([x,z])=>reserve(x,z,2.4,1.3));lamps.forEach(([x,z])=>reserve(x,z,.8,.8))
 for(const [x,z,w,d] of [[-27,9.7,7.8,7.8],[-27,5.4,5.9,2.4],[-6.7,-5.5,4,2.4],[29.4,-5.8,3.1,4.2],[-6,-24.3,8,3.2],[24,-26,7,7],[-24,23,6,3],[37,24,4,4],[-6,-12,3,3],[42,-31,5,5],[-28,4,5,1],[10,-22,5,1],[23,-9,5,1]])reserve(x,z,w,d)
 for(const path of [...paths,...lanes])for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[xx,zz]=path[i],width=lanes.includes(path)?6.2:2.4,n=Math.ceil(Math.hypot(xx-x,zz-z))
   for(let j=0;j<=n;j++)reserve(x+(xx-x)*j/n,z+(zz-z)*j/n,width,width)
 }
 function free(x:number,z:number,r:number){
   if(x<-33&&Math.abs(z-creekZ(x))<4.15+r)return false
   if(Math.hypot(x,z)<10.9+r||shoreDistance(x,z)<4+r||terrainHeight(x,z)<seaLevel+.3)return false
   for(let i=x-r;i<x+r+5;i+=5)for(let j=z-r;j<z+r+5;j+=5){
     if(cells.get(key(i,j))?.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r))return false
   }
   return true
 }
 return {free,reserve,trunks,tree(x:number,z:number,r:number){
   if(arrivalClearing(x,z)||!free(x,z,r)||Math.hypot(terrainHeight(x+.5,z)-terrainHeight(x-.5,z),terrainHeight(x,z+.5)-terrainHeight(x,z-.5))>.78)return false
   trunks.push({x,z,r:Math.min(.42,r*.18)});reserve(x,z,2*r,2*r);return true
 }}
}
