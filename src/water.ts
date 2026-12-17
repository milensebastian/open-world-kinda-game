import * as T from 'three'
import {radius,normalAt} from './planet'
import {seaLevel,waterLevel} from './geography'

// Project the wet terrain triangles to the water level. The interpolated
// depth follows the actual shore, including the creek and the lake inlets.
export function waterSurface(scene:T.Scene,ground:T.BufferGeometry,angles:number[]){
  const xyz=ground.getAttribute('position'),indices=ground.index!.array
  const positions:number[]=[],depth:number[]=[],faces:number[]=[],directions:number[]=[]
  const normal=new T.Vector3()
  function vertex(x:number,y:number,z:number){
    const h=waterLevel(x,z)
    positions.push(x,h,z)
    depth.push(h-y)
    normalAt(x,z,normal).multiplyScalar(radius+h)
    directions.push(normal.x,normal.y,normal.z)
  }
  for(let i=0;i<xyz.count;i++)vertex(xyz.getX(i),xyz.getY(i),xyz.getZ(i))
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    if(Math.max(depth[a],depth[b],depth[c])>0)faces.push(a,b,c)
  }
  // Continue the outside ring all the way to the antipode.
  const stride=angles.length
  for(let j=1;j<=48;j++)angles.forEach((a,i)=>{
    const k=depth.length,last=xyz.count-stride+i
    const start=Math.hypot(xyz.getX(last),xyz.getZ(last))
    const r=T.MathUtils.lerp(start,Math.PI*radius,j/48)
    vertex(r*Math.cos(a),seaLevel-4,r*Math.sin(a))
    if(i)faces.push(k-1,k-stride-1,k,k,k-stride-1,k-stride)
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('waterDepth',new T.Float32BufferAttribute(depth,1))
  geo.setAttribute('surfacePoint',new T.Float32BufferAttribute(directions,3))
  geo.setIndex(faces)
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const clock={value:0},player={value:new T.Vector3()}
  mat.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;shader.uniforms.swimmer=player
    shader.vertexShader=`
      attribute float waterDepth;
      attribute vec3 surfacePoint;
      varying float basin;
      varying vec3 patchPoint;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      basin=waterDepth;patchPoint=surfacePoint;
    `)
    shader.fragmentShader=`
      uniform float clock;
      uniform vec3 swimmer;
      varying float basin;
      varying vec3 patchPoint;
      float hashCell(vec3 p){
        p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float wash(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec2 e=vec2(0.,1.);
        return mix(mix(mix(hashCell(i),hashCell(i+e.yxx),f.x),
                       mix(hashCell(i+e.xyx),hashCell(i+e.yyx),f.x),f.y),
                   mix(mix(hashCell(i+e.xxy),hashCell(i+e.yxy),f.x),
                       mix(hashCell(i+e.xyy),hashCell(i+e.yyy),f.x),f.y),f.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      vec3 p=patchPoint;
      vec3 drift=vec3(clock*.17,clock*.054,-clock*.105);
      float swirl=wash(p*.78-drift*.6);
      float n=wash(p*vec3(.74,1.02,1.19)+drift+swirl*.78)*.73+
              wash(p*2.38-drift+swirl)*.27;
      vec3 teal=mix(vec3(.009,.111,.123),vec3(.021,.184,.183),smoothstep(.46,.485,n));
      teal=mix(teal,vec3(.104,.414,.398),smoothstep(.684,.704,n));
      float edge=1.-smoothstep(.04,.59,basin+swirl*.18);
      teal=mix(teal,vec3(.099,.37,.35),edge*.59);
      float foam=1.-smoothstep(.032,.068,abs(basin-.082+.055*sin(clock*1.8+swirl*12.)));
      float glints=smoothstep(.814,.846,n)*smoothstep(.55,.72,swirl);
      float dist=length(swimmer-p);
      float ring=(1.-smoothstep(.018,.056,abs(dist-.36-.058*sin(clock*4.+swirl*7.))));
      diffuseColor.rgb=mix(teal,vec3(.9,.974,.874),max(ring,max(glints,foam*smoothstep(.24,.47,swirl))));
    `)
  }
  scene.add(new T.Mesh(geo,mat))
  return (time:number,center:T.Vector3,depthBelowSurface:number)=>{
    clock.value=time
    if(depthBelowSurface>0)player.value.copy(center).setLength(center.length()+depthBelowSurface)
    else player.value.set(0,0,0)
  }
}
