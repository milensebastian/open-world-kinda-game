import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {countryPlaces,forestDensity,lakes} from './countryPlan'
import {countryHomes,houses,type Footprint} from './planting'
import {paths,nearTrail,terrainHeight,seaLevel} from './geography'
import {seeded} from './paint'

export function countryside(scene:T.Scene,planting:{free:(x:number,z:number,r:number)=>boolean},lots:Footprint[]){
 const connectors:[number,number][][]=[]
 const random=seeded(11928),parts=new Map<string,T.BufferGeometry[]>()
 function add(g:T.BufferGeometry,color:string,x:number,y:number,z:number){
   g.translate(x,y,z);if(!parts.has(color))parts.set(color,[]);parts.get(color)!.push(g)
 }
 function box(x:number,y:number,z:number,w:number,h:number,d:number,color:string){
   add(new T.BoxGeometry(w,h,d),color,x,y,z)
 }
 function strip(points:[number,number][],width:number,color:string){
   const vertices:number[]=[],ids:number[]=[]
   points.forEach(([x,z],i)=>{
     const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1
     for(const side of [-1,1]){const xx=x+dz/len*width*side/2,zz=z-dx/len*width*side/2;vertices.push(xx,terrainHeight(xx,zz)+.085,zz)}
     if(i){const q=i*2;ids.push(q-2,q,q+1,q-2,q+1,q-1)}
   })
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(ids);g.computeVertexNormals();add(g,color,0,0,0)
 }
 for(const home of countryHomes){
   const h=houses.find(h=>h[0]===home.x&&h[1]===home.z)!,[x,z,w,,d]=h,sign=z<0?1:-1
   const front:[number,number]=[x+Math.sin(home.angle)*sign*(d/2+.5),z+Math.cos(home.angle)*sign*(d/2+.5)]
   let destination=paths[0][0],distance=Infinity
   for(const path of paths)for(const point of path){const r=Math.hypot(front[0]-point[0],front[1]-point[1]);if(r<distance){distance=r;destination=point}}
   const connects=Array.from({length:20},(_,i)=>[front[0]+(destination[0]-front[0])*i/19,front[1]+(destination[1]-front[1])*i/19] as [number,number])
   if(!connects.some(([px,pz])=>lots.some(b=>b.x!==x&&Math.abs(px-b.x)<b.w/2+.4&&Math.abs(pz-b.z)<b.d/2+.4)))connectors.push(connects)
   for(const side of [-1,1])for(let i=0;i<6;i++){
     const lx=side*(w/2+1.1),lz=-d/2+i*(d+1)/5
     const px=x+lx*Math.cos(home.angle)+lz*Math.sin(home.angle),pz=z-lx*Math.sin(home.angle)+lz*Math.cos(home.angle)
     if(nearTrail(px,pz,1.5))continue
     const y=terrainHeight(px,pz)
     box(px,y+.4,pz,.10,.8,.10,'#8c8067')
     const g=new T.IcosahedronGeometry(.36,1);g.scale(1,.65,1)
     add(g,i%2?'#778456':'#879666',px,y+.24,pz)
   }
 }
 countryPlaces.forEach((place,index)=>{
   let sx=place.x+2.7,sz=place.z+2.7
   for(let i=0;i<24;i++){
     const a=i*Math.PI/12,x=place.x+Math.cos(a)*4,z=place.z+Math.sin(a)*4
     if(!nearTrail(x,z,1.8)&&!lots.some(b=>Math.abs(x-b.x)<b.w/2+1&&Math.abs(z-b.z)<b.d/2+1)){sx=x;sz=z;break}
   }
   const y=terrainHeight(sx,sz)
   box(sx,y+.9,sz,.11,1.8,.11,'#807056')
   const c=document.createElement('canvas');c.width=512;c.height=128
   const ctx=c.getContext('2d')!;ctx.fillStyle='#e3dcc3';ctx.fillRect(0,0,512,128)
   ctx.fillStyle='#43594a';ctx.font='bold 43px Georgia';ctx.textAlign='center';ctx.fillText(place.name,256,56)
   ctx.font='23px Georgia';ctx.fillText({forest:'Woodland walks',farm:'Orchards & harvest gardens',lake:'Lakeside cottages',coast:'Coastal village'}[place.theme],256,96)
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
   const sign=new T.Mesh(new T.PlaneGeometry(3.2,.8),new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:1}))
   sign.position.set(sx,y+1.65,sz);scene.add(sign)
   if(place.theme==='farm'){
     const fx=place.x+23,fz=place.z+12
     for(let row=0;row<10;row++){
       const points=Array.from({length:20},(_,j)=>[fx+row*.86,fz+j*.75] as [number,number])
       if(points.some(([x,z])=>nearTrail(x,z,2)||!planting.free(x,z,.25)))continue
       strip(points,.65,row%3?'#97935e':'#b2a36a')
       for(const [x,z] of points){
         const y=terrainHeight(x,z),g=new T.IcosahedronGeometry(.22,0);g.scale(1,1.6,1)
         add(g,index%2?'#a49b56':'#7f9153',x,y+.25,z)
       }
     }
   }
 })
 // Exposed rock groups give the ridges a recognizable silhouette.
 for(const [cx,cz] of [[-102,-94],[-98,116],[139,101]]){
   for(let i=0;i<32;i++){
     const x=cx+(random()-.5)*23,z=cz+(random()-.5)*22
     if(nearTrail(x,z,2)||!planting.free(x,z,1))continue
     const g=new T.DodecahedronGeometry(1,0);g.scale(1+random()*2,1+random()*3,1+random()*2)
     g.rotateY(random()*6.28);add(g,i%3?'#9c9c89':'#b4b29c',x,terrainHeight(x,z)+.2,z)
   }
 }
 for(const lake of lakes)for(let i=0;i<180;i++){
   const a=random()*6.28,r=.98+random()*.25,x=lake.x+Math.cos(a)*lake.rx*r,z=lake.z+Math.sin(a)*lake.rz*r
   const y=terrainHeight(x,z);if(y<seaLevel-.3||y>seaLevel+1.6||nearTrail(x,z,1.2))continue
   add(new T.CylinderGeometry(.013,.024,.7+random()*.5,4),'#8e9a68',x,y+.4,z)
 }
 for(const [color,geometries] of parts){
   const meshes=geometries.map(g=>g.index?g.toNonIndexed():g)
   // All detail uses positions and normals only.
   meshes.forEach(g=>g.deleteAttribute('uv'))
   const mesh=new T.Mesh(mergeGeometries(meshes),new T.MeshStandardMaterial({color,roughness:1,side:T.DoubleSide}))
   mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
   for(const g of new Set([...geometries,...meshes]))g.dispose()
 }
 return connectors
}
