import {botanicPark,parkFlowers} from '../src/botanicPark'
import {terraceFloor,terraceBlocked,terraceArea,roofSite,roofHeight} from '../src/terraces'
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
import {townHouse,villageHouse} from '../src/frontages'
import {frontageYaw} from '../src/planting'
// Inspect the painted box faces in local coordinates, before globe projection.
for(const [index,[x,z,w,h,d,a]] of houses.entries()){
  const yaw=frontageYaw(x,z,a),boxes=[]
  const frame=(_x,_y,_z,angle)=>(u,v,t,width,height,depth,color,shape=0,roll=0)=>{
    if(shape||roll)return
    const s=Math.round(Math.sin(angle-yaw))
    const center=s?[s*t,v,-s*u]:[u,v,t]
    const size=s?[depth,height,width]:[width,height,depth]
    for(const b of boxes){
      if(color===b.color)continue
      for(let axis=0;axis<3;axis++){
        const gap=Math.abs(center[axis]-b.center[axis])
        if(Math.abs(gap-Math.abs(size[axis]-b.size[axis])/2)>1e-6)continue
        if(center.every((n,k)=>k===axis||(size[k]+b.size[k])/2-Math.abs(n-b.center[k])>1e-5)){
          assert.fail('Coplanar painted faces on building '+index+' axis '+axis+' '+color+' / '+b.color)
        }
      }
    }
    boxes.push({center,size,color})
  }
  const build=a===undefined?townHouse:villageHouse
  build(frame,index,x,0,z,w,h,d,yaw,roofSite(x,z))
}
console.log('Building face overlap checks passed')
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
assert(labels.includes('SORA BAKERY')&&labels.includes('NAMI CYCLES')&&labels.includes('PINE LODGE'))
assert.equal(houses.filter(([x,z])=>roofSite(x,z)).length,3)
{
  const points=[[1.8,-44],[1.8,-52.25],[17.4,-52.25],[17.4,-49],[4,-49]]
  const route=[...points,...points.slice(0,-1).reverse()]
  let floor=terrainHeight(1.8,-44)+.006
  for(let j=1;j<route.length;j++){
    const [ax,az]=route[j-1],[bx,bz]=route[j]
    for(let k=0;k<=400;k++){
      const x=ax+(bx-ax)*k/400,z=az+(bz-az)*k/400
      if(terraceArea(x,z))assert(!terraceBlocked(x,z,floor,false),'Blocked route at '+[x,z,floor])
      const deck=terraceFloor(x,z,floor)
      if(deck===undefined)assert(!lots.some(b=>Math.abs(x-b.x)<b.w/2+.33&&Math.abs(z-b.z)<b.d/2+.33),'Obstruction at '+[x,z])
      const next=deck??terrainHeight(x,z)+.006
      assert(Math.abs(floor-next)<.21)
      floor=next
    }
    if(j===4)assert.equal(floor,villageRise(4,-49)+roofHeight)
  }
  assert(terraceBlocked(6.38,-52.25,floor,true))
  assert(terraceBlocked(12,-52.25,floor,false))
  assert.equal(terraceFloor(8.55,-49,floor),undefined)
  assert.equal(terraceFloor(8.55,-49,9),9)
  assert(terraceBlocked(8.55,-48,9,false))
  console.log('Market passage, stair climb, roof bridges and return route passed')
}
{
  const beds=parkFlowers(),parkLots=[]
  botanicPark(new T.Scene(),parkLots)
  assert(beds.length>150)
  for(const f of beds){
    assert(f.z>4.6&&Math.hypot(f.x+27,f.z-9.7)>2.72)
    assert(Math.abs(f.x+27)>1.1||f.z>9.7)
    assert.equal(f.y,terrainHeight(f.x,f.z))
  }
  assert(parkLots.every(b=>b.z-b.d/2>4.5))
  for(let i=0;i<=134;i++){
    const z=i*.05
    assert.deepEqual([...lots,...parkLots].filter(b=>Math.abs(b.x+27)<b.w/2+.42&&Math.abs(b.z-z)<b.d/2+.42),[],String(z))
  }
  console.log('Park entrance, sidewalk and planting checks passed',beds.length,'flowers')
}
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

// Measure the sole in world space through a curved walk, acceleration and
// run. Include lateral hip sway, heading changes and an inclined surface.
for(const fps of [30,60,120]){
  const dt=1/fps,{root,animate}=person(0)
  const shoes=['R','L'].map(side=>({
    bone:root.getObjectByName('J_Bip_'+side+'_Foot'),
    previous:new T.Vector3(),flat:false,contacts:0
  }))
  const q=new T.Quaternion(),sole=new T.Vector3(),up=new T.Vector3()
  let worst=0
  for(let i=0;i<6*fps;i++){
    const t=i*dt,speed=t<4?Math.min(4.65,1.68+Math.max(0,t-2)*3):0
    if(speed)root.rotation.y+=.63*dt
    const c=Math.cos(root.rotation.y),s=Math.sin(root.rotation.y)
    root.position.x+=speed*dt*s
    root.position.z+=speed*dt*c
    root.position.y=.06*root.position.z
    animate(speed>2?'run':speed?'walk':'idle',0,speed,t,dt,0,0,(right,forward)=>.06*(forward*c-right*s))
    for(const shoe of shoes){
      shoe.bone.getWorldQuaternion(q)
      up.set(0,1,0).applyQuaternion(q)
      sole.set(0,-.127,-.07)
      shoe.bone.localToWorld(sole)
      const flat=up.y>.999999&&Math.abs(sole.y-.06*sole.z)<.01
      if(t>4.6)assert(flat,'Both soles should settle on the slope')
      if(flat&&shoe.flat&&((t>1&&t<4)||t>4.6)){
        worst=Math.max(worst,sole.distanceTo(shoe.previous))
        if(speed)shoe.contacts++
      }
      shoe.previous.copy(sole)
      shoe.flat=flat
    }
  }
  console.log('Foot plant',fps,worst,shoes.map(s=>s.contacts))
  assert(shoes.every(s=>s.contacts>fps*.38))
  assert(worst<.002)
}

// Verify stride timing against displacement, not just finite bone matrices.
import {stepJump,approachVelocity,walkingGuide,followWalking} from '../src/motion'
for(const fps of [30,60,120]){
 const dt=1/fps
 for(const [x,z,expected] of [[1,0,-Math.PI/2],[-1,0,Math.PI/2],[0,1,-Math.PI]]){
   const guide=walkingGuide()
   let yaw=0
   for(let i=0;i<fps*2;i++){
     const heading=guide.steer(x,z,yaw,dt,false)
     assert(Math.abs(heading-expected)<1e-6)
     yaw=followWalking(yaw,heading+Math.PI,dt)
   }
   assert(Math.abs(yaw-expected)<.001)
   assert.equal(guide.steer(0,-1,yaw,dt,false),expected)
 }
 const guide=walkingGuide()
 let yaw=0
 for(let i=0;i<fps;i++){
   const angle=guide.steer(1,-1,yaw,dt,false)
   yaw=followWalking(yaw,angle+Math.PI,dt)
 }
 assert(Math.abs(guide.steer(0,-1,yaw,dt,false)+2.25)<1e-6)
 assert.equal(guide.steer(0,-1,1,dt,true),1)
 assert.equal(guide.steer(0,-1,1,dt,false),1)
 assert(followWalking(Math.PI-.01,.01,dt)>Math.PI-.01)
}
console.log('Walking direction and automatic camera checks passed')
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
 vel.set(4.65,0)
 let brakingDistance=0
 for(let i=0;i<fps*.4;i++){
   approachVelocity(vel,0,0,dt,false,false)
   brakingDistance+=vel.length()*dt
 }
 assert(vel.length()<.001&&brakingDistance<.62)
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

import {streetBend} from '../src/geography'
for(const axis of [1,-1])for(const sign of [-1,1]){
  let previous
  for(let j=0;j<=520;j++){
    const a=10.3+j*.05,offset=streetBend(a)*(axis===1?.38:1)
    const x=axis===1?sign*a:offset,z=axis===1?offset:sign*a
    const y=walkHeight(x,z)+groundOffset(x,z)
    assert(!lots.some(b=>Math.abs(x-b.x)<b.w/2+.4&&Math.abs(z-b.z)<b.d/2+.4),'Blocked avenue')
    if(previous!==undefined)assert(Math.abs(y-previous)<.035,'Unexpected road step')
    previous=y
  }
}
console.log('All four plaza approaches passed')

// Moving around the sphere without looking around must leave the sky fixed
// in view space. The two independent bird batches should keep animating.
import {skyWeather} from '../src/skyWeather'
import {swallows} from '../src/swallows'
{
 const skyScene=new T.Scene(),camera=new T.PerspectiveCamera(54,1.9,.1,2200)
 const sky=skyWeather(skyScene),dome=skyScene.children.find(m=>m.renderOrder===-100)
 const clouds=skyScene.getObjectByName('Globe clouds')
 assert(clouds.isInstancedMesh&&!clouds.visible)
 const fly=swallows(skyScene),[body,wing]=skyScene.children.slice(-2)
 const east=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0),south=new T.Vector3(0,0,1)
 const reference=new T.Matrix4()
 for(const angle of [0,.07,.53,1.7,2.81]){
   east.set(Math.cos(angle),-Math.sin(angle),0)
   up.set(Math.sin(angle),Math.cos(angle),0)
   camera.position.copy(up).multiplyScalar(radius+5).addScaledVector(south,4)
   camera.up.copy(up)
   camera.lookAt(up.clone().multiplyScalar(radius+4))
   camera.updateMatrixWorld()
   assert.equal(sky(camera,false,east,up,south,angle*60),null)
   dome.updateMatrixWorld()
   const view=dome.matrixWorld.clone().premultiply(camera.matrixWorldInverse)
   if(!angle)reference.copy(view)
   assert(view.elements.every((n,i)=>Math.abs(n-reference.elements[i])<1e-8))
 }
 assert(!('time' in dome.material.uniforms))
 assert.equal(sky(camera,true,east,up,south,0),clouds)
 const start=clouds.quaternion.clone()
 sky(camera,true,east,up,south,10)
 assert(Math.abs(start.angleTo(clouds.quaternion)-Math.PI/30)<1e-6)
 const paused=clouds.quaternion.clone()
 sky(camera,true,east,up,south,10)
 assert(paused.equals(clouds.quaternion))
 assert(clouds.visible)
 for(let i=0;i<clouds.count;i++){
   const matrix=new T.Matrix4()
   clouds.getMatrixAt(i,matrix)
   assert(new T.Vector3().setFromMatrixPosition(matrix).length()>radius+11)
 }
 assert.equal(sky(camera,false,east,up,south,20),null)
 assert(!clouds.visible)
 fly(0)
 const body0=new T.Matrix4(),wing0=new T.Matrix4()
 body.getMatrixAt(0,body0);wing.getMatrixAt(0,wing0)
 fly(.35)
 const m=new T.Matrix4()
 body.getMatrixAt(0,m);assert(!m.equals(body0))
 wing.getMatrixAt(0,m);assert(!m.equals(wing0))
 for(let i=0;i<body.count;i++){
   body.getMatrixAt(i,m)
   assert(new T.Vector3().setFromMatrixPosition(m).length()>radius+25)
 }
 console.log('Static sky and bird flight checks passed')
}

// Project each axle displacement onto the sideways axis of its tire.
// Both must be zero, even with steering held through a sustained bend.
import {bicycleArc} from '../src/cycleRide'
import {wheelbase} from '../src/bicycle'
for(const fps of [30,60,120]){
 const dt=1/fps
 for(const dir of [-1,1]){
   const rider=ridingState()
   let heading=.41
   for(let i=0;i<fps*5;i++){
     rider.tick(dt,true,false,false,true,dir)
     const {dx,dz,turn}=bicycleArc(heading,rider.steer,rider.speed*dt)
     assert(turn*dir>0&&rider.lean*dir<0)
     assert(Math.abs(rider.speed**2*Math.tan(rider.steer)/wheelbase)<=6.301)
     for(const side of [-1,1]){
       const axle=side*wheelbase/2
       const x=dx+axle*(Math.sin(heading+turn)-Math.sin(heading))
       const z=dz+axle*(Math.cos(heading+turn)-Math.cos(heading))
       const angle=heading+turn/2+(side>0?rider.steer:0)
       assert(Math.abs(x*Math.cos(angle)-z*Math.sin(angle))<1e-8)
     }
     heading+=turn
   }
   for(let i=0;i<fps;i++)rider.tick(dt,false,false,false,false)
   assert(Math.abs(rider.steer)<.0001&&Math.abs(rider.lean)<.001&&rider.cadence<.001)
   for(let i=0;i<fps*3;i++)rider.tick(dt,false,true,false,false)
   assert.equal(rider.speed,0)
   rider.tick(dt,false,false,false,false)
   rider.tick(dt,false,true,false,false)
   assert(rider.speed<0)
 }
 const climb=ridingState(),descent=ridingState()
 for(let i=0;i<fps;i++){
   climb.tick(dt,true,false,false,false,0,.12)
   descent.tick(dt,true,false,false,false,0,-.12)
 }
 assert(descent.speed>climb.speed)
}
const cyclist=person(0)
for(let i=0;i<160;i++){
 const phase=-i*Math.PI/30
 cyclist.animate('ride',phase,3,i/60,1/60)
 if(i<90)continue
 for(const [side,name] of [[-1,'R'],[1,'L']]){
   const foot=cyclist.root.getObjectByName('J_Bip_'+name+'_Foot')
   const sole=foot.localToWorld(new T.Vector3(0,-.127,-.09))
   const pedal=new T.Vector3(side*.138,.371+side*.15*Math.sin(phase),side*.15*Math.cos(phase))
   assert(sole.distanceTo(pedal)<.004,'Shoe separated from pedal')
 }
}
console.log('Bicycle tire contact, cornering, coasting, grades, pedal contact and braking passed')
