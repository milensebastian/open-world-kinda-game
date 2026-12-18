import * as T from 'three'
import {toGlobe} from './planet'

// All details use local coordinates in a facade or vehicle frame.
export function detailBatch(scene:T.Scene){
  const profile=new T.Shape()
  profile.moveTo(-.5,0);profile.lineTo(.5,0);profile.lineTo(0,1);profile.closePath()
  const gable=new T.ExtrudeGeometry(profile,{depth:1,bevelEnabled:false}).translate(0,0,-.5)
  const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,16).rotateZ(Math.PI/2),new T.IcosahedronGeometry(.5,0),new T.CylinderGeometry(.5,.5,1,24).rotateX(Math.PI/2),new T.CylinderGeometry(.11,.5,1,8),gable]
  const items=shapes.map(()=>[] as {matrix:T.Matrix4;color:string}[])
  const part=new T.Object3D(),base=new T.Matrix4()
  function frame(x:number,y:number,z:number,yaw:number){
    base.makeRotationY(yaw).setPosition(x,y,z)
    return (dx:number,dy:number,dz:number,w:number,h:number,d:number,color:string,shape=0,roll=0)=>{
      part.rotation.z=roll;part.position.set(dx,dy,dz);part.scale.set(w,h,d);part.updateMatrix()
      items[shape].push({matrix:part.matrix.clone().premultiply(base),color})
    }
  }
  function flush(){
    items.forEach((list,k)=>{
      if(!list.length)return
      const mesh=new T.InstancedMesh(shapes[k],new T.MeshLambertMaterial(),list.length)
      list.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color))})
      mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
    })
  }
  return {frame,flush}
}

export type Bloom={x:number;y:number;z:number;s:number;color:string}
export function wildflowers(scene:T.Scene,flowers:Bloom[]){
  // Fold each petal around its central vein, with a raised tip.
  const verts:number[]=[],colors:number[]=[]
  type V=[number,number,number]
  function tri(a:V,b:V,c:V,tint:string){
    verts.push(...a,...b,...c)
    const rgb=new T.Color(tint).toArray()
    colors.push(...rgb,...rgb,...rgb)
  }
  for(let i=0;i<7;i++){
    const angle=i*Math.PI*2/7
    const point=(r:number,y:number,w=0):V=>[r*Math.cos(angle)-w*Math.sin(angle),y,r*Math.sin(angle)+w*Math.cos(angle)]
    const root=point(0,1.03),tip=point(.51,1.19),mid=point(.31,1.04)
    for(const side of [-1,1]){
      const edge=point(.34,1.13,side*.16)
      tri(root,mid,edge,'#ffe6d7');tri(mid,edge,tip,'#ffffff')
    }
    tri(point(0,1.19),point(.16,1.07,-.08),point(.16,1.07,.08),'#ffbc31')
    if(i%2===0){
      const top=point(.025,1),bottom=point(.025,-.22)
      tri(bottom,top,point(.025,1,.046),'#4e863c')
      tri(bottom,point(.025,-.22,.046),point(.025,1,.046),'#4e863c')
      for(const s of [-1,1])tri(point(0,.16),point(.27,.49,s*.11),point(.44,.67),s>0?'#709946':'#487b48')
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  // Restrict the instance dye to the corolla.
  mat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <color_vertex>',`
    #include <color_vertex>
    if(color.g<.72)vColor.rgb=color.rgb;
  `)}
  const tiles=new Map<string,Bloom[]>()
  for(const f of flowers){
    const key=Math.floor(f.x/36)+','+Math.floor(f.z/36)
    if(!tiles.has(key))tiles.set(key,[])
    tiles.get(key)!.push(f)
  }
  const obj=new T.Object3D()
  for(const list of tiles.values()){
    const mesh=new T.InstancedMesh(geo,mat,list.length)
    list.forEach((f,i)=>{
      obj.position.set(f.x,f.y,f.z);obj.rotation.set(.19*Math.sin(i),i*2.4,.24*Math.cos(i))
      obj.scale.set(f.s,f.s*(1.35+.36*Math.sin(i*13)),f.s);obj.updateMatrix()
      mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,new T.Color(f.color))
    })
    mesh.computeBoundingSphere()
    const bound=mesh.boundingSphere!
    toGlobe(bound.center,bound.center);bound.radius*=1.35
    mesh.userData.woodland=true;scene.add(mesh)
  }
}
