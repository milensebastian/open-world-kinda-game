import * as T from 'three'
import {paths,bridges,townStreets,type Point} from './geography'
import {countryRoutes} from './countryPlan'

// One plan-space mask joins intersections before projection onto the globe.
// Red is gravel, green is asphalt, blue is the painted line or stone shoulder.
export function roadMap(connectors:Point[][]){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=4096
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='black';ctx.fillRect(0,0,4096,4096)
  ctx.translate(2048,2048);ctx.scale(12,-12)
  ctx.lineJoin='round';ctx.lineCap='round'
  const split=paths.length-countryRoutes.length
  function stroke(route:Point[],width:number,color:string){
    ctx.beginPath()
    route.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z))
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
  }
  for(const lane of connectors)stroke(lane,.84,'red')
  for(const path of paths.slice(0,split-townStreets.length))stroke(path,2.12,'red')
  // Wide footways run all the way to the shop thresholds. Paint
  // neighbouring lanes together so no curb cuts across a junction.
  for(const path of townStreets)stroke(path,5.95,'#00ff61')
  for(const path of townStreets)stroke(path,3.51,'#00ff79')
  for(const path of townStreets)stroke(path,3.08,'#00ff00')
  ctx.setLineDash([2.6,3.65])
  for(const path of townStreets)stroke(path,.127,'blue')
  ctx.setLineDash([])
  const roads=paths.slice(split)
  for(const path of roads)stroke(path,4.36,'#00ff70')
  for(const path of roads)stroke(path,3.62,'#00ff00')
  ctx.setLineDash([2.9,1.25])
  for(const path of roads)stroke(path,.165,'blue')
  ctx.setLineDash([])
  // Leave the bed beneath the wooden decks unpainted.
  for(const b of bridges){
    ctx.fillStyle='black'
    ctx.fillRect(b.x-b.width/2,b.z-b.half,b.width,b.half*2)
  }
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=4
  return map
}

export function paintRoads(mat:T.MeshStandardMaterial,lanes:Point[][]){
  const mask=roadMap(lanes)
  mat.addEventListener('dispose',()=>mask.dispose())
  mat.onBeforeCompile=shader=>{
    shader.uniforms.routeMap={value:mask}
    shader.vertexShader='varying vec2 plan;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplan=position.xz;')
    shader.fragmentShader='uniform sampler2D routeMap;varying vec2 plan;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 q=plan*1.6;
      float patchTone=sin(q.x+.7*sin(q.y))*cos(.8*q.y)+.21*sin(4.*q.y+q.x)*sin(3.*q.x);
      diffuseColor.rgb*=.87+.13*smoothstep(-.45,-.41,patchTone)+.09*smoothstep(.65,.71,patchTone);
      vec3 route=texture2D(routeMap,plan*(12./4096.)+.5).rgb;
      vec3 finish=mix(vec3(.174,.305,.31),vec3(.53,.416,.265),route.r);
      finish=mix(finish,vec3(.53,.59,.49),smoothstep(.165,.276,route.b));
      finish=mix(finish,vec3(.92,.89,.735),smoothstep(.51,.73,route.b));
      finish*=1.-.24*smoothstep(.407,.44,route.b)*(1.-smoothstep(.46,.5,route.b));
      float coverage=smoothstep(.39,.60,route.r+route.g+route.b*(1.-route.g));
      diffuseColor.rgb=mix(diffuseColor.rgb,finish,coverage);
    `)
  }
}
