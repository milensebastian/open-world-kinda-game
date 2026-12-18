import {detailBatch,wildflowers,type Bloom} from './details'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {terrainHeight,villageRise} from './geography'
import {frontageYaw,houses,lamps,benches,type Footprint} from './planting'

import {townHouse,villageHouse} from './frontages'
import {roofSite,roofWalk} from './terraces'
const details=['detail-awning-wide','detail-dumpster-closed',
 'water-tower','solar-panel-landscape-group']
const names=[...details,'taxi','sedan','van','detail-light-single','detail-bench']
const models=new Map<string,T.Group>()

// Load before roundWorld patches materials and shadow passes.
export async function loadCity(){
 const loader=new GLTFLoader()
 await Promise.all(names.map(async name=>{
   const {scene}=await loader.loadAsync('/city/'+name+'.glb')
   if(name==='detail-awning-wide'||name==='detail-light-single'||name==='detail-dumpster-closed'){
     const base=name==='detail-awning-wide'?'#547874':name==='detail-light-single'?'#586661':'#80997a'
     scene.traverse(obj=>{if(obj instanceof T.Mesh)obj.material=new T.MeshLambertMaterial({color:base})})
   }
   models.set(name,scene)
 }))
}

export function city(scene:T.Scene,lots:Footprint[]){
 const details=detailBatch(scene),blooms:Bloom[]=[]
 // Mesh instances share geometry and materials across the whole island.
 const batches=new Map<T.BufferGeometry,{material:T.Material;matrices:T.Matrix4[]}>()
 function place(name:string,x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
   const model=models.get(name)!.clone()
   const bounds=new T.Box3().setFromObject(model,true)
   const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3())
   model.position.set(-center.x,-bounds.min.y,-center.z)
   const group=new T.Group()
   group.add(model)
   group.scale.set(w/size.x,h/size.y,d/size.z)
   // Preserve round tires despite independent body height and length scaling.
   if(['taxi','sedan','van'].includes(name)){
     const car=details.frame(x,y,z,angle)
     model.children.filter(o=>o.name.startsWith('wheel')).forEach(wheel=>{
       wheel.scale.z*=group.scale.y/group.scale.z
       const side=Math.sign(wheel.position.x)
       const axle=(wheel.position.y-bounds.min.y)*group.scale.y
       const dz=(wheel.position.z-center.z)*group.scale.z
       const outer=side*.6*group.scale.x
       car(outer,axle,dz,.062,.345,.345,'#a9b7b5',1)
       car(outer+side*.034,axle,dz,.037,.215,.215,'#364454',1)
       car(outer+side*.058,axle,dz,.022,.083,.083,'#dfd8ba',1)
       for(let j=0;j<5;j++){
         const a=j*2*Math.PI/5
         car(outer+side*.054,axle+.079*Math.sin(a),dz+.079*Math.cos(a),.013,.024,.024,'#e6deca',1)
       }
     })
   }
   group.position.set(x,y,z)
   group.rotation.y=angle
   group.updateMatrixWorld(true)
   group.traverse(o=>{
     if(!(o instanceof T.Mesh))return
     if(!batches.has(o.geometry)){
       const material=o.material.clone()
       material.onBeforeCompile=o.material.onBeforeCompile
       batches.set(o.geometry,{material,matrices:[]})
     }
     batches.get(o.geometry)!.matrices.push(o.matrixWorld.clone())
   })
 }
 const footing=new T.MeshStandardMaterial({color:'#88929b'})
 const slab=new T.BoxGeometry()
 houses.forEach(([x,z,w,h,d,angle],i)=>{
   const outer=angle!==undefined
   const yaw=frontageYaw(x,z,angle)
   const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw))
   const y=outer?terrainHeight(x,z)+.1:villageRise(x,z)
   lots.push({x,z,w:w*c+d*s,d:d*c+w*s})
   if(!outer){
     const terrace=roofSite(x,z)
     townHouse(details.frame,i,x,y,z,w,h,d,yaw,terrace)
     place('detail-awning-wide',x+Math.sin(yaw)*(d/2+.66),y+2.61,z+Math.cos(yaw)*(d/2+.66),w*.85,.49,1.22,yaw)
     if(!terrace&&h>=18){
       if(i%2)place('water-tower',x+w*.23,y+h+.12,z,2.14,3.41,2.14,yaw)
       else place('solar-panel-landscape-group',x,y+h+1.31,z,w*.48,1.18,d*.49,yaw)
     }
     const lateral=(z<0?-1:1)*w*.35
     if(i%4===2){
       const binX=x+Math.cos(yaw)*lateral+Math.sin(yaw)*(d/2+.63),binZ=z+Math.cos(yaw)*(d/2+.63)-Math.sin(yaw)*lateral
       place('detail-dumpster-closed',binX,y,binZ,1.28,1.14,.92,yaw)
       lots.push({x:binX,z:binZ,w:1.28*c+.92*s,d:.92*c+1.28*s})
     }
     return
   }
   const base=new T.Mesh(slab,footing)
   base.scale.set(w+.15,3,d+.15)
   base.position.set(x,y-1.5,z)
   base.rotation.y=yaw
   base.updateMatrix()
   if(!batches.has(slab))batches.set(slab,{material:footing,matrices:[]})
   batches.get(slab)!.matrices.push(base.matrix.clone())
   villageHouse(details.frame,i,x,y,z,w,h,d,yaw)
   if(i%4===0){
     const out=d/2+.53
     place('detail-awning-wide',x+Math.sin(yaw)*out,y+2.45,z+Math.cos(yaw)*out,w*.74,.52,1.06,yaw)
   }else{
     const facade=details.frame(x,y,z,yaw)
     const dx=(i%2?1:-1)*w*.294,dz=d/2+.19
     facade(dx,.83,dz,1.22,.22,.38,'#b37557')
     for(let j=-3;j<=3;j++){
       const u=dx+j*.15
       blooms.push({x:x+Math.cos(yaw)*u+Math.sin(yaw)*dz,z:z+Math.cos(yaw)*dz-Math.sin(yaw)*u,y:y+.95,s:.167,color:['#ffd054','#ed7167','#fff7da','#fa99ae'][(i+j+4)%4]})
     }
   }
 })
 for(const [x,z] of lamps)place('detail-light-single',x,terrainHeight(x,z)+.1,z,.55,4.2,1.1)
 for(const [x,z] of benches)place('detail-bench',x,terrainHeight(x,z)+.12,z,2,1,.66)
 for(const [i,[x,z]] of [[16.5,-3.46],[-16.5,3.46],[16.5,3.46]].entries()){
   place(['taxi','sedan','van'][i],x,terrainHeight(x,z)+.175,z,1.64,i===2?1.92:1.48,4,z<0?1.57:-1.57)
   const van=i===2
   const car=details.frame(x,terrainHeight(x,z)+.175,z,z<0?1.57:-1.57)
   for(const end of [-1,1]){
     car(0,.38,end*1.985,.51,.165,.048,'#273749')
     car(0,.38,end*2.014,.455,.122,.019,'#ffefc8')
     for(let k=0;k<5;k++)car((k-2)*.068,.38,end*2.028,.033,.066,.01,'#263648')
   }
   const body=van?'#536893':i===0?'#e99a33':'#9caaba'
   for(const side of [-1,1]){
     car(side*.81,.96,.62,.25,.055,.08,'#343945')
     car(side*.925,.995,.62,.126,.125,.186,body)
     car(side*.925,.995,.52,.11,.095,.016,'#a7c6d0')
     for(const dz of [-.72,.12])car(side*.767,.78,dz,.105,.042,.17,'#394451')
     for(const end of [-1,1]){
       car(side*.54,.56,end*1.949,.29,.127,.078,end>0?'#fff8ce':'#d24632')
     }
     if(van)car(side*.54,1.944,-.12,.055,.09,2.55,'#364254')
   }
   if(van)for(const dz of [-1.23,-.33,.87])car(0,2,dz,1.22,.056,.075,'#586577')
   for(let k=0;k<4;k++)car(0,.55+k*.053,1.963,.61,.028,.088,'#304252')
   lots.push({x,z,w:4,d:1.64})
 }
 roofWalk(details.frame)
 details.flush();wildflowers(scene,blooms)
 for(const [geometry,{material,matrices}] of batches){
   const batch=new T.InstancedMesh(geometry,material,matrices.length)
   matrices.forEach((matrix,i)=>batch.setMatrixAt(i,matrix))
   batch.castShadow=batch.receiveShadow=true
   scene.add(batch)
 }
}
