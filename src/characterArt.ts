import {stemZ,wheelbase} from './bicycle'
import {retarget} from './mocap'
import {locomotion,type FloorSample} from './locomotion'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'
import {pose,type Activity} from './poses'

import {profile,models as names} from './profiles'
import {wardrobe,equipment} from './wardrobe'

const models:T.Group[]=[]
export async function loadPeople(){
  const loader=new GLTFLoader()
  await Promise.all(names.map(async (key,index)=>{
    const {scene}=await loader.loadAsync('/people/'+key+'.glb')
    models[index]=scene
  }))
}

export function person(role:number){
  const identity=profile(role)
  const {job,model:variant,size}=identity
  const avatar=clone(models[variant])
  const root=new T.Group()
  root.add(avatar)
  root.scale.setScalar(size)
  // VRM 0 faces -Z. Leave the game heading, camera and collision frame unchanged.
  avatar.rotation.y=Math.PI
  if(identity.haircut!==variant){
    const donor=models[identity.haircut]
    const origin=donor.getObjectByName('J_Bip_C_Head')!.getWorldPosition(new T.Vector3())
    const style=new T.Group()
    const source=donor.getObjectByName('Hair001')!
    source.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      const lock=new T.Mesh(o.geometry,o.material)
      lock.position.copy(origin).negate()
      style.add(lock)
    })
    style.scale.setScalar(variant===2?.94:1.01)
    avatar.getObjectByName('Hair001')!.removeFromParent()
    avatar.getObjectByName('J_Bip_C_Head')!.add(style)
  }
  const faces:T.SkinnedMesh[]=[]
  avatar.traverse(mesh=>{
    if(!(mesh instanceof T.Mesh))return
    mesh.castShadow=mesh.receiveShadow=true
    mesh.frustumCulled=false
    const m:T.MeshStandardMaterial=mesh.material=mesh.material.clone()
    if(role){
      const hair=m.name.includes('HAIR')
      const upper=/Tops|AccessoryNeck/.test(m.name)
      const lower=/Bottoms|Shoes/.test(m.name)
      if(m.name.includes('SKIN'))m.color.multiply(new T.Color(identity.skin))
      if(hair||upper||lower){
        // Re-dye the painted fabric or strands while retaining their light
        // and dark detail, including on very dark source materials.
        const dye=new T.Color(hair?identity.hair:upper?identity.top:identity.lower)
        m.onBeforeCompile=shader=>{
          shader.uniforms.dye={value:dye}
          shader.uniforms.hairDye={value:hair?1:0}
          shader.fragmentShader='uniform vec3 dye; uniform float hairDye;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
            #include <map_fragment>
            float fabric=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
            vec3 pigment=dye*(.22+1.22*sqrt(fabric));
            diffuseColor.rgb=mix(diffuseColor.rgb,pigment,mix(.62,.89,hairDye));`)
        }
      }
    }
    if(!role&&/HAIR|Tops|Bottoms|Shoes/.test(m.name)){
      const cloth=/Tops/.test(m.name)?'#26393d':/Shoes/.test(m.name)?'#293239':'#202933'
      m.color.set(cloth)
      m.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          vec3 baseInk=diffuseColor.rgb;
          #include <map_fragment>
          float fold=dot(diffuseColor.rgb,vec3(.3,.6,.1))/max(.001,dot(baseInk,vec3(.3,.6,.1)));
          diffuseColor.rgb=baseInk*(.8+.55*smoothstep(.05,.13,fold));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.76,.59),smoothstep(.54,.8,fold));
        `)
      }
    }
    // Preserve painted facial highlights in shadow.
    m.emissiveMap=m.map
    m.emissive.copy(m.color).multiplyScalar(m.name.includes('FACE')?.23:.11)
    if(m.transparent){m.alphaTest=.25;m.transparent=false}
    if(mesh instanceof T.SkinnedMesh&&mesh.morphTargetInfluences)faces.push(mesh)
  })
  const bone=(name:string)=>avatar.getObjectByName('J_Bip_'+name) as T.Bone
  const hips=bone('C_Hips'),spine=bone('C_Spine'),neck=bone('C_Head')
  const boneChest=bone('C_Chest')
  const hipY=hips.position.y
  const target=new T.Vector3(),upperDir=new T.Vector3(),foreDir=new T.Vector3()
  const localRotation=new T.Quaternion()
  // Solve the elbow triangle in shoulder space with the wrist just behind
  // each grip. The same bicycle is shared by different arm lengths.
  function holdBar(i:number,blend:number,steer:number){
    const {upper,fore,hand}=limbs[i],side=i?1:-1
    const a=fore.position.length(),b=hand.position.length()
    const gripX=side*.228,reachZ=stemZ-.035-wheelbase/2
    target.set(gripX*Math.cos(steer)+reachZ*Math.sin(steer),1.095,
      wheelbase/2-gripX*Math.sin(steer)+reachZ*Math.cos(steer))
    root.localToWorld(target)
    upper.parent!.worldToLocal(target).sub(upper.position)
    const reach=T.MathUtils.clamp(target.length(),Math.abs(a-b)+.001,a+b-.001)
    target.normalize()
    const along=(a*a+reach*reach-b*b)/(2*reach)
    upperDir.set(-side*.32,-1,.05)
    upperDir.addScaledVector(target,-upperDir.dot(target)).normalize()
    upperDir.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(target,along)
    foreDir.copy(target).multiplyScalar(reach).sub(upperDir)
    upperDir.normalize()
    foreDir.normalize()
    const point=(bone:T.Bone,axis:T.Vector3,goal:T.Vector3)=>{
      target.copy(axis).normalize().applyQuaternion(bone.quaternion)
      localRotation.setFromUnitVectors(target,goal).multiply(bone.quaternion)
      bone.quaternion.slerp(localRotation,blend)
    }
    point(upper,fore.position,upperDir)
    foreDir.applyQuaternion(localRotation.copy(upper.quaternion).invert())
    point(fore,hand.position,foreDir)
  }
  const limbs=['R','L'].map(side=>{
    const get=(name:string)=>bone(side+'_'+name)
    const fingers=['Index','Middle','Ring','Little'].flatMap((digit,d)=>
      [1,2,3].map(j=>({joint:get(digit+j),curl:(.82+d*.12)*(j===2?1.15:.78)}))
    ).filter(f=>f.joint)
    return {fingers,upper:get('UpperArm'),fore:get('LowerArm'),thigh:get('UpperLeg'),shin:get('LowerLeg'),foot:get('Foot'),hand:get('Hand')}
  })
  neck.scale.multiplyScalar(role?1.13+role%3*.025:1.12)
  wardrobe(identity,neck,bone('C_UpperChest'))
  const tools=equipment(identity,root,limbs.map(l=>l.hand))
  const broom=job==='cleaner'?new T.Group():null
  const grip=new T.Vector3()
  if(broom){
    const shaft=new T.Mesh(new T.CylinderGeometry(.016,.018,1.46,8),new T.MeshLambertMaterial({color:'#967143'}))
    shaft.position.y=-.38
    const brush=new T.Mesh(new T.CylinderGeometry(.055,.16,.22,10),new T.MeshLambertMaterial({color:'#deae64'}))
    brush.position.y=-1.16
    brush.scale.z=.52
    broom.add(shaft,brush)
    root.add(broom)
  }
  // Soft contact shading remains visible beyond the downtown shadow camera.
  const shadowGeo=new T.CircleGeometry(.34,24)
  const shadowMat=new T.MeshBasicMaterial({color:'#142034',transparent:true,depthWrite:false})
  shadowMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 discUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','discUV=uv;\n#include <begin_vertex>')
    shader.fragmentShader='varying vec2 discUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=1.-smoothstep(.1,.5,length(discUV-.5));\n#include <opaque_fragment>')
  }
  const shadow=new T.Mesh(shadowGeo,shadowMat)
  shadow.rotation.x=-Math.PI/2
  shadow.position.y=.018
  shadow.scale.set(1,.7,1)
  root.add(shadow)
  const pair=()=>[new T.Group(),new T.Group()]
  const rig={body:new T.Group(),head:new T.Group(),arms:pair(),elbows:pair(),legs:pair(),knees:pair()}
  const drive=pose(rig,role,job)
  const sole=variant===1?.055:0
  const steps=locomotion(hips,limbs,size,role)
  const applyCapture=retarget()
  let riding=0,sitting=0,grounded=1,swim=0,grasp=0
  let lastX=root.position.x,lastZ=root.position.z
  function animate(action:Activity,phase:number,speed:number,time:number,dt:number,turn=0,lift=0,floor?:FloorSample,dx=root.position.x-lastX,dz=root.position.z-lastZ,steer=0){
    const gait=steps.update(action,speed,dt,root.rotation.y,lift,floor,dx,dz,time*1.04)
    lastX=root.position.x;lastZ=root.position.z
    drive(action,phase,speed,time,dt,turn,lift,gait)
    grounded=T.MathUtils.damp(grounded,gait.planted?1:0,24,dt)
    swim=T.MathUtils.damp(swim,action==='swim'?1:0,9,dt)
    riding=T.MathUtils.damp(riding,action==='ride'?1:0,18,dt)
    sitting=T.MathUtils.damp(sitting,action==='sit'?1:0,15,dt)
    const gripTarget=action==='ride'?.94:action==='work'||action==='sweep'?.53:action==='wave'||action==='swim'?.06:.24+.4*gait.run*gait.weight
    grasp=T.MathUtils.damp(grasp,gripTarget,13,dt)
    const b=rig.body.rotation
    hips.position.x=steps.center+grounded*gait.shift
    hips.rotation.x=-.83*swim
    spine.rotation.set(-b.x-riding*.29-.27*swim,b.y*.65+.19*swim*Math.sin(time*3),-b.z*.6)
    boneChest.rotation.set(-.012*Math.sin(time*1.48+role),b.y*.35,-b.z*.4)
    neck.rotation.set(-rig.head.rotation.x+riding*.12+.84*swim,rig.head.rotation.y,b.z*.48)
    hips.position.y=hipY+sole+T.MathUtils.lerp(rig.body.position.y,gait.drop,grounded)+.29*swim+(1.08-hipY-sole-.17)*riding+(.65-hipY-sole+.13)*sitting
    hips.position.z=.13*riding
    for(let i=0;i<2;i++){
      const {upper,fore,thigh,shin,foot}=limbs[i],side=i?1:-1
      const arm=rig.arms[i].rotation
      // Lower the T-pose, then bend the elbow in its local frame.
      upper.rotation.set(-arm.x-.20*riding,0,side*1.39-arm.z-side*.055*riding)
      fore.rotation.set(0,side*rig.elbows[i].rotation.x,0)
      if(riding>.001)holdBar(i,riding,steer)
      const hip=rig.legs[i].rotation.x,knee=rig.knees[i].rotation.x
      thigh.rotation.set(-hip,0,-side*(.035+.045*riding))
      shin.rotation.x=-knee
      foot.rotation.x=(hip+knee)*Math.max(riding,sitting)-.45*swim
      steps.solve(i,gait.drop,grounded)
      if(riding>.001)steps.pedal(i,phase,riding)
      limbs[i].hand.rotation.z=side*(.09*gait.weight+.07*Math.sin(gait.phase)*gait.weight)
      limbs[i].hand.rotation.x=.12*gait.drive
      for(const {joint,curl} of limbs[i].fingers)joint.rotation.z=side*grasp*curl
    }
    applyCapture(gait.clip,spine,boneChest,neck,limbs,turn)
    shadow.visible=action!=='jump'&&action!=='ride'&&action!=='swim'
    shadowMat.opacity=.29
    if(broom){
      broom.visible=action==='sweep'
      if(broom.visible){
        limbs[1].hand.getWorldPosition(grip)
        root.worldToLocal(grip)
        broom.position.copy(grip)
        broom.rotation.set(-Math.acos(T.MathUtils.clamp(grip.y/1.26,0,1)),0,.08*Math.sin(time*3))
      }
    }
    tools?.(action,time)
    const blink=Math.max(0,1-Math.abs((time+role*.71+.32*Math.sin(time*.66+role))%(3.7+role%7*.18)-2)*12)
    for(const mesh of faces){
      const weights=mesh.morphTargetInfluences!
      weights[0]=blink
      weights[1]=action==='talk'?.28+.23*Math.sin(time*16):0
    }
  }
  animate('idle',0,0,0,.2)
  return {root,animate,profile:identity}
}
