import * as T from 'three'
import {bicycle} from './bicycle'
import {countryPlaces} from './countryPlan'
import {paths,walkHeight,groundOffset} from './geography'
import {normalAt,toGlobe} from './planet'

export function ridingState(){
 let speed=0,wheelie=0
 return {
  get speed(){return speed},
  get wheelie(){return wheelie},
  stop(){speed=0;wheelie=0},
  tick(dt:number,pedal:boolean,brake:boolean,lift:boolean,sprint:boolean){
   const drag=.32+.018*speed*speed
   const thrust=pedal?(sprint?4.7:3.35)/(1+.12*speed):0
   speed=T.MathUtils.clamp(speed+((brake?-6.8:thrust)-drag)*dt,0,11)
   wheelie=T.MathUtils.damp(wheelie,lift&&speed>1.6&&!brake?.48:0,9,dt)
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
