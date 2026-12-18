import {botanicPark,parkFlowers} from './botanicPark'
import {wildflowers,type Bloom} from './details'
import {streets} from './streets'
import {city} from './city'
import {countryside} from './countryside'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { atmosphere, plaza } from './paint'
import { landscape } from './landscape'
import {frontageYaw,houses,benches,lamps,plantingPlan} from './planting'
import {terrainHeight,villageRise,arrivalClearing,nearTrail} from './geography'
import {woodland} from './woodland'
import {architecture} from './architecture'
export const people=['Town guide','Lab scientist','Workshop engineer','Campus librarian','Garden keeper','Florist','Town courier']
export function scenery(scene:T.Scene){
 const planting=plantingPlan(),forest=woodland(scene),building=architecture(scene)
 let oak:{x:number;z:number}|undefined
 for(const [x,z] of [[-34,9],[-33,14],[-35,12],[-19,19],[-33,-12],[-36,13]]){
   if(planting.tree(x,z,3.8)){forest.tree(x,terrainHeight(x,z),z,1.28,'oak');oak={x,z};break}
 }
 let base:number|undefined
 const elevation=(x:number,z:number)=>base??terrainHeight(x,z)+.09
 const lots:{x:number,z:number,w:number,d:number}[]=[]
 const set=new Map<string,T.BufferGeometry[]>()

 let seed=172;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
 function add(g:T.BufferGeometry,c:string,x:number,y:number,z:number,rx=0,ry=0,rz=0){g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y+elevation(x,z),z);if(!set.has(c))set.set(c,[]);set.get(c)!.push(g)}
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>add(new T.BoxGeometry(w,h,d),c,x,y,z)
 const cyl=(x:number,y:number,z:number,rt:number,rb:number,h:number,c:string,n=16)=>add(new T.CylinderGeometry(rt,rb,h,n),c,x,y,z)
 function ball(x:number,y:number,z:number,w:number,h:number,d:number,c:string){const g=new T.IcosahedronGeometry(1,1);g.scale(w,h,d);add(g,c,x,y,z)}
 plaza(scene)
 city(scene,lots)
 streets(scene,lots,planting)
 for(const [x,z,w,,d,angle] of houses){
   if(angle!==undefined)continue
   base=villageRise(x,z)
   add(new T.BoxGeometry(w+.22,2.1,d+.22),'#818c97',x,-1,z,0,frontageYaw(x,z))
 }
 function tree(x:number,z:number,s:number,blossom=false){
   if(!planting.tree(x,z,2.7*s))return
   forest.tree(x,terrainHeight(x,z),z,s,blossom?'blossom':'oak')
 }
 base=villageRise(0,0)
 cyl(0,.33,0,2.1,2.35,.58,'#b3a88f',32);cyl(0,.64,0,2.06,2.06,.07,'#7ebfc3',32);cyl(0,1.1,0,.28,.48,.9,'#d6c9ae');cyl(0,1.7,0,.99,.34,.4,'#e5d3b1');cyl(0,1.98,0,.085,.17,.75,'#abdcd9');ball(0,2.33,0,.12,.17,.12,'#d8ede6')
 botanicPark(scene,lots)
 function sign(label:string,x:number,y:number,z:number,width:number,base:string){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const ctx=canvas.getContext('2d')!;ctx.fillStyle=base;ctx.fillRect(0,0,512,96);ctx.strokeStyle='#e4d7ad';ctx.lineWidth=3;ctx.strokeRect(6,6,500,84);ctx.font='bold 42px Arial';ctx.fillStyle='#fff4d5';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,49,476);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const mat=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide});const board=new T.Mesh(new T.PlaneGeometry(width,width*96/512),mat);board.position.set(x,y+villageRise(x,z),z);scene.add(board)}
 // Utility lines terminate at the existing street lights, keeping routes clear.
 base=0
 for(const [x,z] of lamps){
   const y=terrainHeight(x,z)+.1
   cyl(x,y+4.64,z,.055,.083,1.88,'#384654',8)
   box(x,y+5.32,z,1.16,.105,.11,'#45505a')
   for(const dx of [-.46,.46])cyl(x+dx,y+5.44,z,.064,.082,.22,'#f4dca2',8)
   cyl(x+.22,y+4.64,z,.18,.18,.49,'#526568',12)
   for(const h of [4.41,4.84])cyl(x+.22,y+h,z,.2,.2,.055,'#354850',12)
 }
 for(const [a,b] of [[0,2],[0,3],[2,1],[3,1],[3,4],[1,5]]){
   for(const dx of [-.46,.46]){
     const ends=[a,b].map(id=>{
       const [x,z]=lamps[id]
       return new T.Vector3(x+dx,terrainHeight(x,z)+5.6,z)
     })
     const mid=ends[0].clone().lerp(ends[1],.5)
     mid.y-=1.04+dx*.38+ends[0].distanceTo(ends[1])*.073
     const line=new T.QuadraticBezierCurve3(ends[0],mid,ends[1])
     add(new T.TubeGeometry(line,22,.021,5,false),'#303e46',0,0,0)
   }
 }
 // Fold-out bread counter along the shopfront, inside the market verge.
 base=villageRise(-6.95,-4.94)
 box(-6.95,.7,-4.94,1.65,.12,.49,'#a67b55')
 for(const x of [-7.58,-6.33])box(x,.39,-4.94,.11,.65,.36,'#85664c')
 for(let i=0;i<6;i++){const x=-7.55+(i%3)*.31,z=-5.02+Math.floor(i/3)*.2
   ball(x,.839,z,.15,.087,.09,'#d7a364');box(x,.918,z,.085,.011,.028,'#efcf95')}
 sign('OVEN WARM  •  DAILY LOAVES',-6.95,.59,-4.68,1.59,'#965f47')
 sign('Cycle repairs  ·  East lane',9,1.65,-7.41,1.44,'#5e7973')

 // Screen-printed notice outside the bakery.
 const poster=document.createElement('canvas');poster.width=192;poster.height=256
 const ink=poster.getContext('2d')!
 ink.fillStyle='#e8d5ad';ink.fillRect(0,0,192,256);ink.strokeStyle='#915b49';ink.lineWidth=4;ink.strokeRect(9,9,174,238)
 ink.textAlign='center';ink.fillStyle='#774535';ink.font='bold 22px Georgia';ink.fillText('MARKET DAY',96,47)
 ink.fillStyle='#ab744c';ink.beginPath();ink.ellipse(96,125,64,31,-.35,0,Math.PI*2);ink.fill()
 ink.strokeStyle='#f4dca6';ink.lineWidth=6
 for(let i=0;i<3;i++){ink.beginPath();ink.moveTo(65+i*22,116-i*6);ink.quadraticCurveTo(75+i*22,128-i*6,73+i*22,141-i*6);ink.stroke()}
 ink.font='bold 15px Georgia';ink.fillStyle='#505e4c';ink.fillText('FRESH FROM THE OVEN',96,199);ink.fillText('CENTRAL PLAZA',96,224)
 const paper=new T.CanvasTexture(poster);paper.colorSpace=T.SRGBColorSpace
 const notice=new T.Mesh(new T.PlaneGeometry(.63,.84),new T.MeshBasicMaterial({map:paper}))
 notice.position.set(-6.82,1.63+villageRise(-8,-9),-6.34);scene.add(notice)
 // Reading terrace and colonnade outside the campus library.
 base=villageRise(-6,-29)
 box(-6,.17,-24.5,7.7,.32,2.7,'#d3c29e');for(const x of [-9,-7,-5,-3]){cyl(x,1.7,-23.6,.15,.22,3.2,'#e4d6b4');cyl(x,3.33,-23.6,.28,.28,.2,'#cfbc97')}box(-6,3.54,-24.3,7.5,.35,2.5,'#b7a783')
 // The laboratory has a glass annex and a row of turquoise instruments.
 base=villageRise(24,-6)
 box(29.4,1.35,-5.8,2.4,2.7,3.7,'#699598');lots.push({x:29.4,z:-5.8,w:2.4,d:3.7});for(const x of [28.5,29.4,30.3])box(x,1.4,-3.91,.08,2.8,.1,'#dedbc6');box(29.4,2.85,-5.8,2.7,.24,4,'#486b69')
 for(const side of [-1,1]){
   for(let j=0;j<3;j++){
     const xx=29.4+(j-1)*.78
     building.pane(xx,base+1.46,-5.8+side*1.86,.70,2.36,side===1?0:Math.PI)
   }
   for(let j=0;j<4;j++)building.pane(29.4+side*1.21,base+1.46,-5.8+(j-1.5)*.90,.82,2.36,side*Math.PI/2)
 }
 // Thin overflow streams, separate limestone lips and concentric water highlights.
 base=villageRise(0,0)
 for(const [radius,y] of [[2.13,.65],[1.01,1.87],[.44,1.15]]){
   add(new T.TorusGeometry(radius,.066,6,48),'#e5d8b9',0,y,0,Math.PI/2)
 }
 for(let i=0;i<14;i++){
   const angle=i/14*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle)
   const curve=new T.QuadraticBezierCurve3(new T.Vector3(c*.83,1.87,s*.83),new T.Vector3(c*1.24,1.99,s*1.24),new T.Vector3(c*1.42,.69,s*1.42))
   add(new T.TubeGeometry(curve,8,.022,4,false),'#c0e4df',0,0,0)
 }
 for(const radius of [1.32,1.58,1.88])add(new T.TorusGeometry(radius,.016,4,48),'#a4d5ce',0,.687,0,Math.PI/2)
 for(const [x,z,s] of [[-10,-2,1.03],[10,-3,1.19],[-12,3,.94],[11,3,.91],[-26,-3,1.13],[-32,3,1.05],[-11,-24,1.08],[12,-22,.96],[-4.6,-10.6,1.18],[4.3,-12.7,1.05],[-4.7,-18,.96],[4.9,-23,.97]])tree(x,z,s,x<0)
 for(let i=0;i<80;i++){const x=rand()*96-48,z=rand()*96-48
   if(!arrivalClearing(x,z)&&Math.hypot(x,z)<33&&!nearTrail(x,z,2.4)&&Math.abs(x)>7&&Math.abs(z)>7&&Math.hypot(x,z)>15&&!lots.some(b=>Math.abs(x-b.x)<b.w/2+2&&Math.abs(z-b.z)<b.d/2+2))tree(x,z,.74+rand()*.56,i%11===0)}
 base=undefined
 const blooms:Bloom[]=parkFlowers()
 // Curved flower borders and weathered stones around the outer lawn.
 for(let i=0;i<290;i++){const a=rand()*6.28,r=11.2+rand()*2.9,x=Math.sin(a)*r,z=Math.cos(a)*r
   if(!planting.free(x,z,.23)||Math.abs(x)<3.5||Math.abs(z)<3.5||lots.some(b=>Math.abs(x-b.x)<b.w/2+.2&&Math.abs(z-b.z)<b.d/2+.2))continue
   if(i%6===0)ball(x,.11,z,.22+rand()*.24,.18,.26,'#a9ab95')
   else blooms.push({x,y:terrainHeight(x,z),z,s:.21,color:['#fff0dc','#ff8375','#ffcd43'][i%3]})}
 // Keep the old town flower patches off paving, paths and storefronts.
 for(const [cx,cz] of [[-23,21],[-21,25],[-10,-5.8],[9,-7.1]]){
   for(let i=0;i<90;i++){
     const a=rand()*Math.PI*2,r=Math.sqrt(rand())*1.45
     const x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r
     if(!planting.free(x,z,.24)||nearTrail(x,z,1.5)||Math.hypot(x,z)<10.5)continue
     blooms.push({x,y:terrainHeight(x,z),z,s:.17+rand()*.082,color:['#e6ae79','#bc8fa9','#e9c772','#a7b9d0'][i%4]})
   }
 }
 wildflowers(scene,blooms)
 // Tapered cypresses mark the avenue toward the campus.
 for(const side of [-1,1])for(let j=0;j<9;j++){
   const x=side*(3.95+(j%2)*.38),z=-15-j*2.95
   if(!planting.tree(x,z,.85))continue
   forest.tree(x,terrainHeight(x,z),z,.92,'cypress')
 }
 // Open-sided achievement pavilion and a painter’s courtyard off the coastal trails.
 base=villageRise(24,-26)
 const px=24,pz=-26
 cyl(px,.10,pz,2.7,2.9,.30,'#cdbd9b',8)
 for(let i=0;i<8;i++){const a=(i+.5)*Math.PI/4;cyl(px+Math.cos(a)*2.45,1.71,pz+Math.sin(a)*2.45,.11,.16,3.1,'#967758',8)}
 cyl(px,3.45,pz,2.85,3,.26,'#a97c58',8);building.roofSurface(new T.CylinderGeometry(.28,3,1.28,8),px,base+4.16,pz,'#748479',8,1.5);cyl(px,4.94,pz,.055,.19,.45,'#caac71',8)
 sign('Sky Pavilion',px,2.83,pz+2.45,3.35,'#506e65')
 base=villageRise(-24,23)
 for(const x of [-26,-22]){box(x,.85,23,.09,1.7,.12,'#8e7051');box(x,1.36,23,1.38,1.07,.09,'#e7d4aa')
   ball(x,1.38,23.09,.42,.22,.025,x===-26?'#82aaa0':'#d09a80')}
 sign('Arts Quarter',-24,2.06,22.9,2.95,'#7b7566')
 base=undefined
 sign("Horizon Point",42,1.7+terrainHeight(42,-31)+.09-villageRise(42,-31),-31,3.1,"#526f67")
 for(const x of [40.7,43.3])cyl(x,.84,-31,.065,.1,1.7,"#947557",8)
 const connectors=countryside(scene,planting,lots)
 landscape(scene,lots,planting)
 // Batch static meshes by location. Vertex colors allow every finish to share one shader.
 const regions=new Map<string,T.BufferGeometry[]>()
 for(const [color,geos] of set){
   const pigment=new T.Color(color)
   for(const source of geos){
     const g=source.index?source.toNonIndexed():source;g.deleteAttribute('uv')
     const pos=g.attributes.position,colors=new Float32Array(pos.count*3)
     for(let i=0;i<pos.count;i++){colors[i*3]=pigment.r;colors[i*3+1]=pigment.g;colors[i*3+2]=pigment.b}
     g.setAttribute('color',new T.BufferAttribute(colors,3));g.computeBoundingSphere()
     const center=g.boundingSphere!.center,key=Math.floor(center.x/20)+','+Math.floor(center.z/20)
     if(!regions.has(key))regions.set(key,[]);regions.get(key)!.push(g);if(source!==g)source.dispose()
   }
 }
 building.flush()
 forest.flush()
 const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.91})
 const breeze={value:0}
 surface.onBeforeCompile=shader=>{
   shader.uniforms.breeze=breeze;shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float leafMask=step(color.r*1.18,color.g)*step(color.b*1.25,color.g);
   transformed.x+=leafMask*.047*sin(breeze*.92+position.z*.62+position.y*.45);
   transformed.z+=leafMask*.023*cos(breeze*.71+position.x*.55);`)
 }
 for(const parts of regions.values()){
   const mesh=new T.Mesh(mergeGeometries(parts),surface);mesh.castShadow=mesh.receiveShadow=true
   scene.add(mesh);parts.forEach(g=>g.dispose())
 }
 atmosphere(scene)
 return {lots,planting,breeze,oak,connectors}
}