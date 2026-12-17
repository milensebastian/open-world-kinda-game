import {canopy} from './foliage'
import {toGlobe} from './planet'
import * as T from 'three'
import { seeded } from './paint'

type Species = 'oak' | 'blossom' | 'pine' | 'cypress'

export function woodland(scene:T.Scene) {
  const random=seeded(9127), bark:T.Matrix4[]=[], crowns:T.Matrix4[]=[]
  const leafColors:T.Color[]=[]
  const up=new T.Vector3(0,1,0), object=new T.Object3D()
  function limb(a:T.Vector3,b:T.Vector3,r:number) {
    const dir=b.clone().sub(a)
    object.position.copy(a).lerp(b,.5);object.scale.set(r,dir.length()+r*.48,r)
    object.quaternion.setFromUnitVectors(up,dir.normalize());object.updateMatrix();bark.push(object.matrix.clone())
  }
  function tree(x:number,y:number,z:number,size:number,species:Species) {
    const pink=species==='blossom',roll=random()
    const form=species==='cypress'?'spire':pink?'fan':roll<.23?'column':roll<.48?'fan':roll<.77?'fork':'windswept'
    const high=form==='column'||form==='spire'
    const height=size*(high?6.7:form==='fan'?4.2:5.5)*(.81+random()*.44)
    const spread=size*(form==='spire'?.64:form==='column'?1.03:form==='fan'?2.04:1.55)*(.79+random()*.41)
    const phase=random()*Math.PI*2,lean=height*(form==='windswept'?.22:.03+random()*.055)
    const hue=pink?'#eca69e':['#43ab7c','#409b71','#59ba86','#419e77','#388961'][Math.floor(random()*5)]
    const point=(t:number,r=0,a=phase)=>new T.Vector3(
      x+Math.cos(phase)*lean*t+Math.cos(a)*r,
      y+height*t,z+Math.sin(phase)*lean*t+Math.sin(a)*r)
    const forkH=form==='fork'?.2:high?.5:.34+random()*.1
    const fork=point(forkH),top=point(.85)
    const thickness=Math.min(.43,size*(high?.132:.18)*(.8+random()*.44))
    const knee=point(forkH*.53,thickness*.61,phase+1.3)
    limb(point(-.08),knee,thickness*1.13)
    limb(knee,fork,thickness*.92)
    limb(fork,top,thickness*.79)
    // Short broken limbs punctuate the bare lower part of taller trees.
    for(let j=0;j<(high?4:2);j++){
      const t=.21+j*.083+random()*.04,a=phase+2.48*j
      const root=t<forkH*.53?point(-.08).lerp(knee,(t+.08)/(forkH*.53+.08))
        :t<forkH?knee.clone().lerp(fork,(t/forkH-.53)/.47):point(t)
      const elbow=root.clone().add(new T.Vector3(Math.cos(a)*.31,.09,Math.sin(a)*.31).multiplyScalar(size))
      const end=elbow.clone().add(new T.Vector3(Math.cos(a)*.13,.21,Math.sin(a)*.13).multiplyScalar(size))
      limb(root,elbow,thickness*.42);limb(elbow,end,thickness*.27)
    }
    function crown(center:T.Vector3,r:number,h:number,light:number){
      object.position.copy(center);object.rotation.set(0,0,random()*.68-.34)
      object.scale.set(r,h,r*(.76+random()*.41))
      object.updateMatrix();crowns.push(object.matrix.clone())
      leafColors.push(new T.Color(hue).multiplyScalar(light))
    }
    const count=3+Math.floor(random()*3)
    for(let i=0;i<count;i++){
      const t=i/count,a=phase+i*2.4+random()*.46
      const r=spread*(.64+random()*.46)*(high?1-t*.6:1)
      const start=point(forkH+t*.29)
      const level=(high?.63:form==='fan'?.69:.60)+t*(form==='fan'?.14:.24)+random()*.084
      const bend=point((forkH+t*.29+level)*.5,r*.71,a-.14)
      const tip=point(level,r,a)
      limb(start,bend,thickness*.56);limb(bend,tip,thickness*.39)
      const width=spread*(.74+random()*.33)
      const depth=high?height*.146:width*(form==='fan'?.78:1.0)
      crown(tip,width,depth,.78+t*.32)
      const twig=point(level-.045,r*1.16,a+.46)
      limb(bend,twig,thickness*.23)
      if(i%3!==1)crown(twig,width*.64,depth*.73,.78+random()*.16)
      if(i%2===0&&!high){
        const fringe=tip.clone().add(new T.Vector3(Math.cos(a)*width*.92,depth*.1,Math.sin(a)*width*.92))
        crown(fringe,width*.34,depth*.39,.88+random()*.26)
      }
    }
    crown(top,spread*1.08,height*(high?.21:.18),1.1)
    if(!high)crown(point(.92,spread*.37,phase+.65),spread*.69,height*.16,1.16)
  }
  function bush(x:number,y:number,z:number,size:number){
    const hue=['#409c68','#338859','#54af70'][Math.floor(random()*3)]
    const a=random()*Math.PI*2
    for(const side of [0,-1,1]){
      const w=size*(side?.61:.93),h=w*(.63+random()*.44)
      object.position.set(x+side*.59*size*Math.cos(a),y+h*.46,z+side*.59*size*Math.sin(a))
      object.rotation.set(0,0,side*.22)
      object.scale.set(w,h,w*.83)
      object.updateMatrix()
      crowns.push(object.matrix.clone())
      leafColors.push(new T.Color(hue).multiplyScalar(side?.82:1.08))
    }
  }
  function flush() {
    const trunk=new T.CylinderGeometry(.64,1,1,8).toNonIndexed()
    const colors=[]
    for(let i=0;i<trunk.attributes.position.count;i+=3){
      const edge=trunk.attributes.normal.getX(i)+trunk.attributes.normal.getZ(i)*.32
      const shade=new T.Color(edge>.52?'#61585a':edge<-.48?'#39353c':'#50494e')
      for(let j=0;j<3;j++)colors.push(shade.r,shade.g,shade.b)
    }
    trunk.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    batch(scene,trunk,new T.MeshBasicMaterial({vertexColors:true}),bark)
    const {geo,mat}=canopy()
    batch(scene,geo,mat,crowns,leafColors)
  }
  return {tree,bush,flush}
}

export function batch(scene:T.Scene,g:T.BufferGeometry,m:T.Material,matrices:T.Matrix4[],colors?:T.Color[]) {
  // Use globe-space bounds for culling because the vertex shader
  // bends the flat instance matrices after Three's normal bounds pass.
  const tiles=new Map<number,number[]>()
  matrices.forEach(({elements:e},i)=>{
    const id=Math.floor(e[12]/32)*100+Math.floor(e[14]/32)
    if(!tiles.has(id))tiles.set(id,[])
    tiles.get(id)!.push(i)
  })
  for(const ids of tiles.values()){
    const mesh=new T.InstancedMesh(g,m,ids.length)
    ids.forEach((index,i)=>{
      mesh.setMatrixAt(i,matrices[index])
      if(colors)mesh.setColorAt(i,colors[index])
    })
    mesh.castShadow=mesh.receiveShadow=true
    mesh.computeBoundingSphere()
    const bound=mesh.boundingSphere!
    toGlobe(bound.center,bound.center)
    bound.radius*=1.32
    mesh.userData.woodland=true
    scene.add(mesh)
  }
}
