import * as T from 'three'
import clips from './cmu.json'
import type {Activity} from './poses'

// Each frame stores torso and head angles, pelvic offsets, then two sets of
// upper arm and forearm directions and ankle forward, height and pitch.
function sample(clip:number[][],phase:number,out:Float32Array){
  const cursor=phase*clip.length
  const i=Math.floor(cursor),a=clip[i%clip.length],b=clip[(i+1)%clip.length]
  for(let j=0;j<out.length;j++)out[j]=T.MathUtils.lerp(a[j],b[j],cursor-i)
}

export function capture(role:number){
  const frame=new Float32Array(26),walk=frame.slice(),run=frame.slice()
  let weight=1,clock=(role*.618034)%1
  function update(action:Activity,cycle:number,motion:number,jog:number,dt:number){
    const active=action==='idle'||action==='walk'||action==='run'
    weight=T.MathUtils.damp(weight,active?1:0,active?13:23,dt)
    clock=(clock+dt*(1+Math.sin(role*7)*.09)/7)%1
    sample(clips.idle,clock,frame)
    if(motion>.001){
      sample(clips.walk,cycle,walk)
      sample(clips.run,cycle,run)
      for(let j=0;j<frame.length;j++)
        frame[j]+=motion*(T.MathUtils.lerp(walk[j],run[j],jog)-frame[j])
    }
    return {frame,weight}
  }
  return update
}

export function retarget(){
  const euler=new T.Euler(),chest=new T.Quaternion(),goal=new T.Quaternion()
  const axis=new T.Vector3(),dir=new T.Vector3()
  return (clip:ReturnType<ReturnType<typeof capture>>,spine:T.Bone,torso:T.Bone,head:T.Bone,
          arms:{upper:T.Bone;fore:T.Bone;hand:T.Bone}[],turn:number)=>{
    const {frame:f,weight:w}=clip
    if(w<.001)return
    // VRM 0 faces -Z, so forward lean is negative about X.
    const pitch=-f[0],yaw=f[1],roll=f[2]+turn*.06
    spine.quaternion.slerp(goal.setFromEuler(euler.set(pitch*.6,yaw*.6,roll*.6)),w)
    torso.quaternion.slerp(goal.setFromEuler(euler.set(pitch*.4,yaw*.4,roll*.4)),w)
    chest.multiplyQuaternions(spine.quaternion,torso.quaternion).invert()
    head.quaternion.slerp(goal.setFromEuler(euler.set(f[3],f[4]+turn*.16,f[5],'YXZ')).premultiply(chest),w)
    for(let i=0;i<2;i++){
      const {upper,fore,hand}=arms[i],offset=8+9*i
      // Give sleeves clearance on the wider avatar torsos.
      dir.fromArray(f,offset)
      dir.x=i?Math.min(dir.x,-.15):Math.max(dir.x,.15)
      dir.normalize().applyQuaternion(chest)
      goal.setFromUnitVectors(axis.copy(fore.position).normalize(),dir)
      upper.quaternion.slerp(goal,w)
      dir.fromArray(f,offset+3).normalize().applyQuaternion(chest).applyQuaternion(goal.invert())
      fore.quaternion.slerp(goal.setFromUnitVectors(axis.copy(hand.position).normalize(),dir),w)
    }
  }
}
