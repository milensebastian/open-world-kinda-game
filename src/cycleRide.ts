import * as T from 'three'
import {bicycle,wheelbase} from './bicycle'
import {countryPlaces} from './countryPlan'
import {paths,walkHeight,groundOffset} from './geography'
import {normalAt,toGlobe} from './planet'

// Steer about the rear contact patch. The frame origin lies halfway
// between the axles, so it follows a slightly wider arc than the rear tire.
export function bicycleArc(heading:number,steer:number,travel:number){
 const turn=travel*Math.tan(steer)/wheelbase
 const mid=heading+turn*.5
 const chord=Math.abs(turn)<1e-6?travel:travel*2*Math.sin(turn*.5)/turn
 const sideways=wheelbase*Math.sin(turn*.5)
 return {turn,dx:chord*Math.sin(mid)+sideways*Math.cos(mid),
   dz:chord*Math.cos(mid)-sideways*Math.sin(mid)}
}

export function ridingState(){
 let speed=0,wheelie=0,steer=0,lean=0,cadence=0
 let braking=false,backing=false
 const {clamp,damp}=T.MathUtils
 return {
  get speed(){return speed},
  get wheelie(){return wheelie},
  get steer(){return steer},
  get lean(){return lean},
  get cadence(){return cadence},
  stop(){speed=wheelie=steer=lean=cadence=0;backing=false},
  tick(dt:number,pedal:boolean,brake:boolean,lift:boolean,sprint:boolean,input=0,slope=0){
   const drag=.29+.019*speed*speed
   const thrust=pedal?(sprint?4.9:3.55)/(1+.12*speed):0
   const gravity=clamp(9.81*Math.sin(slope),-2.7,3.4)
   // Holding a brake through a stop never changes direction. Tap again to back out.
   if(brake&&!braking&&speed===0&&!pedal)backing=true
   if(!brake||pedal)backing=false
   braking=brake
   // A stationary rider can balance without rolling away on a hill.
   if(backing)speed=Math.max(-1.05,speed-2.4*dt)
   else if(speed<0)speed=Math.min(0,speed+5*dt)
   else if(pedal||speed>0)speed=clamp(speed+((brake?-7.4:thrust)-drag-gravity)*dt,0,11)
   wheelie=damp(wheelie,lift&&speed>1.6&&!brake?.48:0,9,dt)
   // Tight, low-speed turns open out as tire grip limits lateral acceleration.
   const lock=Math.min(.69,Math.atan(6.3*wheelbase/Math.max(.01,speed*speed)))
   const target=clamp(input,-1,1)*lock*(1-.92*wheelie/.48)
   steer=clamp(damp(steer,target,input?9:13,dt),-lock,lock)
   const lateral=speed*speed*Math.tan(steer)/wheelbase
   lean=damp(lean,-Math.atan2(lateral,9.81),11,dt)
   cadence=damp(cadence,pedal&&!brake&&speed>0?Math.min(speed*2.65,sprint?10.8:8.2):0,17,dt)
  }
 }
}

export function cycleFleet(scene:T.Scene,free:(x:number,z:number)=>boolean){
 const spots:[number,number][]=[[2.2,5.7],[-4.3,27],[27,3.4],[0,-23.4]]
 for(const place of countryPlaces){
   const points=paths.flat().filter(([x,z])=>Math.hypot(x-place.x,z-place.z)<18)
   for(const [x,z] of points){
     if(free(x+1.9,z)){spots.push([x+1.9,z]);break}
   }
 }
 const up=new T.Vector3(0,1,0)
 const bikes=spots.filter(([x,z])=>free(x,z)).map(([x,z],i)=>{
   const model=bicycle(['#449da5','#bc8150','#7a9862'][i%3]),anchor=new T.Group()
   anchor.add(model.group);scene.add(anchor)
   return {model,anchor,x,z,heading:Math.PI,parked:true}
 })
 const reposition=(b:typeof bikes[number])=>{
   b.anchor.position.copy(toGlobe(new T.Vector3(b.x,walkHeight(b.x,b.z)+groundOffset(b.x,b.z)+.025,b.z)))
   b.anchor.quaternion.setFromUnitVectors(up,normalAt(b.x,b.z))
   b.model.group.rotation.set(0,b.heading,.06)
 }
 bikes.forEach(reposition)
 return {
  bikes,
  nearest(x:number,z:number){return bikes.find(b=>b.parked&&Math.hypot(b.x-x,b.z-z)<2.5)},
  park(b:typeof bikes[number],x:number,z:number,heading:number){
   b.x=x;b.z=z;b.heading=heading;b.parked=true;b.anchor.visible=true;reposition(b)
  }
 }
}
