import * as T from 'three'
import {radius} from './planet'

const noise = `
float hash(vec3 p){p=fract(p*.3183099+vec3(.17,.31,.57));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float cloudNoise(vec3 p){
 float sum=0.,amplitude=.55;
 for(int i=0;i<5;i++){sum+=amplitude*noise3(p);p=p*2.07+vec3(5.1,1.7,9.2);amplitude*=.48;}
 return sum;
}
`

// Added after the town is projected so the atmosphere remains spherical.
export function skyWeather(scene:T.Scene){
 const time={value:0},localUp={value:new T.Vector3(0,1,0)}
 const sun=new T.Vector3(-26,39,23).normalize()
 const domeMaterial=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,depthTest:false,
  uniforms:{up:localUp,sun:{value:sun}},
  vertexShader:`varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   varying vec3 direction;uniform vec3 up,sun;
   void main(){
    vec3 ray=normalize(direction);float altitude=dot(ray,up);
    vec3 horizon=vec3(.28,.83,.74),zenith=vec3(.055,.52,.53);
    vec3 color=mix(horizon,zenith,pow(max(altitude,0.),.55));
    color=mix(vec3(.17,.61,.59),color,smoothstep(-.55,.04,altitude));
    float solar=max(dot(ray,sun),0.);
    color+=vec3(1.,.77,.43)*pow(solar,36.)*.28;
    color=mix(color,vec3(1.,.96,.81),smoothstep(.99955,.99985,solar));
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`
 })
 const dome=new T.Mesh(new T.SphereGeometry(1000,32,20),domeMaterial)
 dome.frustumCulled=false;dome.renderOrder=-100;scene.add(dome)
 const cloudMaterial=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{time,sun:{value:sun},opacity:{value:1}},
  vertexShader:`varying vec3 cloudPosition;void main(){cloudPosition=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:noise+`
   varying vec3 cloudPosition;uniform float time,opacity;uniform vec3 sun;
   void main(){
    vec3 n=normalize(cloudPosition);
    vec3 p=n*11.+vec3(time*.009,0.,time*.004);
    float broad=cloudNoise(p*.47);
    float detail=cloudNoise(p*2.3);
    float bank=smoothstep(.48,.62,noise3(n*3.7+vec3(1.3,4.7,2.1)));
    float density=smoothstep(.50,.66,broad*.82+detail*.18)*bank;
    float rim=cloudNoise(p+sun*.18)-cloudNoise(p);
    vec3 shaded=vec3(.49,.59,.70),lit=vec3(1.,.975,.91);
    float light=clamp(.62+rim*3.+dot(n,sun)*.19,0.,1.);
    vec3 color=mix(shaded,lit,light);
    color+=vec3(.13,.12,.09)*pow(1.-density,3.);
    gl_FragColor=vec4(color,density*.93*opacity);
    #include <colorspace_fragment>
   }`
 })
 const clouds=new T.Mesh(new T.SphereGeometry(radius+20,96,64),cloudMaterial)
 clouds.renderOrder=3;scene.add(clouds)
 const haloMaterial=new T.ShaderMaterial({
  transparent:true,side:T.BackSide,depthWrite:false,
  uniforms:{opacity:{value:1}},
  vertexShader:`varying vec3 normalView,view;void main(){vec4 p=modelViewMatrix*vec4(position,1.);normalView=normalize(normalMatrix*normal);view=-p.xyz;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec3 normalView,view;uniform float opacity;void main(){float edge=pow(1.-abs(dot(normalize(normalView),normalize(view))),4.);gl_FragColor=vec4(.40,.72,.93,edge*.36*opacity);}`
 })
 const halo=new T.Mesh(new T.SphereGeometry(radius+7,96,64),haloMaterial)
 halo.renderOrder=2;scene.add(halo)
 return (clock:number,camera:T.Camera,wide:boolean)=>{
  time.value=clock;dome.position.copy(camera.position)
  localUp.value.copy(camera.position).normalize()
  halo.visible=wide
  cloudMaterial.uniforms.opacity.value=wide?.28:1
 }
}
