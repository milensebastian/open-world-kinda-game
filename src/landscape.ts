import {forestDensity} from './countryPlan'
import * as T from 'three'
import {seeded} from './paint'
type Lot={x:number,z:number,w:number,d:number}
import {terrainHeight,nearTrail,shoreDistance} from './geography'
export function landscape(scene:T.Scene,lots:Lot[],planting:{free:(x:number,z:number,r:number)=>boolean}){
 const random=seeded(1542)
 const grass:number[]=[],tones:number[]=[]
 for(let i=0;i<78000;i++){
   const x=random()*390-195,z=random()*390-195
   if(!planting.free(x,z,.1)||shoreDistance(x,z)<7||nearTrail(x,z,2.15)||(Math.abs(x)<3.3||Math.abs(z)<3.3)||Math.hypot(x,z)<11.1||lots.some(b=>Math.abs(x-b.x)<b.w*.5+.2&&Math.abs(z-b.z)<b.d*.5+.2)||Math.hypot(x+27,z-6)<3.3)continue
   if(Math.sin(x*.34+Math.cos(z*.13)*2)<-.5&&forestDensity(x,z)<.3)continue
   const y=terrainHeight(x,z)+.02,clr=new T.Color(i%11===0?'#eac989':i%3?'#37905d':'#71bc72')
   for(let j=0;j<5;j++){
     const angle=random()*Math.PI*2,dx=Math.cos(angle),dz=Math.sin(angle),spread=random()*.16
     const xx=x+dx*spread,zz=z+dz*spread,width=.021+random()*.022,height=.085+random()*.17
     grass.push(xx-dz*width,y,zz+dx*width,xx+dz*width,y,zz-dx*width,xx+dx*height*.73,y+height,zz+dz*height*.73)
     for(const brightness of [.57,.69,1.12])tones.push(clr.r*brightness,clr.g*brightness,clr.b*brightness)
   }
 }
 const blades=new T.BufferGeometry();blades.setAttribute('position',new T.Float32BufferAttribute(grass,3));blades.setAttribute('color',new T.Float32BufferAttribute(tones,3))
 const breeze={value:0}
 const meadow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 meadow.onBeforeCompile=shader=>{
   shader.uniforms.breeze=breeze
   shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     if(gl_VertexID%3==2) transformed.x+=.035*sin(breeze+position.x*.7+position.z*.3);`)
 }
 const meadowMesh=new T.Mesh(blades,meadow)
 meadowMesh.onBeforeRender=()=>{breeze.value=performance.now()*.0017}
 scene.add(meadowMesh)
 // Painted contact shadows pool beneath each building, without a screen-space pass.
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d')!,g=ctx.createRadialGradient(32,32,8,32,32,32)
 g.addColorStop(0,'rgba(58,64,46,.45)');g.addColorStop(.72,'rgba(58,64,46,.19)');g.addColorStop(1,'rgba(58,64,46,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 const map=new T.CanvasTexture(c),m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
 const plane=new T.PlaneGeometry(1,1);plane.rotateX(-Math.PI/2)
 const patches=new T.InstancedMesh(plane,m,lots.length);const o=new T.Object3D()
 lots.forEach((b,i)=>{o.position.set(b.x,terrainHeight(b.x,b.z)+.14,b.z);o.scale.set(b.w*1.65,1,b.d*1.65);o.updateMatrix();patches.setMatrixAt(i,o.matrix)});scene.add(patches)
}
