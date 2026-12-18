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
  const center=hips.position.x
  const feet=legs.map(({thigh,shin,foot})=>{
    const a=shin.position,b=foot.position
    return {
      upper:Math.hypot(a.y,a.z),lower:Math.hypot(b.y,b.z),
      thighRest:Math.atan2(-a.z,-a.y),shinRest:Math.atan2(-b.z,-b.y),
      rest:-a.y-b.y,offset:a.x+b.x,
      home:-center-thigh.position.x,right:0,anchor:0,anchorX:0,twist:0,
      sole:clamp(hips.position.y+thigh.position.y+a.y+b.y,.07,.15),
      settle:0,startTwist:0,startX:0,startZ:0,startPitch:0,startLift:0,
      forward:0,height:0,pitch:0,support:false,ground:0
    }
  })
  const length=feet[0].rest/.84
  const strideScale=scale*length
  let weight=0,run=0,cycle=0,crouch=0,impact=0,lastFall=0,previousYaw=0,turnStep=0,turnWeight=0,travelSpeed=0
  function update(action:Activity,speed:number,dt:number,yaw:number,vertical:number,floor:FloorSample|undefined,dx:number,dz:number,clipTime:number){
    const moving=action==='walk'||action==='run'
    const planted=moving||['idle','wave','talk','work','sweep','takeoff'].includes(action)
    const distance=moving?speed*dt:0
    const aim=moving?smoothstep(speed,.025,.54):0
    const turn=Math.atan2(Math.sin(yaw-previousYaw),Math.cos(yaw-previousYaw))
    previousYaw=yaw
    // Displacement in the new heading, including strafing while turning.
    const across=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/scale
    const along=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/scale
    const cos=Math.cos(turn),sin=Math.sin(turn)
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
    const sway=(1-weight)*.013*Math.sin(clipTime+role)
    const shift=lerp(.033*transfer+sway,clamp(frame[6],-.043,.043),mix*.74)
    let drop=lerp(weight*bounce,frame[7]-weight*lerp(.045,.067,run),mix*.8)*length-crouch
    if(!moving&&feet[0].settle&&feet[1].settle&&feet[0].settle===feet[1].settle){
      feet[feet[0].startLift<feet[1].startLift?0:1].settle=.36
    }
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
      let right=f.home
      // Keep the flat sole in the same spot until the foot lifts. Rotate
      // the saved contact into the new body frame before subtracting travel.
      if(plantedNow&&f.support){
        const x=cos*f.anchorX-sin*f.anchor-across
        const forward=sin*f.anchorX+cos*f.anchor-along
        if(Math.abs(x-f.home)<.25&&Math.abs(forward)<.52*length){
          right=x;z=forward
          f.twist=clamp(f.twist-turn,-.52,.52)
        }else f.twist=0
      }else if(moving)f.twist*=1-smoothstep(swing,0,.45)
      else f.twist=0
      f.anchorX=right;f.anchor=z
      f.support=plantedNow
      const toeOff=t<duty?smoothstep(t/duty,.78,1):1-smoothstep(swing,.0,.62)
      const heel=t<duty?1-smoothstep(t/duty,0,.12):smoothstep(swing,.72,1)
      let pitch=weight*(heel*.16*(1-run)-toeOff*lerp(.48,.82,run)-arc*run*.36)
      pitch=lerp(pitch,clamp(frame[channel+2],-1.25,.32),recovery*.9*weight)
      const lift=arc*arc*lerp(.099,.40,run)*(1+.57*Math.cos(swing*Math.PI))*length
      // Roll around the contact edge of the shoe, not the ankle joint.
      const edge=pitch<0?.173:-.052
      const roll=Math.max(0,f.sole*(Math.cos(pitch)-1)-edge*Math.sin(pitch))
      const pivotZ=edge*(1-Math.cos(pitch))-f.sole*Math.sin(pitch)
      z+=pivotZ*Math.cos(f.twist)
      right+=pivotZ*Math.sin(f.twist)
      const pivot=Math.max(0,side*Math.sin(turnStep))*turnWeight
      let clearance=lerp(lift+roll,Math.max(roll,frame[channel+1]*length),recovery*.9)*weight+roll*(1-weight)+.063*pivot
      // On release, take a short closing step instead of dragging both feet home.
      if(!moving&&planted&&f.settle>0){
        const u=clamp(1-f.settle/.18,0,1),ease=smoothstep(u,0,1)
        right=lerp(f.startX,f.home,ease)
        z=f.startZ*(1-ease)
        pitch=f.startPitch*(1-ease)
        f.twist=f.startTwist*(1-ease)
        clearance=f.startLift*(1-ease)+.062*Math.sin(u*Math.PI)
        f.settle=Math.max(0,f.settle-dt)
      }else if(!moving){
        z=0;pitch=0;clearance=.063*pivot
        f.settle=0
      }else{
        f.startTwist=f.twist;f.startX=right;f.startZ=z;f.startPitch=pitch;f.startLift=clearance
        f.settle=plantedNow?.36:.18
      }
      f.forward=z;f.right=right;f.pitch=pitch
      const contactX=plantedNow?f.anchorX:right,contactZ=plantedNow?f.anchor:z
      const ground=planted&&floor?clamp(floor(contactX*scale,contactZ*scale)/scale,-.19,.19):0
      f.ground=plantedNow?ground:damp(f.ground,ground,30,dt)
      f.height=clearance+f.ground
      // Lower the pelvis enough for both legs to reach their targets.
      const max=f.upper+f.lower-.001
      drop=Math.min(drop,Math.sqrt(Math.max(.01,max*max-z*z-(right-f.home+shift)**2+f.offset**2))-f.rest+f.height)
    }
    return {shift,clip,drive,transfer,weight,run,drop,planted,phase:cycle*tau}
  }
  const upperQ=new T.Quaternion(),lowerQ=new T.Quaternion(),ankleQ=new T.Quaternion()
  const angles=new T.Euler()
  function solve(i:number,drop:number,blend:number){
    const f=feet[i]
    reachAnkle(i,blend,f.home-f.right-(hips.position.x-center),
      f.rest+drop-f.height,f.forward,f.pitch,f.twist)
  }
  function pedal(i:number,phase:number,blend:number){
    const side=i?1:-1,f=feet[i],hip=legs[i].thigh.position
    const down=hips.position.y+hip.y-(.371+side*.15*Math.sin(phase))/scale-f.sole
    const forward=hips.position.z+hip.z+side*.15*Math.cos(phase)/scale-.09
    reachAnkle(i,blend,-side*.138/scale-hips.position.x-hip.x,down,forward,0,0)
  }
  function reachAnkle(i:number,blend:number,lateral:number,y:number,z:number,pitch:number,twist:number){
    const {thigh,shin,foot}=legs[i],f=feet[i]
    const a=f.upper,b=f.lower
    if(blend<.001)return
    // Solve knee flexion in the sagittal plane, then tilt the entire leg
    // sideways to absorb hip sway without moving the planted sole.
    const down=Math.sqrt(Math.max(.001,y*y+lateral*lateral-f.offset*f.offset))
    const bend=Math.acos(clamp((z*z+down*down-a*a-b*b)/(2*a*b),-1,1))
    const upper=Math.atan2(z,down)+Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend))
    const tilt=Math.atan2(lateral,y)-Math.atan2(f.offset,down)
    upperQ.setFromEuler(angles.set(upper-f.thighRest,0,tilt,'ZXY'))
    lowerQ.setFromEuler(angles.set(-bend+f.thighRest-f.shinRest,0,0))
    ankleQ.multiplyQuaternions(upperQ,lowerQ).invert()
    thigh.quaternion.slerp(upperQ,blend)
    shin.quaternion.slerp(lowerQ,blend)
    ankleQ.multiply(upperQ.setFromEuler(angles.set(pitch,twist,0,'YXZ')))
    foot.quaternion.slerp(ankleQ,blend)
  }
  return {update,solve,pedal,center}
}
