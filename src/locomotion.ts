import {capture} from './mocap'
import * as T from 'three'
import type {Activity} from './poses'

const {clamp,lerp,smoothstep,damp}=T.MathUtils
const tau=2*Math.PI
type Leg={thigh:T.Bone;shin:T.Bone;foot:T.Bone}
export type FloorSample=(right:number,forward:number)=>number

// A cycle covers two steps. Vary stride and contact time separately so a
// run has an airborne interval while a walk has double support.
export function stride(speed:number,scale=1){
  const jog=smoothstep(speed,1.75,3.35)
  return scale*lerp(.59+.76*smoothstep(speed,0,1.8),1.45+speed*.34,jog)
}

export function locomotion(hips:T.Bone,legs:Leg[],scale:number,role=0){
  const sample=capture(role)
  const feet=legs.map(({thigh,shin,foot})=>{
    const a=shin.position,b=foot.position
    return {
      upper:Math.hypot(a.y,a.z),lower:Math.hypot(b.y,b.z),
      thighRest:Math.atan2(-a.z,-a.y),shinRest:Math.atan2(-b.z,-b.y),
      rest:-a.y-b.y,width:Math.abs(thigh.position.x),
      forward:0,height:0,pitch:0,support:false,ground:0
    }
  })
  const length=feet[0].rest/.84
  const strideScale=scale*length
  const center=hips.position.x
  let weight=0,run=0,cycle=0,crouch=0,impact=0,lastFall=0,previousYaw=0,turnStep=0,turnWeight=0,travelSpeed=0
  function update(action:Activity,speed:number,dt:number,yaw:number,vertical:number,floor?:FloorSample){
    const moving=action==='walk'||action==='run'
    const planted=moving||['idle','wave','talk','work','sweep','takeoff'].includes(action)
    const distance=moving?speed*dt:0
    const aim=moving?smoothstep(speed,.025,.54):0
    const turn=Math.atan2(Math.sin(yaw-previousYaw),Math.cos(yaw-previousYaw))
    previousYaw=yaw
    // Small alternating steps replace a rigid pivot on both soles.
    if(planted&&!moving&&Math.abs(turn)<1)turnStep+=Math.abs(turn)*4.3
    turnWeight=damp(turnWeight,planted&&!moving?Math.min(1,Math.abs(turn)/Math.max(dt,.001)*.42):0,16,dt)
    if(action==='jump')lastFall=Math.min(lastFall,vertical)
    else if(lastFall<0){
      impact=clamp(-lastFall/4,0,1)
      lastFall=0
    }
    impact*=Math.exp(-dt*10)
    crouch=damp(crouch,action==='takeoff'?.105:.19*impact,19,dt)
    if(moving&&weight<.005)cycle=.32
    weight=damp(weight,aim,aim>weight?16:12,dt)
    travelSpeed=damp(travelSpeed,moving?speed:0,16,dt)
    run=smoothstep(travelSpeed,1.75,3.35)
    const travel=stride(travelSpeed,strideScale)
    cycle=(cycle+distance/travel)%1
    const clip=sample(action,cycle,weight,run,dt)
    const {frame,weight:mix}=clip
    const duty=lerp(.585,.245,run)
    const span=travel*duty/scale
    const beat=(cycle-duty*.5)*tau
    const transfer=Math.cos(beat)*weight+Math.sin(turnStep)*turnWeight
    const drive=-Math.sin(beat+.24)*weight
    const bounce=lerp(-.043+.03*Math.cos(beat*2),-.063-.052*Math.cos(beat*2),run)
    let drop=lerp(weight*bounce,frame[7]-weight*lerp(.045,.067,run),mix*.8)*length-crouch
    for(let i=0;i<2;i++){
      const f=feet[i],side=i?1:-1,t=(cycle+i*.5)%1
      const plantedNow=moving&&t<duty
      const swing=clamp((t-duty)/(1-duty),0,1)
      const arc=Math.sin(Math.PI*swing)
      // Match the derivative at toe-off and heel strike. During support
      // subtract actual travel, including the inside/outside turning arc.
      // Flex the recovering knee early, then bring the foot under the
      // pelvis before impact instead of reaching forward with a stiff leg.
      const tangent=swing*(1-swing)*(1-2*swing)
      const follow=lerp(1,lerp(.81,.24,smoothstep(swing,.16,.74)),run)
      const reach=t<duty?span*(.5-t/duty):
        span*(smoothstep(swing,0,1)-.5)-travel/scale*(1-duty)*tangent*follow
      // Follow the recorded recovery arc between the two locked contacts.
      const channel=14+i*9
      const recovery=arc*arc*mix
      let z=lerp(reach*weight,frame[channel]*length,recovery*.85*weight)
      if(plantedNow&&f.support&&weight>.65){
        const fixed=f.forward-distance/scale+side*f.width*turn
        z=clamp(fixed,z-.045,z+.045)
      }
      f.support=plantedNow
      f.forward=z
      const toeOff=t<duty?smoothstep(t/duty,.68,1):1-smoothstep(swing,.0,.62)
      const heel=t<duty?1-smoothstep(t/duty,0,.21):smoothstep(swing,.72,1)
      f.pitch=weight*(heel*.20-toeOff*lerp(.48,.82,run)-arc*run*.36)
      f.pitch=lerp(f.pitch,clamp(frame[channel+2],-1.25,.32),recovery*.9*weight)
      const lift=arc*arc*lerp(.099,.40,run)*(1+.57*Math.cos(swing*Math.PI))*length
      const roll=Math.max(0,-.171*Math.sin(f.pitch),.055*Math.sin(f.pitch))
      const ground=planted&&floor?clamp(floor(side*f.width*scale,z*scale)/scale,-.19,.19):0
      f.ground=damp(f.ground,ground,30,dt)
      const pivot=Math.max(0,side*Math.sin(turnStep))*turnWeight
      const swingHeight=lerp(lift+roll,Math.max(roll,frame[channel+1]*length),recovery*.9)
      f.height=swingHeight*weight+roll*(1-weight)+f.ground+.063*pivot
      // Lower the pelvis enough for both legs to reach their targets.
      const max=f.upper+f.lower-.001
      drop=Math.min(drop,Math.sqrt(Math.max(.01,max*max-z*z))-f.rest+f.height)
    }
    return {clip,drive,transfer,weight,run,drop,planted,phase:cycle*tau}
  }
  function solve(i:number,drop:number,blend:number){
    const {thigh,shin,foot}=legs[i],f=feet[i]
    const a=f.upper,b=f.lower,z=f.forward,y=f.rest+drop-f.height
    const bend=Math.acos(clamp((z*z+y*y-a*a-b*b)/(2*a*b),-1,1))
    const upper=Math.atan2(z,y)+Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend))
    const x=upper-f.thighRest,k=-bend+f.thighRest-f.shinRest
    thigh.rotation.x=lerp(thigh.rotation.x,x,blend)
    shin.rotation.x=lerp(shin.rotation.x,k,blend)
    foot.rotation.x=lerp(foot.rotation.x,f.pitch-x-k,blend)
  }
  return {update,solve,center}
}
