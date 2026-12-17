import type {Job} from './profiles'
import * as T from 'three'

export type Activity='idle'|'walk'|'run'|'jump'|'takeoff'|'sit'|'talk'|'sweep'|'work'|'ride'|'wave'|'swim'
type Rig={body:T.Group;head:T.Group;arms:T.Group[];legs:T.Group[];knees:T.Group[];elbows:T.Group[]}

export function pose(r:Rig,role:number,job:Job){
  const smooth=(o:T.Euler,key:'x'|'y'|'z',target:number,blend:number)=>{o[key]+=(target-o[key])*blend}
  let lastSpeed=0
  return (action:Activity,phase:number,speed:number,time:number,dt:number,turn=0,lift=0,gait:{drive:number;transfer:number;weight:number;run:number})=>{
    const elapsed=T.MathUtils.clamp(dt,0,.2),blend=1-Math.exp(-elapsed*16)
    const airborne=action==='jump'
    const {weight:motion,run:runMix,drive,transfer}=gait
    const acceleration=T.MathUtils.clamp((speed-lastSpeed)/Math.max(elapsed,.016),-5,5)
    lastSpeed=speed
    const breath=Math.sin(time*(1.32+role*.007)+role),step=Math.sin(phase)
    const talk=Math.sin(time*2.83+role+.53*Math.sin(time*.83))*(.7+.3*Math.sin(time*1.64))
    let height=.003*breath
    let lean=motion*(.035+.13*runMix)+acceleration*.007*motion
    if(action==='takeoff'){height=-.085;lean=.10}
    if(airborne){height=-.015;lean=.05+Math.min(speed/8,.10)}
    if(action==='sit')height=-.13
    if(action==='ride'){height=.17;lean=.17}
    const task=action==='work'||(action==='sit'&&job==='librarian')
    const reading=task&&(job==='reader'||job==='librarian')
    const aiming=task&&(job==='photographer'||job==='ranger')
    const watering=task&&job==='gardener'
    const kneading=task&&job==='baker'
    const reach=task&&job==='orchardist'
    const rhythm=Math.sin(time*4.8+.49*Math.sin(time*1.23))
    if(action==='sweep')lean=.19+.045*talk
    if(task)lean=aiming?.035:watering?.26+.09*breath:kneading?.24+.08*rhythm:reach?-.09:.11
    if(action==='ride')lean+=job==='mechanic'?.06+.015*step:job==='courier'?-.03:0
    r.body.position.y+=(height-r.body.position.y)*blend
    smooth(r.body.rotation,'x',lean,blend)
    const pivot=aiming?.34*breath:action==='sweep'?.24*talk:job==='guide'&&action==='wave'?.16*breath:0
    smooth(r.body.rotation,'y',pivot-drive*(.115+.075*runMix)+.023*breath*(1-motion),blend)
    smooth(r.body.rotation,'z',-turn*(.065+.09*runMix)+transfer*.038,blend)
    const look=reading?.1*Math.sin(time*2.1):action==='idle'?Math.sin(time*.57+role)*.14:job==='courier'&&action==='ride'?.22*Math.sin(time*.8):0
    smooth(r.head.rotation,'y',turn*.27+look+drive*.055,blend)
    smooth(r.head.rotation,'x',reading?.32:aiming?-.04:reach?-.38:task||action==='sweep'?.18:action==='talk'?talk*.055:-lean*.55,blend)
    for(let i=0;i<2;i++){
      const side=i===0?-1:1
      const swing=side===-1?drive:-drive
      let hip=0,knee=0
      let arm=swing*(.43+.48*runMix)+.075*side*transfer+motion*(.06+.32*runMix)
      let elbow=-.16-motion*(.19+1.05*runMix)+.21*swing,spread=side*(.055+.045*runMix)
      if(action==='takeoff'){hip=-.24;knee=.52;arm=.32;elbow=-.35}
      if(airborne){
        const rise=T.MathUtils.smoothstep(lift,-1,4),fall=T.MathUtils.smoothstep(-lift,0,5)
        hip=-.18-rise*(i===0?.36:.17)+fall*.12
        knee=.22+rise*(i===0?.66:.47)-fall*.12
        arm=-.45-rise*.40+fall*.25;elbow=-.62;spread=side*(.12+fall*.12)
      }
      if(action==='swim'){
        const stroke=time*(2.1+Math.min(speed,2)*.62)+i*Math.PI
        arm=-1.32-.97*Math.cos(stroke);elbow=-.42-.74*Math.max(0,Math.sin(stroke))
        spread=side*(.48+.31*Math.sin(stroke));hip=side*Math.sin(time*6)*.29;knee=.33+.27*Math.cos(stroke*2)
      }
      if(action==='sit'){hip=-1.52;knee=1.58;arm=-.36;elbow=-.97}
      if(action==='ride'){hip=-.93+side*step*.42;knee=1.24-side*step*.58;arm=-.87;elbow=-.34}
      if(action==='idle'){arm=breath*.024+side*.03;elbow=-.16-.037*Math.sin(time*.8+role)}
      if(action==='talk')spread+=side*.055*Math.sin(time*2.3+i)
      if(action==='talk'||action==='wave'){if(i===1){arm=-.52+talk*.18;elbow=-1.23;spread=.18+talk*.16}else{arm=-.16;elbow=-.42}}
      if(action==='sweep'){arm=-.64+.27*talk+(i?.18:0);elbow=-.38;spread=side*.14+talk*.22}
      if(action==='wave'&&job==='guide'&&i===1){
        arm=-1.05;elbow=-1.44;spread=.48+.23*Math.sin(time*5)
      }
      if(task){
        if(reading){arm=-.38;elbow=-1.47+(i?.08*talk:0);spread=-side*.16}
        else if(aiming){arm=-1.04;elbow=-1.56;spread=-side*.33}
        else if(watering){arm=i?-.48-.26*breath:-.19;elbow=i?-.27:-.42;spread=.15*side}
        else if(kneading){arm=-.56-.19*rhythm;elbow=-.49+.28*rhythm;spread=-side*.11}
        else if(reach){arm=i?-1.65-.86*breath:-.34;elbow=i?-.45:-1.08}
        else if(job==='florist'){arm=i?-.46:-.49+.18*talk;elbow=i?-1.04:-1.27+.24*talk;spread=i?-.11:.36}
        else if(job==='engineer'){arm=i?-.65+.18*rhythm:-.56;elbow=i?-.81+.33*rhythm:-.82;spread=-side*.13}
        else if(job==='scientist'||job==='surveyor'){
          arm=i?-.42:-.61+.08*rhythm;elbow=i?-1.19:-1.22+.24*rhythm;spread=i?-.08:.35
        }else{arm=-.57+Math.sin(time*2.8+i)*.22;elbow=-.96+talk*.16}
      }
      smooth(r.legs[i].rotation,'x',hip,blend);smooth(r.knees[i].rotation,'x',knee,blend)
      smooth(r.arms[i].rotation,'x',arm,blend);smooth(r.arms[i].rotation,'z',spread,blend)
      smooth(r.elbows[i].rotation,'x',elbow,blend)
    }
  }
}
