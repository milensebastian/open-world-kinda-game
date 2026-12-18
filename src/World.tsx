import {terraceArea,terraceFloor,terraceBlocked} from './terraces'
import {marketRow} from './geography'
import {mosswood} from './countryPlan'
import {celPaint,inkPass} from './ink'
import {loadCity} from './city'
export const loadWorld=()=>Promise.all([loadCity(),loadPeople()])
import {bicycleArc,cycleFleet,ridingState} from './cycleRide'
import {benches,lamps} from './planting'
import {bicycle,tireRadius,wheelbase} from './bicycle'
import {approachVelocity,stepJump,walkingGuide,followWalking} from './motion'
import {useRef,useState,useEffect} from 'react'
import * as T from 'three'
import {scenery} from './scenery'
import {swallows} from './swallows'
import {person,loadPeople} from './characterArt'
import {residents} from './residents'
import {interactionManager} from './interactions'
import {bridgeRail,waterLevel,stops,terrainHeight,walkHeight,groundOffset,type Point} from './geography'
import {Globe2,Footprints} from 'lucide-react'
import {radius,toGlobe,toPlan,normalAt,transport,surfaceHeight,roundWorld,onWater} from './planet'
import {skyWeather} from './skyWeather'
import {island} from './island'
import {townAudio} from './townAudio'
import {villageLife} from './villageLife'
type Props={district:number;onDistrict:(n:number)=>void;onPosition:(p:Point)=>void;travelRequest:number;paused:boolean;sound:boolean}
export default function World(props:Props){
 const host=useRef<HTMLDivElement>(null),latest=useRef(props),input=useRef(new Set<string>()),travel=useRef<(n:number)=>void>(()=>{});latest.current=props
 const audio=useRef<ReturnType<typeof townAudio>|null>(null)
 useEffect(()=>{
   if(!props.sound)return
   const mix=townAudio();audio.current=mix
   return ()=>{mix.close();audio.current=null}
 },[props.sound])
 const mountCycle=useRef(()=>{}),[riding,setRiding]=useState(false),[nearCycle,setNearCycle]=useState(false)
 const switchView=useRef(()=>{}),[overview,setOverview]=useState(false)
 const bubble=useRef<HTMLDivElement>(null),speech=useRef<HTMLSpanElement>(null)
 const [ready,setReady]=useState(false),[error,fail]=useState(false),[event,announce]=useState('')
 useEffect(()=>{travel.current(props.district)},[props.travelRequest])
 useEffect(()=>{if(props.paused){input.current.clear();audio.current?.quiet()}},[props.paused])
 useEffect(()=>{
 const el=host.current!;let renderer:T.WebGLRenderer;try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})}catch{fail(true);return}
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;el.prepend(renderer.domElement);const canvas=renderer.domElement;canvas.style.cssText='width:100%;height:100%;display:block;touch-action:none';canvas.setAttribute('aria-label','Three-dimensional town');const scene=new T.Scene();const {lots,planting,breeze,oak,connectors}=scenery(scene),animateIsland=island(scene,planting,connectors),life=villageLife(scene,planting.trunks,oak),camera=new T.PerspectiveCamera(54,1,.10,2200)
 const ink=inkPass(renderer)
 const player=person(0);const p=player.root.position
 const town=residents(scene,lots,planting.trunks),npcs=town.roster
 const disposeGlobe=roundWorld(scene),animateWeather=skyWeather(scene),animateBirds=swallows(scene)
 const woods=scene.children.filter((child):child is T.InstancedMesh=>!!child.userData.woodland)
 const traveler=new T.Group();traveler.add(player.root);traveler.matrixAutoUpdate=false;scene.add(traveler)
 const fleet=cycleFleet(scene,(x,z)=>!onWater(x,z)&&!lots.some(b=>Math.abs(x-b.x)<b.w/2+1.2&&Math.abs(z-b.z)<b.d/2+1.2)&&!planting.trunks.some(t=>Math.hypot(x-t.x,z-t.z)<t.r+1))
 const ride=ridingState(),riddenBike=bicycle('#449da5')
 riddenBike.group.visible=false;traveler.add(riddenBike.group)
 celPaint(scene)
 const sunlight=scene.children.find((o):o is T.DirectionalLight=>o instanceof T.DirectionalLight)!
 let activeCycle:typeof fleet.bikes[number]|undefined
 let wheelieTime=0,bikeHeading=0,bikeSlope=0,rideView=0
 const upAxis=new T.Vector3(),nextUp=new T.Vector3(),south=new T.Vector3(),east=new T.Vector3()
 const rotation=new T.Quaternion(),offset=new T.Vector3(),step=new T.Vector3(),candidate=new T.Vector3(),surface=new T.Vector3()
 const translation=new T.Matrix4(),oldUp=new T.Vector3(),orbitDir=new T.Vector3()
 let wide=false,orbitYaw=-.7,orbitTilt=.34,wideScale=1.52,hasWarped=false
 const mode=(value:boolean)=>{wide=value;setOverview(value)}
 switchView.current=()=>mode(!wide)
 const guide=walkingGuide()
 let settling=false
 let district=-1,yaw=0,pitch=.20,zoom=3.81,dy=0,h=0,jumpWindup=0,clock=0,vx=0,vz=0,phase=0,speaker=-1,frame=0,drag=false,lastX=0,lastY=0
 const focus=new T.Vector3(),dest=new T.Vector3()
 const obstructed=(x:number,z:number,r:number)=>bridgeRail(x,z,Math.min(r,.45))||Math.hypot(x,z)<2.2+r||lots.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)||npcs.some(n=>{
   if(!n.root.visible)return false
   const q=n.root.position,d=Math.hypot(x-q.x,z-q.z)
   return d<n.radius+r && d<Math.hypot(p.x-q.x,p.z-q.z)
 })
 function parkCycle(){
   if(!activeCycle)return
   fleet.park(activeCycle,p.x,p.z,player.root.rotation.y)
   activeCycle=undefined;wheelieTime=0;ride.stop();riddenBike.group.visible=false
   player.root.rotation.x=player.root.rotation.z=0;setRiding(false);h=dy=jumpWindup=0;vx=vz=0
 }
 function useCycle(){
   if(latest.current.paused||wide||terraceFloor(p.x,p.z,p.y-h)!==undefined)return
   if(activeCycle){
     if(h>.02){announce('Land before getting off the bicycle.');return}
     let exit:T.Vector3|undefined
     for(const side of [1,-1]){
       const direction=player.root.rotation.y+side*Math.PI/2
       const n=upAxis.clone().multiplyScalar(radius+p.y).addScaledVector(east,Math.sin(direction)*1.5).addScaledVector(south,Math.cos(direction)*1.5).normalize()
       const point=toPlan(n,new T.Vector3())
       if(!obstructed(point.x,point.z,.33)&&!onWater(point.x,point.z)&&!planting.trunks.some(t=>Math.hypot(point.x-t.x,point.z-t.z)<t.r+.4)){exit=point;break}
     }
     if(!exit){announce('Move to an open spot to get off.');return}
     parkCycle();p.x=exit.x;p.z=exit.z;normalAt(p.x,p.z,upAxis);south.projectOnPlane(upAxis).normalize()
     latest.current.onPosition([p.x,p.z]);announce('Bicycle parked. Press E nearby to ride again.');return
   }
   const nearby=fleet.nearest(p.x,p.z)
   if(!nearby||onWater(p.x,p.z)||h>.02)return
   settling=false;guide.reset()
   activeCycle=nearby;nearby.parked=false;nearby.anchor.visible=false
   ride.stop();phase=0;bikeSlope=0
   // Start at the parked wheels, preserving the local heading on the globe.
   p.set(nearby.x,walkHeight(nearby.x,nearby.z)+groundOffset(nearby.x,nearby.z),nearby.z)
   normalAt(p.x,p.z,upAxis);south.projectOnPlane(upAxis).normalize()
   bikeHeading=nearby.heading
   player.root.rotation.y=bikeHeading
   latest.current.onPosition([p.x,p.z])
   yaw=bikeHeading-Math.PI
   setRiding(true);setNearCycle(false)
   riddenBike.group.visible=true;vx=vz=0
   announce('W pedal · A/D steer · S brake / back up · Space hop · hold Q wheelie · E get off')
 }
 mountCycle.current=useCycle
 function warp(n:number){
   parkCycle()
   district=n
   const [cx,cz]=stops[n]??stops[0]
   let x=cx,spawnZ=cz+(n===0?5.7:n>=8?0:2.8)
   // Residents in a distant district may still be culled on the arrival frame.
   for(let i=0;i<32;i++){
     const a=i*2.4,r=.53*Math.sqrt(i)
     const xx=x+r*Math.cos(a),zz=spawnZ+r*Math.sin(a)
     if(onWater(xx,zz)||obstructed(xx,zz,.4))continue
     if(npcs.some(({root})=>Math.hypot(root.position.x-xx,root.position.z-zz)<1.35))continue
     if(planting.trunks.some(t=>Math.hypot(xx-t.x,zz-t.z)<t.r+.52))continue
     if([...lamps,...benches].some(([lx,lz])=>Math.hypot(xx-lx,zz-lz)<1.2))continue
     x=xx;spawnZ=zz;break
   }
   p.set(x,walkHeight(x,spawnZ)+groundOffset(x,spawnZ),spawnZ);normalAt(x,spawnZ,upAxis)
   south.set(0,0,1).projectOnPlane(upAxis).normalize()
   settling=false;guide.reset();latest.current.onPosition([p.x,p.z]);yaw=n===0?.32:n===4?Math.PI:stops[n]===marketRow?1.48:cx===mosswood.x&&cz===mosswood.z?.13:0;player.root.rotation.y=Math.PI+yaw;h=dy=vx=vz=jumpWindup=0
   if(hasWarped)mode(false);hasWarped=true
 }
 travel.current=warp;warp(latest.current.district)
 const manager=interactionManager(npcs.length),anchor=new T.Vector3()
 const candidates=npcs.map(n=>({name:n.name,distanceSq:Infinity,visible:false,available:true,x:0,y:0}))
 const key=(e:KeyboardEvent)=>{if(latest.current.paused||e.ctrlKey||e.metaKey||e.altKey)return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space','ShiftLeft','ShiftRight','KeyE','KeyQ'].includes(e.code)){e.preventDefault();if(e.code!=='Space'||!e.repeat)input.current.add(e.code);if(e.code==='KeyE'&&!e.repeat)useCycle()}}
 const release=(e:KeyboardEvent)=>{input.current.delete(e.code)},clear=()=>input.current.clear()
 const down=(e:PointerEvent)=>{drag=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)},up=()=>{drag=false},move=(e:PointerEvent)=>{if(!drag||latest.current.paused)return;if(wide){orbitYaw-=(e.clientX-lastX)*.008;orbitTilt=T.MathUtils.clamp(orbitTilt+(e.clientY-lastY)*.006,-1.52,1.52)}else{yaw-=(e.clientX-lastX)*.007;pitch=T.MathUtils.clamp(pitch+(e.clientY-lastY)*.005,.12,1.08)}lastX=e.clientX;lastY=e.clientY},wheel=(e:WheelEvent)=>{e.preventDefault();if(wide){wideScale=T.MathUtils.clamp(wideScale+e.deltaY*.001,.78,2.2);if(wideScale<=.78){mode(false);zoom=11;wideScale=1.1}}else{zoom=T.MathUtils.clamp(zoom+e.deltaY*.009,3.5,13);if(zoom>=13)mode(true)}}
 window.addEventListener('keydown',key);window.addEventListener('keyup',release);window.addEventListener('blur',clear);canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',wheel,{passive:false})
 const resize=new ResizeObserver(()=>{const w=el.clientWidth,h=el.clientHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2500000/Math.max(1,w*h))));renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix()});resize.observe(el)
 const bikeObstacles=[...benches,...lamps]
 const samplePoint=new T.Vector3(),strideVelocity=new T.Vector2()
 const sampleFloor=(right:number,forward:number)=>{
   const angle=player.root.rotation.y,c=Math.cos(angle),s=Math.sin(angle)
   samplePoint.copy(upAxis).multiplyScalar(radius+p.y)
     .addScaledVector(east,c*right+s*forward).addScaledVector(south,c*forward-s*right)
   toPlan(samplePoint.normalize(),samplePoint)
   const {x,z}=samplePoint
   return (terraceFloor(x,z,p.y-h)??(walkHeight(x,z)+groundOffset(x,z)))-p.y
 }
 function simulate(dt:number){
 clock+=dt
 const k=input.current,has=(...a:string[])=>a.some(c=>k.has(c));let x=Number(has('KeyD','ArrowRight'))-Number(has('KeyA','ArrowLeft')),z=Number(has('KeyS','ArrowDown'))-Number(has('KeyW','ArrowUp'));const speed=has('ShiftLeft','ShiftRight')?4.65:1.68,scale=speed/Math.max(1,Math.hypot(x,z));x*=scale;z*=scale
 const wet=onWater(p.x,p.z)
 const oldFloor=terraceFloor(p.x,p.z,p.y-h)??(walkHeight(p.x,p.z)+groundOffset(p.x,p.z))
 let bikeTurn=0,rearTravel=0
 if(activeCycle){
   const steering=Number(has('KeyA','ArrowLeft'))-Number(has('KeyD','ArrowRight'))
   if(h===0)ride.tick(dt,has('KeyW','ArrowUp'),has('KeyS','ArrowDown'),has('KeyQ'),has('ShiftLeft','ShiftRight'),steering,bikeSlope)
   rearTravel=ride.speed*dt
   const arc=bicycleArc(bikeHeading,h===0?ride.steer:0,rearTravel*Math.cos(bikeSlope))
   bikeTurn=arc.turn
   vx=dt?arc.dx/dt:0;vz=dt?arc.dz/dt:0
 }else{
 const heading=guide.steer(x,z,yaw,dt,drag)
 const pace=Math.hypot(x,z)
 const targetX=-pace*Math.sin(heading),targetZ=-pace*Math.cos(heading)
 strideVelocity.set(vx,vz)
 approachVelocity(strideVelocity,targetX,targetZ,dt,h>0,wet)
 vx=strideVelocity.x;vz=strideVelocity.y
 }
 if((x||z)&&wide)mode(false)
 east.crossVectors(upAxis,south).normalize()
 oldUp.copy(upAxis)
 function advance(across:number,along:number){
   if(!across&&!along)return true
   step.copy(upAxis).multiplyScalar(radius+p.y).addScaledVector(east,across*dt).addScaledVector(south,along*dt).normalize()
   toPlan(step,candidate)
   function blocked(q:T.Vector3,clearance:number){
     if(terraceArea(q.x,q.z)){
       if(terraceBlocked(q.x,q.z,oldFloor,!!activeCycle))return true
       if(terraceFloor(q.x,q.z,oldFloor)!==undefined)return false
     }
     if(obstructed(q.x,q.z,clearance))return true
     if(h<1&&planting.trunks.some(t=>Math.hypot(q.x-t.x,q.z-t.z)<t.r+clearance))return true
     return !!activeCycle&&(onWater(q.x,q.z)||
       bikeObstacles.some(([x,z])=>Math.hypot(q.x-x,q.z-z)<clearance+.55))
   }
   if(blocked(candidate,activeCycle?.38:.33))return false
   if(activeCycle){
     const heading=bikeHeading+bikeTurn
     for(const offset of [-wheelbase/2,wheelbase/2]){
       samplePoint.copy(step).multiplyScalar(radius+p.y)
         .addScaledVector(east,Math.sin(heading)*offset).addScaledVector(south,Math.cos(heading)*offset)
       toPlan(samplePoint.normalize(),samplePoint)
       if(blocked(samplePoint,tireRadius))return false
     }
   }
   p.x=candidate.x;p.z=candidate.z;upAxis.copy(step);return true
 }
 if(!advance(vx,vz)){if(activeCycle){ride.stop();vx=vz=bikeTurn=rearTravel=0}else if(vx&&advance(vx,0))vz=0;else{vx=0;if(!advance(0,vz))vz=0}}
 if(activeCycle){
   bikeHeading+=bikeTurn
   player.root.rotation.y=bikeHeading
   if(!drag&&Math.abs(ride.speed)>.05){
     const follow=bikeHeading-Math.PI-yaw
     yaw+=Math.atan2(Math.sin(follow),Math.cos(follow))*(1-Math.exp(-dt*7.8))
   }
 }
 transport(south,oldUp,upAxis,rotation);east.crossVectors(upAxis,south).normalize()
 const floor=terraceFloor(p.x,p.z,oldFloor)??(walkHeight(p.x,p.z)+groundOffset(p.x,p.z))
 // Wade along the bed until the water is deep enough for the swim pose.
 const swimming=waterLevel(p.x,p.z)-floor>=1.09
 const wasAirborne=h>.001
 const jump=k.delete('Space')
 if(jump&&h<=.001&&!swimming&&jumpWindup<=0)jumpWindup=activeCycle?.065:.10
 if(jumpWindup>0){
   jumpWindup=Math.max(0,jumpWindup-dt)
   if(!jumpWindup)dy=activeCycle?2.32:3.45
 }
 if(swimming){jumpWindup=0;h=dy=0}
 else if(h>0||dy>0){
   const flight=stepJump(h,dy,dt,floor-oldFloor)
   h=flight.height;dy=flight.velocity
 }
 p.y=swimming?surfaceHeight(p.x,p.z)-1.09+.038*Math.sin(clock*2.4):floor+h
 const delta=offset.subVectors(upAxis,oldUp).multiplyScalar(radius+p.y)
 const dx=delta.dot(east),dz=delta.dot(south),distance=delta.length(),speedNow=distance/Math.max(dt,.001)
 if(distance>.0001)latest.current.onPosition([p.x,p.z])
 // Sample both tires on the transported tangent plane. Pitch follows the
 // road between the axles, while the wheelie pivots around the rear tire.
 let ridingTilt=0,contactLift=0
 if(activeCycle){
   if(h===0){
     const rear=sampleFloor(0,-wheelbase/2),front=sampleFloor(0,wheelbase/2)
     bikeSlope=Math.atan2(T.MathUtils.clamp(front-rear,-.58,.58),wheelbase)
     contactLift=(rear+front)*.5
   }
   ridingTilt=-bikeSlope-ride.wheelie-(h>0?T.MathUtils.clamp(dy*.025,-.12,.12):0)
   contactLift+=tireRadius*(1-Math.cos(ride.wheelie))+wheelbase*.5*Math.sin(ride.wheelie)
   player.root.rotation.set(ridingTilt,bikeHeading,ride.lean,'YXZ')
 }
 toGlobe(p,surface).addScaledVector(upAxis,contactLift)
 traveler.matrix.makeBasis(east,upAxis,south).setPosition(surface).multiply(translation.makeTranslation(-p.x,-p.y,-p.z))
 traveler.matrixWorldNeedsUpdate=true
 let turn=0
 if(activeCycle)turn=ride.steer
 else if(speedNow>.05){const target=Math.atan2(dx,dz),delta=target-player.root.rotation.y;turn=Math.atan2(Math.sin(delta),Math.cos(delta));player.root.rotation.y+=T.MathUtils.clamp(turn*(1-Math.exp(-dt*14)),-dt*10,dt*10)}
 if(activeCycle||wide||drag)settling=false
 else if(speedNow>.05||settling){
   const nextYaw=followWalking(yaw,player.root.rotation.y,dt)
   settling=Math.abs(nextYaw-yaw)>dt*.001
   yaw=nextYaw
 }
 if(activeCycle&&h===0)phase-=ride.cadence*dt
 player.animate(activeCycle?'ride':swimming?'swim':jumpWindup>0?'takeoff':h>.001?'jump':speedNow>2.35?'run':speedNow>.05?'walk':'idle',phase,speedNow,clock,dt,T.MathUtils.clamp(turn,-1,1),dy,sampleFloor,dx,dz,ride.steer)
 if(activeCycle){
   if(wasAirborne&&h===0){announce('Bunny hop landed')}
   if(ride.wheelie>.25)wheelieTime+=dt
   else if(wheelieTime>.5){announce('Wheelie · '+wheelieTime.toFixed(1)+' seconds');wheelieTime=0}
   riddenBike.group.position.copy(p)
   riddenBike.group.quaternion.copy(player.root.quaternion)
   riddenBike.spin(rearTravel,phase,ride.steer)
 }
 setNearCycle(!activeCycle&&!wide&&terraceFloor(p.x,p.z,p.y-h)===undefined&&!!fleet.nearest(p.x,p.z))
 let best=0,bestD=Infinity;stops.forEach(([x,z],i)=>{const d=Math.hypot(p.x-x,p.z-z);if(d<bestD){bestD=d;best=i}});if(best!==district){district=best;latest.current.onDistrict(best)}
 town.tick(dt,clock,p,announce,speaker,activeCycle?.92:.4)
 }
 let presented=0
 let last=performance.now()
 const tick=(now:number)=>{
   frame=requestAnimationFrame(tick)
   const elapsed=T.MathUtils.clamp((now-last)/1000,0,.2)
   last=now
   if(latest.current.paused||document.hidden)return
   const count=Math.max(1,Math.ceil(elapsed*60))
   for(let i=0;i<count;i++)simulate(elapsed/count)
   // Follow the player's tangent frame so villages on the far side get daylight too.
   sunlight.target.position.copy(surface)
   sunlight.position.copy(surface).addScaledVector(upAxis,44).addScaledVector(east,-26).addScaledVector(south,21)
   animateBirds(clock);animateIsland(clock,surface,waterLevel(p.x,p.z)-p.y)
   breeze.value=clock;life(clock,elapsed,p,Math.hypot(npcs[8].root.position.x+8,npcs[8].root.position.z+6.19)<.68)
   for(const mesh of woods){
     const bounds=mesh.boundingSphere!
     mesh.visible=wide||bounds.center.distanceToSquared(surface)<(65+bounds.radius)**2
   }
 if(wide){
   orbitDir.set(Math.cos(orbitTilt)*Math.sin(orbitYaw),Math.sin(orbitTilt),Math.cos(orbitTilt)*Math.cos(orbitYaw))
   const fov=T.MathUtils.degToRad(camera.fov/2),fit=Math.min(fov,Math.atan(Math.tan(fov)*camera.aspect))
   dest.copy(orbitDir).multiplyScalar((radius+12)*wideScale/Math.sin(fit))
   camera.position.copy(dest);camera.up.set(0,1,0);camera.lookAt(0,0,0)
 }else{
   rideView=T.MathUtils.damp(rideView,activeCycle?1:0,8,elapsed)
   focus.copy(surface).addScaledVector(upAxis,.9+.21*rideView)
   const followDistance=zoom+rideView*(.54+ride.speed*.085)
   let arm=followDistance
   const backward=offset.copy(east).multiplyScalar(Math.sin(yaw)).addScaledVector(south,Math.cos(yaw))
   for(let d=.6;d<=followDistance;d+=.45){
     nextUp.copy(upAxis).multiplyScalar(radius+p.y).addScaledVector(backward,d*Math.cos(pitch)).normalize()
     toPlan(nextUp,candidate)
     if(p.y>=8.25&&terraceArea(candidate.x,candidate.z))continue
     if(lots.some(b=>Math.abs(candidate.x-b.x)<b.w*.5+.3&&Math.abs(candidate.z-b.z)<b.d*.5+.3)){arm=Math.max(1,d-.5);break}
   }
   dest.copy(focus).addScaledVector(backward,Math.cos(pitch)*arm).addScaledVector(upAxis,Math.sin(pitch)*arm)
   toPlan(nextUp.copy(dest).normalize(),candidate)
   dest.setLength(Math.max(dest.length(),radius+surfaceHeight(candidate.x,candidate.z)+.55))
   camera.position.copy(dest);camera.up.copy(upAxis);camera.lookAt(focus)
 }
 // Off-axis lens keeps movement aligned with the road and the player
 // at 40% across, 70% down. Ease back to center in tight spaces.
 const space=wide?0:T.MathUtils.smoothstep(camera.position.distanceTo(focus),2.1,3.8)
 const lensX=(.20-.15*rideView)*space,lensY=(.398-.217*rideView)*space
 const projection=camera.projectionMatrix
 if(projection.elements[8]!==lensX||projection.elements[9]!==lensY){
   projection.elements[8]=lensX
   projection.elements[9]=lensY
   camera.projectionMatrixInverse.copy(projection).invert()
 }
 camera.updateMatrixWorld()
 for(let i=0;i<npcs.length;i++){
   const n=npcs[i],c=candidates[i]
   c.distanceSq=n.root.position.distanceToSquared(p);c.available=town.available(i)
   if(wide||activeCycle||c.distanceSq>11){c.visible=false;continue}
   anchor.copy(n.root.position);anchor.y+=(n.action==='ride'?2.35:2.1)*n.root.scale.y
   toGlobe(anchor,anchor).project(camera);c.x=anchor.x;c.y=anchor.y
   c.visible=Math.abs(anchor.x)<.97&&anchor.y<.93&&anchor.y>-.96&&Math.abs(anchor.z)<1
 }
 const result=manager.update(clock,candidates)
 const node=bubble.current
 if(node&&speech.current){
   if(result.active>=0){
     const c=candidates[result.active],x=(c.x+1)*.5*el.clientWidth,y=(1-c.y)*.5*el.clientHeight
     const margin=Math.min(112,el.clientWidth*.34),cx=T.MathUtils.clamp(x,margin,el.clientWidth-margin)
     node.style.transform='translate('+cx+'px,'+y+'px)';node.style.setProperty('--tip',(x-cx)+'px')
     if(result.active!==speaker){speech.current.dataset.name=c.name;speech.current.textContent=result.line}
   }
   if(result.active!==speaker){node.dataset.visible=String(result.active>=0);node.setAttribute('aria-hidden',String(result.active<0))}
 }
 speaker=result.active;audio.current?.tick(clock,p,yaw,speaker>=0);const clouds=animateWeather(camera,wide,east,upAxis,south,clock);ink.draw(scene,camera,clouds)
 if(++presented===3)setReady(true)
 };tick(last)
 return()=>{disposeGlobe();if(scene.background instanceof T.Texture)scene.background.dispose();cancelAnimationFrame(frame);resize.disconnect();window.removeEventListener('keydown',key);window.removeEventListener('keyup',release);window.removeEventListener('blur',clear);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('wheel',wheel);scene.traverse(obj=>{if(obj instanceof T.Mesh||obj instanceof T.Points){obj.geometry.dispose();const m=Array.isArray(obj.material)?obj.material:[obj.material];m.forEach(a=>{if(a.map)a.map.dispose();a.dispose()})}});ink.dispose();renderer.dispose();canvas.remove();input.current.clear()}
 },[])
 return <div className="playfield" ref={host}>{error?<div className="game-fallback"><h2>Sora Bay</h2><p>Enable WebGL 2 to explore the city.</p><button onClick={()=>location.reload()}>Retry</button></div>:<>{!ready&&<div className="world-load" style={{position:"absolute",inset:0,background:"#c6e4de",zIndex:4}}>Loading Sora Bay…</div>}<button className="planet-view" onClick={()=>switchView.current()}>{overview?<Footprints size={16}/>:<Globe2 size={16}/>} {overview?'Explore on foot':'View globe'}</button><div className="npc-anchor" ref={bubble} hidden={props.paused}><span className="npc-speech" ref={speech} role="status" aria-live="polite"/></div>{event&&!overview&&<div className="town-event" role="status">{event}</div>}{!overview&&!props.paused&&(nearCycle||riding)&&<div className="ride-tools"><button onClick={()=>mountCycle.current()}><kbd>E</kbd> {riding?'Get off bicycle':'Ride bicycle'}</button>{riding&&<><span>W pedal · A/D steer · S brake / back up · Space hop · Q wheelie</span><button aria-label="Hold for wheelie" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);input.current.add('KeyQ')}} onPointerUp={()=>input.current.delete('KeyQ')} onPointerCancel={()=>input.current.delete('KeyQ')}>Hold wheelie</button></>}</div>}<div className="touchpad">{[['KeyW','↑','Forward'],['KeyA','←','Left'],['KeyS','↓','Back'],['KeyD','→','Right'],['Space','↥','Jump']].map(([code,label,desc])=><button key={code} aria-label={riding?({Forward:'Pedal',Back:'Brake',Left:'Steer left',Right:'Steer right',Jump:'Bunny hop'}[desc]??desc):desc} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);input.current.add(code)}} onPointerUp={()=>input.current.delete(code)} onPointerCancel={()=>input.current.delete(code)}>{label}</button>)}</div></>}</div>
}


