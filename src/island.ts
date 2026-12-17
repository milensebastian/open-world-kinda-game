import {understory} from './understory'
import {paintRoads} from './roads'
import {waterSurface} from './water'
import {wildflowers} from './details'
import {creek} from './creek'
import {creekZ,mosswood,forestDensity,groves,countryPlaces} from './countryPlan'
import * as T from 'three'
import {arrivalClearing,nearTrail,type Point,shoreDistance,shoreRadius,terrainHeight,waterLevel} from './geography'
import {architecture} from './architecture'
import {woodland} from './woodland'
import {seeded,surfaceGrain} from './paint'

export function island(scene:T.Scene,planting:{trunks:{x:number,z:number,r:number}[];tree:(x:number,z:number,r:number)=>boolean;free:(x:number,z:number,r:number)=>boolean},connectors:Point[][]){
 const positions:number[]=[],colors:number[]=[],indices:number[]=[]
 const angles:number[]=[]
 // Refine the west-facing sector where the polar grid would skip the creek bed.
 for(let i=0;i<360;i++){
   const subdivisions=i>=182&&i<=187?8:i>=188&&i<=210?4:1
   for(let j=0;j<subdivisions;j++)angles.push((i+j/subdivisions)*Math.PI/180)
 }
 const segments=angles.length,rings=300,sand=new T.Color('#e1c999'),stone=new T.Color('#a69e8d'),green=new T.Color(),tint=new T.Color()
 angles.push(2*Math.PI)
 for(let j=0;j<=rings;j++)for(let i=0;i<=segments;i++){
   const a=angles[i],r=(shoreRadius(a)+5)*j/rings,x=r*Math.cos(a),z=r*Math.sin(a),h=terrainHeight(x,z)
   positions.push(x,h,z)
   green.set('#72ce8d').lerp(tint.set('#42a96f'),.4+.2*Math.sin(x*.35+z*.21)+.16*Math.cos(z*.47))
   green.lerp(tint.set('#328256'),forestDensity(x,z)*.39)
   if(shoreDistance(x,z)<6)green.lerp(stone,Math.max(0,Math.sin(a*3+.8))*.8)
   green.lerp(sand,1-T.MathUtils.smoothstep(h-waterLevel(x,z),.24,1.14));colors.push(green.r,green.g,green.b)
   if(i&&j){const q=j*(segments+1)+i;indices.push(q-segments-2,q-1,q,q-segments-2,q,q-segments-1)}
 }
 const ground=new T.BufferGeometry();ground.setAttribute('position',new T.Float32BufferAttribute(positions,3));ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));ground.setIndex(indices)
 // Increasing polar angle winds clockwise when viewed from above.
 const tris=ground.index!.array;for(let i=0;i<tris.length;i+=3){const a=tris[i];tris[i]=tris[i+1];tris[i+1]=a}
 function worldUV(geometry:T.BufferGeometry,repeat:number){
   const points=geometry.attributes.position,uv=new Float32Array(points.count*2)
   for(let i=0;i<points.count;i++){uv[i*2]=points.getX(i)/repeat;uv[i*2+1]=points.getZ(i)/repeat}
   geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
 }
 worldUV(ground,2.7)
 ground.computeVertexNormals();const mesh=new T.Mesh(ground,new T.MeshStandardMaterial({vertexColors:true,map:surfaceGrain('meadow'),roughness:1}));mesh.receiveShadow=true;scene.add(mesh)
 paintRoads(mesh.material,connectors)
 const flow=waterSurface(scene,ground,angles)
 const random=seeded(781)
 type Instance={x:number;y:number;z:number;s:number;color:string}
 const forest=woodland(scene)
 // Establish the canopy first. Smaller saplings can then fill the gaps.
 const groveRandom=seeded(534)
 for(const layer of [0,1,2]){
   for(let i=0;i<420;i++){
     const a=groveRandom()*Math.PI*2,r=Math.sqrt(groveRandom())*mosswood.radius
     const x=mosswood.x+Math.cos(a)*r,z=mosswood.z+Math.sin(a)*r
     const spacing=[2.21,1.38,.72][layer]
     if(nearTrail(x,z,spacing+1.33)||!planting.tree(x,z,spacing))continue
     const size=[1.38,.77,.31][layer]+groveRandom()*[.68,.39,.31][layer]
     forest.tree(x,terrainHeight(x,z),z,size,i%7===0?'cypress':i%3?'oak':'pine')
   }
 }
 const pines:Instance[]=[],rocks:Instance[]=[],flowers:Instance[]=[]
 for(let i=0;i<28000;i++){const a=random()*Math.PI*2,r=37+random()*155,x=Math.cos(a)*r,z=Math.sin(a)*r,y=terrainHeight(x,z),shore=shoreDistance(x,z)
   if(!planting.free(x,z,.7)||arrivalClearing(x,z)||shore<3||nearTrail(x,z,3.15)||y<waterLevel(x,z)+.8)continue
   if(i%9===0&&random()<forestDensity(x,z)*.55)rocks.push({x,y:y+.15,z,s:.4+random()*.7,color:'#a7a598'})
   else if(i%3===0&&random()<forestDensity(x,z)&&shore>6&&planting.tree(x,z,2.1))pines.push({x,y,z,s:.65+random()*.8,color:i%2?'#789973':'#5c8368'})
   else if(i%11===0&&Math.sin(x*.16+z*.09)>.4)for(let n=0;n<9;n++){const xx=x+random()-.5,zz=z+random()-.5;if(!planting.free(xx,zz,.15))continue;flowers.push({x:xx,y:terrainHeight(xx,zz),z:zz,s:.16+.034*Math.sin(n),color:['#ff986f','#ffd660','#f7f5de','#d2acff'][i%4]})}
 }
 for(const [i,p] of pines.entries())forest.tree(p.x,p.y,p.z,p.s*(i%4?1:1.35),p.x<0&&p.z<0?'pine':i%5?'oak':'pine')
 for(const [cx,cz,r] of groves)for(let i=0;i<115;i++){
   const a=random()*Math.PI*2,spread=Math.sqrt(random())*r*.77
   const x=cx+Math.cos(a)*spread,z=cz+Math.sin(a)*spread
   if(!nearTrail(x,z,2.8)&&planting.tree(x,z,2.2))
     forest.tree(x,terrainHeight(x,z),z,.8+random()*.55,cz<0?'pine':'oak')
 }
 for(const place of countryPlaces.filter(p=>p.theme==='farm'))for(let row=0;row<3;row++)for(let col=0;col<4;col++){
   const x=place.x-26+col*4.6,z=place.z+10+row*4.6
   if(!nearTrail(x,z,2.4)&&planting.tree(x,z,1.8))forest.tree(x,terrainHeight(x,z),z,.72,'blossom')
 }
 // Break up the bank skyline with small stands and open fishing bends.
 const bankRandom=seeded(451)
 for(const side of [-1,1])for(let x=-166;x<-43;x+=3.1+bankRandom()*4.2){
   const z=creekZ(x)+side*(5.9+bankRandom()*3.1)
   if(Math.sin(x*.18+side)<-.5||nearTrail(x,z,3.3)||!planting.tree(x,z,1.55))continue
   forest.tree(x,terrainHeight(x,z),z,.69+bankRandom()*.67,'oak')
 }
 understory(scene,planting,forest,rocks)
 forest.flush()
 wildflowers(scene,flowers)
 creek(scene)
 // A small mill on the eastern rise overlooks the sea lane.
 const mill=new T.Group(),mx=37,mz=24;mill.position.set(mx,terrainHeight(mx,mz),mz)
 const limestone=new T.MeshLambertMaterial({color:'#dfceaa'}),timber=new T.MeshLambertMaterial({color:'#87674f'})
 const tower=new T.Mesh(new T.CylinderGeometry(.78,1.36,4,12),limestone);tower.position.y=2;mill.add(tower)
 const finishes=architecture(scene),base=mill.position.y
 finishes.roofSurface(new T.ConeGeometry(1.16,1.25,20),mx,base+4.6,mz,'#98684f',3,1)
 for(const level of [1.52,2.78]){
   for(const side of [-1,1]){
     const radius=1.36-(1.36-.78)*level/4
     finishes.pane(mx+side*(radius+.01),base+level,mz,.42,.65,side*Math.PI/2)
     finishes.block(mx+side*radius,base+level-.35,mz,.20,.09,.58,'#a39882')
   }
 }
 finishes.flush()
 const rotor=new T.Group();rotor.position.set(0,3.7,1.12)
 const sail=new T.BoxGeometry(.45,1.65,.045)
 for(let i=0;i<4;i++){const arm=new T.Group(),blade=new T.Mesh(sail,limestone);blade.position.set(.18,1.44,0);arm.add(blade)
   const shaft=new T.Mesh(new T.BoxGeometry(.07,2.3,.07),timber);shaft.position.y=1.15;arm.add(shaft);arm.rotation.z=i*Math.PI/2;rotor.add(arm)}
 mill.add(rotor);mill.rotation.y=-.4;scene.add(mill)
 return (time:number,center:T.Vector3,depth:number)=>{flow(time,center,depth);rotor.rotation.z=time*.38}
}
