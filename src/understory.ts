import * as T from 'three'
import {batch, type woodland} from './woodland'
import {seeded} from './paint'
import {groves,forestDensity,mosswood} from './countryPlan'
import {bridges,creekZ,nearTrail,terrainHeight,waterLevel,shoreDistance} from './geography'

// A fan of folded blades with one sunlit half and a dark underside.
function fan(){
  const vertices:number[]=[],colors:number[]=[]
  for(let i=0;i<9;i++){
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a),reach=.18+i*.068,h=1-i*.057
    function point(d:number,y:number,w:number,light:number){
      vertices.push(c*d-s*w,y,s*d+c*w)
      colors.push(light,light,light)
    }
    for(const side of [-1,1]){
      const l=side<0?.52:1.02,w=side*.099
      point(.04,-.14,0,.29);point(reach*.38,h*.64,w,l);point(reach*.45,h*.6,0,l)
      point(reach*.45,h*.6,0,l);point(reach*.38,h*.64,w,l);point(reach,h,0,l*1.22)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

function limestone(){
  const g=new T.IcosahedronGeometry(1,1),v=g.attributes.position
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i)
    v.setXYZ(i,x*(1-.17*y)+.09*z,Math.min(.77+x*.12,y)+.07*Math.sin(5*z+3*x),z*(1+.13*x))
  }
  g.computeVertexNormals()
  const mat=new T.MeshBasicMaterial()
  mat.onBeforeCompile=shader=>{
    const vary='varying vec3 stone;varying float planeLight;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      stone=position;
      planeLight=dot(normal,vec3(-.33,.9,.23));
    `)
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=stone*10.;
      float grain=sin(p.x+p.z)*cos(p.y-p.z)+.36*sin(p.x*3.4+p.y)*cos(p.z*3.8);
      float shade=.42+.22*step(-.1,planeLight)+.36*step(.54,planeLight);
      float moss=step(.73,stone.y+.16*grain+.22*stone.x);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.068,.36,.135),moss)*shade;
      float seam=abs(p.x+.43*p.y-1.7+.3*grain);
      diffuseColor.rgb*=1.-.62*(1.-smoothstep(.018,.018+fwidth(seam),seam))*step(.0,p.y)*step(p.y,4.5);
    `)
  }
  return {g,mat}
}

export function understory(scene:T.Scene,planting:{trunks:{x:number,z:number,r:number}[],free:(x:number,z:number,r:number)=>boolean},
  forest:ReturnType<typeof woodland>,rocks:{x:number,z:number,s:number}[]){
  const rand=seeded(7259),obj=new T.Object3D()
  const stones:T.Matrix4[]=[],leaves:T.Matrix4[]=[],greens:T.Color[]=[],tints:T.Color[]=[]
  function rock(x:number,z:number,r:number){
    obj.position.set(x,terrainHeight(x,z)-r*.08,z)
    obj.rotation.set(rand()*.29,rand()*6.28,rand()*.25-.13)
    obj.scale.set(r,r*(.55+rand()*.65),r*(.71+rand()*.44))
    obj.updateMatrix();stones.push(obj.matrix.clone())
    if(r>.6)planting.trunks.push({x,z,r:r*.78})
    tints.push(new T.Color(rand()<.45?'#e9e3bc':'#d5cfae'))
  }
  function tuft(x:number,z:number,h:number){
    obj.position.set(x,terrainHeight(x,z),z)
    obj.rotation.set(0,rand()*6.28,0)
    obj.scale.set(h,h,h)
    obj.updateMatrix();leaves.push(obj.matrix.clone())
    greens.push(new T.Color(rand()<.56?'#4ca664':'#77bb6e'))
  }
  // Tree reservations include their whole crown. Fill the space beneath it.
  for(const {x,z,r} of planting.trunks.slice()){
    if(Math.hypot(x-mosswood.x,z-mosswood.z)>mosswood.radius||r<.2)continue
    const a=rand()*6.28,dx=Math.cos(a),dz=Math.sin(a)
    const u=x+dx*.91,v=z+dz*.91
    if(nearTrail(u,v,2.4))continue
    if(rand()<.26)rock(u,v,.64+rand()*.58)
    else forest.bush(u,terrainHeight(u,v),v,.55+rand()*.48)
    tuft(u-dz*.56,v+dx*.56,.34+rand()*.29)
  }
  for(const {x,z,s} of rocks)rock(x,z,s)
  for(const [cx,cz,r] of groves)for(let i=0;i<830;i++){
    const a=rand()*6.28,d=Math.sqrt(rand())*r*1.18
    const x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d
    if(nearTrail(x,z,1.32)||terrainHeight(x,z)<waterLevel(x,z)+.2)continue
    if(i%4===0&&planting.free(x,z,.72)&&!nearTrail(x,z,2.1)){
      if(i%12===0)rock(x,z,.58+rand()*.77)
      else forest.bush(x,terrainHeight(x,z),z,.47+rand()*.62)
    }else if(planting.free(x,z,.14)){
      tuft(x,z,.23+rand()*.38)
      if(rand()<.35)rock(x+.18,z,.09+rand()*.16)
    }
  }
  for(let i=0;i<13000;i++){
    const x=rand()*370-185,z=rand()*370-185
    if(rand()<forestDensity(x,z)*.65&&planting.free(x,z,.55)&&!nearTrail(x,z,1.8))
      forest.bush(x,terrainHeight(x,z),z,.39+rand()*.58)
  }
  // Trace both banks, keeping bridge decks and their approaches clear.
  for(const side of [-1,1])for(let x=-172;x<-41;x+=.37+rand()*.48){
    const z=creekZ(x)+side*(2.3+rand()*1.8)
    if(bridges.some(b=>Math.abs(x-b.x)<b.width/2+1.2)||shoreDistance(x,z)<1||nearTrail(x,z,1.4))continue
    const y=terrainHeight(x,z),level=waterLevel(x,z)
    if(y<level+.13||rand()<.31){
      rock(x,z,.38+rand()*.78)
      rock(x+.44,z-side*.22,.16+rand()*.33)
    }else{
      tuft(x,z,.31+rand()*.48)
      if(rand()<.35)forest.bush(x,y,z,.53+rand()*.6)
      else tuft(x+.26,z+side*.14,.22+rand()*.18)
    }
  }
  const {g,mat}=limestone()
  batch(scene,g,mat,stones,tints)
  batch(scene,fan(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),leaves,greens)
}
