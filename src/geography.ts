import {countryPlaces,countryRoutes,lakes,creekZ,mosswood} from './countryPlan'
export type Point = [number, number]
export const marketRow:Point=[10,-44]
export const stops:Point[]=[[0,0],[27,0],[0,27],[0,-27],[-27,0],[-24,24],[24,-24],[42,-31],...countryPlaces.map(({x,z}):Point=>[x,z]),[mosswood.x,mosswood.z],marketRow]
export const seaLevel=-1.65
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
export function shoreRadius(angle:number){
  return 3*(58+4.4*Math.cos(2*angle-.3)+4*Math.sin(3*angle+.7)+2.4*Math.sin(5*angle-1)+1.1*Math.cos(9*angle))
}
export function shoreDistance(x:number,z:number){return shoreRadius(Math.atan2(z,x))-Math.hypot(x,z)}
export {creekZ}
export function creekLevel(x:number){
  return seaLevel+(1.45-seaLevel)*smooth(-177,-154,x)
}
export function waterLevel(x:number,z:number){
  return x<-33&&Math.abs(z-creekZ(x))<4.2?creekLevel(x):seaLevel
}
// Keep the urban grid on a common grade, easing into the island hills.
export function villageRise(x:number,z:number){
  return 2.4*smooth(5,16,shoreDistance(x,z))
}
// Bend each avenue between the crossing and the outer junction.
export function streetBend(distance:number){
  const t=smooth(11,21,distance)-smooth(21,32,distance)
  return t*.71
}
export function terrainHeight(x:number,z:number){
  const r=Math.hypot(x,z),a=Math.atan2(z,x),shore=shoreRadius(a)-r
  const hills=smooth(37,58,r)*(2.3+1.1*Math.sin(x*.15)+1.5*Math.cos(z*.17))
  const cliff=smooth(-.1,.85,Math.sin(a*3+.8))*2.8
  const hill=(cx:number,cz:number,rx:number,rz:number)=>Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2))
  let countryside=3.2+1.3*Math.sin(x*.031)*Math.cos(z*.027)
    +13*hill(-102,-94,24,37)+9*hill(-98,116,30,20)+11*hill(139,101,26,36)
    -2.6*hill(-65,67,18,40)
  const terraces=hill(28,125,31,28)+hill(-37,-135,25,26)
  countryside+=terraces*(.75+.65*Math.sin(z*.18))
  // Level each village into a gentle terrace while preserving the surrounding hills.
  for(const place of countryPlaces){
    const blend=1-smooth(11,26,Math.hypot(x-place.x,z-place.z))
    countryside=countryside*(1-blend)+3.6*blend
  }
  for(const lake of lakes){
    const edge=Math.hypot((x-lake.x)/lake.rx,(z-lake.z)/lake.rz)
    const shoreBlend=1-smooth(.72,1.35,edge)
    countryside=countryside*(1-shoreBlend)+(seaLevel-1.1)*shoreBlend
  }
  const outer=smooth(48,72,r)
  const top=(-.09+villageRise(x,z)+hills)*(1-outer)+countryside*outer+cliff*smooth(20,6,shore)
  // Ease the new commercial streets into the foothills at the town boundary.
  const terrace=Math.max(1-smooth(24,33,Math.abs(x)),smooth(31,40,x)*(1-smooth(21,30,Math.abs(z))))
  const grade=top+(2.31-top)*terrace*(1-smooth(53,62,r))
  // A low crest on the north approach, falling away before the library.
  const rise=1.22*(smooth(11,19,-z)-smooth(19,26,-z))*(1-smooth(2.7,4.6,Math.abs(x-streetBend(-z))))
  const land=grade+rise+(seaLevel-2.6-grade)*smooth(7,-3,shore)
  const channel=smooth(-33,-41,x)*(1-smooth(1.38,4.15,Math.abs(z-creekZ(x))))
  return land+(Math.min(land,creekLevel(x)-1.52)-land)*channel
}
export const bridgeX=-44
export const bridgeZ=creekZ(bridgeX)
export const bridges=[
  {x:-141,z:creekZ(-141),half:5,width:4.26},
  {x:bridgeX,z:bridgeZ,half:4.3,width:3.04}
]
export function bridgeAt(x:number,z:number){
  return bridges.find(b=>Math.abs(x-b.x)<=b.width/2&&Math.abs(z-b.z)<=b.half+1e-6)
}
export function bridgeRail(x:number,z:number,r:number){
  return bridges.some(b=>Math.abs(z-b.z)<b.half-.12+r&&Math.abs(Math.abs(x-b.x)-(b.width/2-.13))<r+.07)
}
export function walkHeight(x:number,z:number){
  const b=bridgeAt(x,z)
  if(!b)return terrainHeight(x,z)
  const t=(z-b.z+b.half)/(2*b.half)
  return terrainHeight(x,b.z-b.half)*(1-t)+terrainHeight(x,b.z+b.half)*t+.34*Math.sin(Math.PI*t)
}
// Straight village lanes feed meandering woodland tracks, with the creek
// crossing and the sand cove each accessible from two directions.
export const lanes:Point[][]=[
 [[0,0],[27,0],[36,0]],[[0,0],[-27,0],[-36,0]],[[0,0],[0,-27],[0,-36]],[[0,0],[0,27],[0,36]]
]
export const trails:Point[][]=[
 [[-27,0],[-23,4],[-20,12],[-23,18],[-24,24],[-16,25],[-12,22.5],[-4,22.5],[0,27]],
 [[27,0],[20,-1.4],[20,-8],[20,-17],[24,-24],[18,-25],[13,-23],[7,-23],[0,-27]],
 [[-35.65,0],[-38,0],[-40,-2],[-44,-7],[bridgeX,bridgeZ+4.3],[bridgeX,bridgeZ-4.3],[-44,-21],[-40,-24],[-30,-30],[-19,-32],[-14,-37],[-6,-38],[-2,-39],[0,-38],[0,-35.65]],
 [[0,35.65],[0,38],[2,39],[7,38],[16,35],[21,29],[27,22],[35,18],[39,10],[40,3],[38,0],[35.65,0]],
 [[-24,24],[-31,28],[-39,24],[-41,17],[-39,8],[-39,3],[-38,0],[-35.65,0]],
 [[24,-24],[30,-27],[36,-31],[41,-32],[45,-32]],
 [[16,35],[20,39],[23.5,41],[24.4,42]]
]
function sampleTrail(points:Point[]):Point[]{
 const out:Point[]=[]
 for(let i=0;i<points.length-1;i++){const a=points[Math.max(i-1,0)],b=points[i],c=points[i+1],d=points[Math.min(i+2,points.length-1)]
   for(let k=0;k<12;k++){const t=k/12,value=(j:number)=>.5*((2*b[j])+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(-a[j]+3*b[j]-3*c[j]+d[j])*t*t*t);out.push([value(0),value(1)])}
 }out.push(points[points.length-1]);return out
}
// Footpaths loop through the forest and return to the east road.
trails.push([[43,-36],[44,-44],[47,-50],[47,-56],[46,-63],[40,-68],[34,-62],[34,-54],[40,-49],[47,-50]],
 [[46,-63],[51,-70],[59,-67],[60,-59],[54,-55],[47,-56]],
 [[54,-55],[58,-50],[61,-46]])
export const townStreets:Point[][]=[
 [[-23,-34],[0,-34]], [[-24,-44],[0,-44],[21,-44]],
 [[-24,-34],[-24,-44]],[[20,-34],[20,-44]],
 [[-30,34],[0,34]], [[-27,44],[0,44],[19,44]],
 [[-26,34],[-26,44]],[[18,34],[18,44]],
 [[35,-20],[46,-20],[46,4]],[[35,16],[47,16],[47,5]],
 [[-34,-23.6],[-13,-23.6],[0,-22.4],[20,-22.4]],[[0,-34],[19,-34],[35,-34]],
 [[-34,-23.6],[-34,0],[-34,18]],[[35,-34],[35,0],[36.5,4],[36.5,11],[35,23]],
 [[0,23.35],[19,23.35],[35,23]],[[0,34.5],[16,34.5],[28,31],[35,23]],
 [[20,-22.4],[20,-34]],[[13,23.35],[13,34.5]]
]
trails.push(...townStreets,...countryRoutes)
export const paths=trails.map(path=>townStreets.includes(path)?path:sampleTrail(path))
// Index sampled trail segments so countryside placement stays local.
const pathCells=new Map<string,Point[][]>()
for(const path of paths)for(let i=1;i<path.length;i++){
 const a=path[i-1],b=path[i]
 for(let x=Math.floor(Math.min(a[0],b[0])/8)-1;x<=Math.floor(Math.max(a[0],b[0])/8)+1;x++)
 for(let z=Math.floor(Math.min(a[1],b[1])/8)-1;z<=Math.floor(Math.max(a[1],b[1])/8)+1;z++){
   const key=x+','+z;if(!pathCells.has(key))pathCells.set(key,[]);pathCells.get(key)!.push([a,b])
 }
}
export function nearTrail(x:number,z:number,clearance:number){
 return (pathCells.get(Math.floor(x/8)+','+Math.floor(z/8))??[]).some(([a,b])=>{
   const dx=b[0]-a[0],dz=b[1]-a[1],length=dx*dx+dz*dz
   const t=length?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/length)):0
   return (x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2<clearance**2
 })
}

export function arrivalClearing(x:number,z:number){
  return stops.some(([sx,sz])=>Math.abs(x-sx)<3.3&&z>sz-3&&z<sz+13)
}

export function groundOffset(x:number,z:number){
  if(bridgeAt(x,z))return .11
  const r=Math.hypot(x,z)
  if(r<10.22)return .215
  const a=Math.max(Math.abs(x),Math.abs(z)),taper=1-smooth(30,36,a)
  const alongX=Math.abs(x)>Math.abs(z),lateral=alongX?z:x
  const bay=alongX&&(x>0||lateral>0)?1-smooth(2.3,3.55,Math.abs(a-16.5)):0
  const edge=1.06+1.51*taper+1.8*bay
  const b=Math.abs(lateral-streetBend(a)*(alongX?.38:1))
  if(a<36&&b<edge+(1.04-.68*bay)*taper){
    const grade=b<edge?.174:.214
    return grade+(.019-grade)*smooth(34,36,a)
  }
  for(const b of bridges){
    if(Math.abs(x-b.x)<b.width/2)return .006+.104*(1-smooth(b.half,b.half+.65,Math.abs(z-b.z)))
  }
  return .006
}
