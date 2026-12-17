import * as T from 'three'
import {bridges,creekZ,terrainHeight,walkHeight} from './geography'
import {seeded} from './paint'

export function creek(scene:T.Scene){
  const random=seeded(991)
  const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,10),new T.IcosahedronGeometry(.5,0)]
  const groups=shapes.map(()=>[] as {mat:T.Matrix4;color:string}[])
  const obj=new T.Object3D()
  function put(x:number,y:number,z:number,w:number,h:number,d:number,color:string,kind=0,tilt=0,roll=0){
    obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(tilt,0,roll)
    obj.updateMatrix();groups[kind].push({mat:obj.matrix.clone(),color})
  }
  for(const b of bridges){
    const count=32,step=2*b.half/count,rail=b.width/2-.13
    const level=(z:number)=>walkHeight(b.x,T.MathUtils.clamp(z,b.z-b.half,b.z+b.half))+.11
    for(let i=0;i<=count;i++){
      const z=b.z-b.half+i*step,y=level(z)
      if(i<count){
        const mid=z+step/2,dy=level(z+step)-y,angle=-Math.atan2(dy,step)
        put(b.x,level(mid)-.08,mid,b.width,.16,step-.009,['#be8960','#c9966b','#af7955','#d3a378'][i%4],0,angle)
        for(const s of [-1,1]){
          const x=b.x+s*rail
          put(x,level(mid)-.28,mid,.22,.34,step+.012,'#563f39',0,angle)
          for(const h of [.49,1.02])put(x,level(mid)+h,mid,.14,.105,step+.012,h>.6?'#a45639':'#684438',0,angle)
          put(x-s*.18,level(mid),mid,.048,.014,.048,'#514644',1)
        }
      }
      if(i%4)continue
      for(const s of [-1,1]){
        const x=b.x+s*rail
        put(x,y+.43,z,.165,1.43,.165,'#794637')
        put(x,y+1.14,z,.22,.08,.22,'#344453')
        put(x,y+1.19,z,.16,.024,.16,'#e5b870')
        for(const h of [.12,.86])put(x,y+h,z,.177,.067,.177,'#39464a')
        if(i%8)continue
        const foot=terrainHeight(x,z)-.28
        put(x,y-.17-(y-foot)/2,z,.31,y-foot,.34,'#604338')
        put(x,Math.min(foot+.28,y-.41),z,.57,.7,.62,'#87837a')
        if(i===0||i===count){
          put(x,y+1.34,z,.17,.3,.17,'#ffda81')
          put(x,y+1.51,z,.28,.07,.28,'#354351')
        }
      }
      if(i%8===0)put(b.x,y-.39,z,b.width+.14,.2,.24,'#493731')
    }
  }
  for(let i=0;i<460;i++){
    const x=-172+random()*131,s=i%2?1:-1,z=creekZ(x)+s*(2.12+random()*.7)
    if(bridges.some(b=>Math.abs(x-b.x)<b.width/2+.5))continue
    const y=terrainHeight(x,z),r=.18+random()*.52
    if(i%3)put(x,y+.03,z,r,r*.76,r*1.24,i%2?'#8a9280':'#aca58c',2,random())
    else for(let j=-2;j<=2;j++){
      const h=.53+random()*.58
      put(x+j*.07,y+h*.42,z,.04,h,.05,j%2?'#83954d':'#486e48',0,.12*s,-j*.14)
      if(j===0)put(x,y+h*.92,z+h*.06*s,.085,.23,.085,'#995938',1,.12*s)
    }
  }
  groups.forEach((items,k)=>{
    const mesh=new T.InstancedMesh(shapes[k],new T.MeshLambertMaterial(),items.length)
    items.forEach(({mat,color},i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,new T.Color(color))})
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
  })
}
