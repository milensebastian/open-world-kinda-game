import * as T from 'three'
import {radius} from './planet'
import {seeded} from './paint'

const noise = `
float hash(vec3 p){p=fract(p*.3183099+vec3(.17,.31,.57));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
`

// A single instanced layer in planet coordinates. Its flattened cloud banks
// have a bright crown, a cool underside and a few detached wisps.
function globeClouds(){
 const rand=seeded(702)
 const puffs:T.Matrix4[]=[]
 const frame=new T.Matrix4(),puff=new T.Object3D()
 const up=new T.Vector3(),east=new T.Vector3(),south=new T.Vector3()
 const count=54
 for(let i=0;i<count;i++){
   const y=1-2*(i+.5)/count,a=i*2.399963+rand()*.26,r=Math.sqrt(1-y*y)
   up.set(r*Math.cos(a),y,r*Math.sin(a))
   east.set(-Math.sin(a),0,Math.cos(a))
   south.crossVectors(east,up)
   frame.makeBasis(east,up,south).setPosition(up.clone().multiplyScalar(radius+13+rand()*7))
   frame.multiply(new T.Matrix4().makeRotationY(rand()*.95-.475))
   const size=.58+rand()*.77
   function lobe(x:number,z:number,w:number,h:number,d:number){
     puff.position.set(x*size,(h*.48-x*x/210)*size,z*size)
     puff.scale.set(w*size,h*size,d*size)
     puff.updateMatrix()
     puffs.push(puff.matrix.clone().premultiply(frame))
   }
   lobe(0,0,11.8,1.14,3.6)
   for(let j=-2;j<=2;j++){
     const w=3.4+rand()*2.4-Math.abs(j)*.66
     lobe(j*4,rand()*3-1.5,w,w*(.45+rand()*.56),w*(.76+rand()*.42))
   }
   lobe(6+rand()*6,5.4,3+rand()*3,.62,1.09)
   if(i%3)lobe(-13,-2.6,2.4,.77,1.37)
 }
 const material=new T.ShaderMaterial({
   vertexShader:`
     varying float light;
     void main(){
       vec4 point=instanceMatrix*vec4(position,1.);
       vec3 axis=normalize(instanceMatrix[3].xyz);
       vec3 n=normalize(mat3(instanceMatrix)*normal);
       light=dot(n,axis)+.28*dot(n,vec3(-.7,.5,.5));
       gl_Position=projectionMatrix*modelViewMatrix*point;
     }`,
   fragmentShader:`
     varying float light;
     void main(){
       vec3 color=mix(vec3(.32,.62,.63),vec3(.68,.86,.81),smoothstep(-.19,-.15,light));
       color=mix(color,vec3(.98,.985,.86),smoothstep(.17,.22,light));
       gl_FragColor=vec4(color,1.);
       #include <colorspace_fragment>
     }`
 })
 const clouds=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),material,puffs.length)
 puffs.forEach((matrix,i)=>clouds.setMatrixAt(i,matrix))
 clouds.name='Globe clouds'
 clouds.visible=false
 return clouds
}

// Added after the town is projected so the atmosphere remains spherical.
export function skyWeather(scene:T.Scene){
 const clouds=globeClouds()
 scene.add(clouds)
 const frame=new T.Matrix4()
 const sun=new T.Vector3(-26,39,23).normalize()
 const domeMaterial=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,depthTest:false,
  uniforms:{sun:{value:sun},cloudCover:{value:1}},
  vertexShader:`varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:noise+`
   varying vec3 direction;uniform vec3 sun;uniform float cloudCover;
   void main(){
    vec3 ray=normalize(direction);float altitude=ray.y;
    vec3 horizon=vec3(.31,.81,.67),zenith=vec3(.21,.71,.63);
    vec3 color=mix(horizon,zenith,pow(max(altitude,0.),.55));
    color=mix(vec3(.17,.61,.59),color,smoothstep(-.55,.04,altitude));
    // Fixed directional sky paint. Neither time nor camera position enters the pattern.
    vec3 p=ray*vec3(7.,25.9,7.);
    float bank=noise3(p*.55)*.65+noise3(p*1.3)*.26+noise3(p*3.5)*.09;
    float width=max(.0008,fwidth(bank));
    float mask=smoothstep(.536-width,.536+width,bank);
    vec3 paint=mix(vec3(.094,.34,.36),vec3(.113,.54,.55),smoothstep(.537,.537+width*1.5,bank));
    color=mix(color,paint,mask*cloudCover);
    float solar=max(dot(ray,sun),0.);
    color+=vec3(1.,.77,.43)*pow(solar,36.)*.28;
    color=mix(color,vec3(1.,.96,.81),smoothstep(.99955,.99985,solar));
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`
 })
 const dome=new T.Mesh(new T.SphereGeometry(1000,32,20),domeMaterial)
 dome.frustumCulled=false;dome.renderOrder=-100;scene.add(dome)
 const haloMaterial=new T.ShaderMaterial({
  transparent:true,side:T.BackSide,depthWrite:false,
  uniforms:{opacity:{value:1}},
  vertexShader:`varying vec3 normalView,view;void main(){vec4 p=modelViewMatrix*vec4(position,1.);normalView=normalize(normalMatrix*normal);view=-p.xyz;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec3 normalView,view;uniform float opacity;void main(){float edge=pow(1.-abs(dot(normalize(normalView),normalize(view))),4.);gl_FragColor=vec4(.40,.72,.93,edge*.36*opacity);}`
 })
 const halo=new T.Mesh(new T.SphereGeometry(radius+7,96,64),haloMaterial)
 halo.renderOrder=2;scene.add(halo)
 // Use the same transported horizon as the walking camera. Moving over
 // the curved surface cannot scroll the sky, but looking around still works.
 return (camera:T.Camera,wide:boolean,east:T.Vector3,up:T.Vector3,south:T.Vector3,clock:number)=>{
  dome.position.copy(camera.position)
  if(wide)dome.quaternion.identity()
  else dome.quaternion.setFromRotationMatrix(frame.makeBasis(east,up,south))
  domeMaterial.uniforms.cloudCover.value=wide?.28:1
  halo.visible=wide
  clouds.visible=wide
  // One orbit in ten minutes of unpaused game time.
  if(wide)clouds.rotation.y=clock*Math.PI/300
  return wide?clouds:null
 }
}
