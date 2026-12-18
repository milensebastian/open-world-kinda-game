import * as T from 'three'
import {detailBatch,type Bloom} from './details'
import {nearTrail,terrainHeight} from './geography'
import {seeded} from './paint'
import type {Footprint} from './planting'

const pondX=-27,pondZ=9.7,radius=2.35
const gateZ=5.25,posts=[-28.5,-25.5]
const colors=['#ffb4aa','#f47973','#fff1ca','#e395b7','#ffc761']

export function parkFlowers(){
  const flowers:Bloom[]=[],rand=seeded(682)
  function plant(x:number,z:number,color:string){
    if(z<4.65||nearTrail(x,z,1.55)||Math.hypot(x-pondX,z-pondZ)<radius+.42)return
    if(Math.abs(x-pondX)<1.14&&z<pondZ)return
    if(posts.some(px=>Math.hypot(x-px,z-gateZ)<.34))return
    flowers.push({x,y:terrainHeight(x,z),z,color,s:.16+rand()*.12})
  }
  // Cluster by variety around the pond, leaving the approach open.
  for(let j=0;j<17;j++){
    const a=.56+j*(2*Math.PI-1.12)/16
    for(let k=0;k<11;k++){
      const angle=a+(rand()-.5)*.24,r=radius+.49+rand()*.76
      plant(pondX+Math.sin(angle)*r,pondZ-Math.cos(angle)*r,colors[(j+(k%5===0?1:0))%5])
    }
  }
  for(const side of [-1,1])for(let i=0;i<46;i++){
    plant(pondX+side*(1.24+rand()*1.26),4.83+rand()*1.84,colors[i%3])
  }
  return flowers
}

export function botanicPark(scene:T.Scene,lots:Footprint[]){
  const batch=detailBatch(scene),ground=terrainHeight(pondX,pondZ)
  const pond=new T.Mesh(new T.CylinderGeometry(radius,radius,.13,48),new T.MeshLambertMaterial({color:'#559d99'}))
  pond.position.set(pondX,ground+.058,pondZ)
  pond.receiveShadow=true
  scene.add(pond)
  // Narrow bands follow the circular edge for player and bicycle collision.
  const rim=radius+.125,band=rim/8
  for(let i=-8;i<8;i++){
    const dz=(i+.5)*band,inner=Math.abs(dz)-band/2
    lots.push({x:pondX,z:pondZ+dz,w:2*Math.sqrt(rim*rim-inner*inner),d:band})
  }
  for(let i=0;i<42;i++){
    const a=i*Math.PI/21
    const stone=batch.frame(pondX+radius*Math.sin(a),ground,pondZ+radius*Math.cos(a),a)
    stone(0,.104,0,.345,.213,.25,i%3?'#c9bda1':'#afa995')
  }
  for(let j=0;j<8;j++){
    const z=4.09+j*.421
    const step=batch.frame(pondX,terrainHeight(pondX,z),z,0)
    for(const side of [-1,1])step(side*.435,.013,0,.847,.045,.401,(j+side)%3?'#cebfa3':'#bdb59f')
  }
  const p=batch.frame(pondX,terrainHeight(pondX,gateZ),gateZ,0)
  const timber='#876044',leaf='#488253'
  function vine(u:number,v:number,j:number){
    for(const s of [-1,1])p(u+.107*s,v+.061*s,0,.32,.15,.23,j%3?leaf:'#729756',2,s*.58)
    if(j%3)return
    for(const side of [-1,1]){
      for(let k=0;k<5;k++){
        const a=k*2*Math.PI/5
        p(u+.059*Math.sin(a),v+.059*Math.cos(a),side*.137,.113,.128,.074,colors[j%4],2,-a)
      }
      p(u,v,side*.17,.073,.073,.054,'#f4ba53',2)
    }
  }
  for(const x of posts){
    lots.push({x,z:gateZ,w:.39,d:.46})
    const u=x-pondX
    p(u,1.38,0,.17,2.83,.21,timber)
    p(u,.17,0,.35,.4,.42,'#a69c87')
    p(u*.88,2.38,0,.104,1.04,.13,timber,0,-Math.sign(u)*.72)
    for(let j=0;j<16;j++)vine(u+.094*Math.sin(j*.87),.39+j*.147,j)
  }
  p(0,2.75,0,3.65,.17,.32,timber)
  for(let i=-5;i<=5;i++)p(i*.32,2.87,0,.105,.114,.77,'#ad8356')
  for(let j=0;j<23;j++)vine(-1.69+.154*j,2.93+.064*Math.sin(j*.86),j)
  batch.flush()
}
