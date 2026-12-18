import {detailBatch,wildflowers,type Bloom} from './details'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {terrainHeight,villageRise} from './geography'
import {houses,lamps,benches,type Footprint} from './planting'

const blocks=['a','c','e','h','k','skyscraper-a','skyscraper-c'].map(s=>'building-'+s)
const homes=['a','d','f','i','m','r','u'].map(s=>'building-type-'+s)
const details=['door-type-b','detail-awning-wide','balcony-type-a','detail-dumpster-closed',
 'water-tower','solar-panel-landscape-group','chimney-small','detail-tank']
const names=[...details,...homes,...blocks,'taxi','sedan','van','detail-light-single','detail-bench']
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
   if(name.startsWith('building-')){
     scene.traverse(obj=>{
       if(!(obj instanceof T.Mesh))return
       const m=obj.material as T.MeshStandardMaterial
       m.onBeforeCompile=shader=>{
         shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
           #include <map_fragment>
           vec3 tex=diffuseColor.rgb;
           float lum=dot(tex,vec3(.24,.65,.11));
           vec3 plaster=mix(vec3(.136,.173,.17),vec3(.472,.49,.408),smoothstep(.15,.34,lum));
           plaster+=.081*step(.72,lum);
           float saturation=max(max(tex.r,tex.g),tex.b)-min(min(tex.r,tex.g),tex.b);
           diffuseColor.rgb=mix(plaster,tex,.16+.54*smoothstep(.11,.32,saturation));
         `)
       }
     })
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
   const yaw=(angle??0)+(z>0?Math.PI:0)
   const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw))
   const y=outer?terrainHeight(x,z)+.1:villageRise(x,z)
   lots.push({x,z,w:w*c+d*s,d:d*c+w*s})
   const facade=details.frame(x,y,z,yaw)
   // Window planters, wall-mounted lights and address plaques.
   const depth=d/2
   const trim=['#42746c','#964739','#3d5871','#8d6444'][i%4]
   const level=outer&&i%4!==0?.8:1.05
   const planter=(i%2?1:-1)*w*.29
   facade(planter,level,depth+.16,1.22,.22,.38,trim)
   facade(planter,level+.105,depth+.16,1.26,.055,.41,'#ba7955')
   for(const side of [-1,1])facade(planter+side*.42,level-.16,depth+.09,.055,.2,.21,'#354451')
   for(let j=0;j<7;j++){
     const dx=planter+(j-3)*.155,dz=depth+.16+.045*Math.sin(j*2)
     blooms.push({x:x+Math.cos(yaw)*dx+Math.sin(yaw)*dz,z:z+Math.cos(yaw)*dz-Math.sin(yaw)*dx,y:y+level+.115,s:.167,color:['#ffd054','#ed7167','#fff7da','#fa99ae'][(i+j)%4]})
   }
   facade(-.95,1.54,depth+.15,.28,.19,.08,trim)
   for(let j=0;j<3;j++)facade(-1.03+j*.074,1.54,depth+.2,.033,.08,.015,'#fff0d0')
   facade(.96,2.15,depth+.135,.11,.29,.31,'#384452')
   facade(.96,2.13,depth+.32,.19,.25,.18,'#ffdc8c')
   for(const h of [2,2.28])facade(.96,h,depth+.32,.23,.05,.22,'#394456')
   if(!outer){
     place(blocks[i%blocks.length],x,y,z,w,h,d,yaw)
     const face=z<0?1:-1,front=z+face*d/2
     place('door-type-b',x,y+.04,front+face*.14,1.49,2.58,.23,yaw)
     place('detail-awning-wide',x,y+2.46,front+face*.66,w*.85,.55,1.22,yaw)
     for(let level=4.55;level<h-1.8;level+=3.3){
       place('balcony-type-a',x+Math.cos(level+i)*w*.16,y+level,front+face*.38,w*.58,1.03,.87,yaw)
     }
     const roof=y+h-.19
     if(i%5===0)place('water-tower',x,roof,z,2.65,4.1,2.65,yaw)
     else if(i%3===1)place('solar-panel-landscape-group',x,roof,z,w*.78,1.45,d*.74,yaw)
     else place('detail-tank',x-.8,roof,z,1.87,2.13,1.87,yaw)
     place('chimney-small',x+w*.34,roof,z-d*.28,.63,1.85,.63)
     if(i%4===2){
       const binX=x-w*.35,binZ=front+face*.63
       place('detail-dumpster-closed',binX,y,binZ,1.28,1.14,.92,yaw)
       lots.push({x:binX,z:binZ,w:1.28,d:.92})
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
   const shop=i%4===0
   if(shop){
     const out=d/2+.53
     place('detail-awning-wide',x+Math.sin(yaw)*out,y+2.45,z+Math.cos(yaw)*out,w*.74,.52,1.06,yaw)
     place('detail-tank',x,y+h*1.9-.25,z,1.4,1.75,1.4,yaw)
   }
   place(shop?blocks[i%5]:homes[i%homes.length],x,y,z,w,shop?h*1.9:h,d,yaw)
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
 details.flush();wildflowers(scene,blooms)
 for(const [geometry,{material,matrices}] of batches){
   const batch=new T.InstancedMesh(geometry,material,matrices.length)
   matrices.forEach((matrix,i)=>batch.setMatrixAt(i,matrix))
   batch.castShadow=batch.receiveShadow=true
   scene.add(batch)
 }
}
