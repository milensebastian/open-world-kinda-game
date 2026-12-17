import {streets} from '../src/streets'
import {townStreets} from '../src/geography'
import {houses,countryHomes,firstNewShop,plantingPlan} from '../src/planting'
import {countryPlaces} from '../src/countryPlan'
import {stops,terrainHeight,seaLevel,villageRise} from '../src/geography'
import {person,loadPeople} from '../src/characterArt'
import {city,loadCity} from '../src/city'
import {residents} from '../src/residents'
import * as T from 'three'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

console.log(houses.length,'buildings by district',countryPlaces.map((_,i)=>countryHomes.filter(h=>h.place===i).length))
for(const [x,z] of stops)assert(terrainHeight(x,z)>seaLevel)
for(const [x,z] of houses)assert(terrainHeight(x,z)>seaLevel)
assert.equal(villageRise(16,0),villageRise(16,4))
globalThis.self=globalThis
globalThis.createImageBitmap=async blob=>({width:1,height:1})
globalThis.ProgressEvent=class {}
const nativeFetch=globalThis.fetch
globalThis.fetch=async req=>req.url?.startsWith('http://local/')?new Response(await readFile('public/'+req.url.slice(13))):nativeFetch(req)
T.DefaultLoadingManager.setURLModifier(url=>url.startsWith('/')?'http://local'+url:url)
await loadCity()
const scene=new T.Scene(),lots=[]
city(scene,lots)
assert.equal(lots.length,houses.length+3+houses.filter((house,i)=>house[5]===undefined&&i%4===2).length)
for(const [i,[x,cz]] of stops.entries()){
 const z=cz+(i===0?5.7:i>=8?0:2.8)
 assert(Math.hypot(x,z)>2.6)
 assert(!lots.some(b=>Math.abs(x-b.x)<b.w/2+.33&&Math.abs(z-b.z)<b.d/2+.33))
}
// Exercise prop placement and actual collision bounds without a browser.
assert.equal(houses.length-firstNewShop,24)
for(const [x,z,w,,d] of houses.slice(firstNewShop)){
 for(const road of townStreets)for(let i=1;i<road.length;i++){
   const [a,b]=road[i-1],[c,e]=road[i]
   for(let j=0;j<=100;j++){
     assert(Math.abs(x-a-(c-a)*j/100)>w/2+1.76||Math.abs(z-b-(e-b)*j/100)>d/2+1.76)
   }
 }
}
const labels=[]
const context=new Proxy({fillText:s=>labels.push(s)},{get:(o,k)=>o[k]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>context})}
const originalLots=lots.length
streets(scene,lots,plantingPlan())
delete globalThis.document
assert(labels.includes('MOSSWOOD')&&labels.includes('CEDAR COFFEE'))
assert(lots.length>originalLots+30)
console.log('Town checks passed',labels.length,'sign faces',lots.length-originalLots,'props')
await loadPeople()
const town=residents(scene,lots)
console.log(town.roster.length,'residents')
assert.equal(town.roster.length,38)
const looks=new Set(town.roster.map(({profile:p})=>[p.model,p.haircut,p.hair,p.top].join('/')))
assert.equal(looks.size,town.roster.length)
console.log('Distinct NPC looks:',looks.size)
for(let role=0;role<=town.roster.length;role++){
 const actor=person(role)
 for(const action of ['idle','walk','run','jump','takeoff','sit','talk','sweep','work','ride','wave','swim']){
   for(let i=0;i<24;i++)actor.animate(action,i*.3,3,i*.04,.04,.2,1)
   actor.root.updateMatrixWorld(true)
   actor.root.traverse(o=>{
      if(o.isBone)assert(o.matrixWorld.elements.every(Number.isFinite))
      if(o.isSkinnedMesh){
        o.skeleton.update()
        assert(o.skeleton.boneMatrices.every(Number.isFinite))
      }
   })
   if(action==='ride'&&[7,10].includes(role)){
     const wrist=actor.root.getObjectByName('J_Bip_R_Hand').getWorldPosition(new T.Vector3())
     assert(wrist.distanceTo(new T.Vector3(-.228,1.095,.335).multiplyScalar(actor.root.scale.x))<.09)
   }
   if(role<4&&['idle','ride'].includes(action)){
     const point=name=>actor.root.getObjectByName('J_Bip_R_'+name).getWorldPosition(new T.Vector3()).toArray().map(x=>x.toFixed(2))
     console.log(role,action,point('Hand'),point('Foot'))
   }
 }
}
// The captured head turns during a stationary idle and running leans into +Z.
for(const role of [0,1,2,3,12]){
 const actor=person(role)
 const bone=name=>actor.root.getObjectByName('J_Bip_C_'+name)
 const head=bone('Head')
 const yaw=[]
 const rest=bone("Chest").position.z
 let lean=0
 for(let i=0;i<480;i++){
   actor.animate('idle',0,0,i/60,1/60)
   yaw.push(head.rotation.y)
 }
 assert(Math.max(...yaw)-Math.min(...yaw)>.25)
 for(let i=0;i<120;i++){
   actor.animate('run',0,4.65,i/60,1/60)
   if(i>=60)lean+=bone('Chest').getWorldPosition(new T.Vector3()).z-bone('Spine').getWorldPosition(new T.Vector3()).z
 }
 console.log({role,rest,lean:lean/60})
 assert(lean/60+rest*actor.root.scale.x>.002,'Running should lean forward')
}
console.log('All poses passed')

// Verify stride timing against displacement, not just finite bone matrices.
import {stepJump,approachVelocity} from '../src/motion'
import {ridingState} from '../src/cycleRide'
for(const fps of [30,60,120]){
 const dt=1/fps
 let y=0,v=3.45,apex=0,duration=0
 do {
   const step=stepJump(y,v,dt,0)
   y=step.height;v=step.velocity;apex=Math.max(apex,y);duration+=dt
 }while(y>0&&duration<2)
 assert(Math.abs(apex-3.45**2/19.62)<.003)
 assert(Math.abs(duration-6.9/9.81)<dt+.001)
 const vel=new T.Vector2()
 approachVelocity(vel,4,4,dt,false,false)
 assert(vel.length()<=7.81*dt)
 vel.set(4.65,0)
 approachVelocity(vel,-4,0,dt,true,false)
 assert(vel.x>4.55)
 const bike=ridingState()
 for(let i=0;i<2*fps;i++)bike.tick(dt,true,false,false,true)
 const before=bike.speed
 bike.tick(dt,false,false,false,false)
 assert(bike.speed<before&&bike.speed>before-.2)
 for(let i=0;i<2*fps;i++)bike.tick(dt,false,true,false,false)
 assert.equal(bike.speed,0)
 for(const speed of [1.24,1.68,4.65]){
   const {root,animate}=person(0)
   const foot=root.getObjectByName('J_Bip_R_Foot')
   const point=new T.Vector3()
   const stationary=[]
   let last=0,air=0,contacts=0
   for(let i=0;i<fps*3;i++){
     root.position.z+=speed*dt
     animate(speed>2?'run':'walk',0,speed,i*dt,dt)
     foot.getWorldPosition(point)
     if(i>fps){
       if(point.y<.14){
         stationary.push(Math.abs(point.z-last)/dt)
         contacts++
       }
       if(point.y>.2)air++
     }
     last=point.z
   }
   stationary.sort((a,b)=>a-b)
   const slip=stationary[Math.floor(stationary.length/2)]
   console.log({fps,speed,apex,slip,contacts,air})
   assert(contacts>fps*.2&&air>fps*.1&&slip<.08)
 }
}

import {bridges,bridgeRail,creekZ,waterLevel,walkHeight,groundOffset,paths} from '../src/geography'
import {onWater,toPlan,normalAt,transport,radius} from '../src/planet'
import {creek} from '../src/creek'
const streamScene=new T.Scene()
creek(streamScene)
for(const b of bridges){
 const cross=paths.flat().filter(([x,z])=>Math.abs(x-b.x)<2&&Math.abs(z-b.z)<b.half+.001)
 assert(cross.length>=12&&cross.every(([x])=>Math.abs(x-b.x)<.01))
 for(const side of [-1,1]){
   const edge=b.x+side*(b.width/2+.05)
   assert(onWater(edge,b.z))
   assert(bridgeRail(b.x+side*(b.width/2-.14),b.z,.33))
   assert(terrainHeight(edge,creekZ(edge))<waterLevel(edge,b.z)-1)
 }
 for(const riding of [false,true])for(const sign of [-1,1]){
   const z=b.z-sign*(b.half+1.4),up=normalAt(b.x,z)
   const dir=new T.Vector3(0,0,sign).projectOnPlane(up).normalize()
   const pos=new T.Vector3(),q=new T.Quaternion(),next=new T.Vector3()
   let y=walkHeight(b.x,z)+groundOffset(b.x,z)
   for(let frame=0;frame<900;frame++){
     next.copy(up).multiplyScalar(radius+y).addScaledVector(dir,(riding?7:1.68)/60).normalize()
     transport(dir,up,next,q);up.copy(next);toPlan(next,pos)
     assert(!bridgeRail(pos.x,pos.z,riding?.45:.33)&&!onWater(pos.x,pos.z))
     const floor=walkHeight(pos.x,pos.z)+groundOffset(pos.x,pos.z)
     assert(Math.abs(floor-y)<.06)
     y=floor
     if((pos.z-b.z)*sign>b.half+.6)break
   }
   assert((pos.z-b.z)*sign>b.half+.6)
 }
}
console.log('Creek, walking and cycling checks passed')

import {countryRoutes} from '../src/countryPlan'
import {shoreDistance} from '../src/geography'
for(const road of paths.slice(-countryRoutes.length)){
 for(let i=1;i<road.length;i++){
   const [x,z]=road[i], [ax,az]=road[i-1]
   const len=Math.hypot(x-ax,z-az)
   for(const side of [-1,0,1]){
     const xx=x+side*1.81*(z-az)/len,zz=z-side*1.81*(x-ax)/len
     assert(shoreDistance(xx,zz)>5,'Road shoulder too close to sea')
     assert(!onWater(xx,zz),'Road meets water outside a bridge')
   }
 }
}
console.log('Coastal road and shoulder checks passed')
