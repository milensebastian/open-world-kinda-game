import * as T from 'three'
import {seeded} from './paint'

// Four painted silhouettes. Grayscale leaves take their tint from each branch.
function paintLeaves(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const ctx=canvas.getContext('2d')!,rand=seeded(5021)
  for(let k=0;k<4;k++){
    ctx.save()
    ctx.translate(256+512*(k%2),256+512*Math.floor(k/2))
    // Build one connected outline, then cut the cel shadows to the same mask.
    const path=new Path2D()
    function tuft(x:number,y:number,r:number){
      path.moveTo(x+r,y)
      path.arc(x,y,r,0,Math.PI*2)
    }
    tuft(0,0,144)
    for(let i=0;i<15;i++){
      const a=i*2*Math.PI/15,r=128+rand()*28,w=44+rand()*32
      const x=r*Math.cos(a),y=r*Math.sin(a)
      tuft(x,y,w)
      for(let j=0;j<32;j++){
        const t=j*Math.PI/16,d=w*(.84+rand()*.21)
        tuft(x+d*Math.cos(t),y+d*Math.sin(t),5+rand()*11)
      }
    }
    ctx.save()
    ctx.clip(path)
    ctx.fillStyle='#e8e8e8'
    ctx.fillRect(-256,-256,512,512)
    for(const [base,color] of [[-113,'#cccccc'],[37,'#979797']] as const){
      ctx.fillStyle=color
      ctx.beginPath()
      ctx.moveTo(-260,260)
      let jitter=0
      for(let x=-260;x<=260;x+=2){
        jitter=jitter*.86+(rand()-.5)*19
        const y=base-.24*x+33*Math.sin(x*.029+k)+15*Math.cos(x*.067)+jitter
        ctx.lineTo(x,y)
        if(rand()<.23)ctx.fillRect(x,y-10-rand()*16,3+rand()*6,5+rand()*7)
      }
      ctx.lineTo(260,260)
      ctx.fill()
    }
    ctx.restore()
    ctx.strokeStyle='#585858'
    ctx.lineWidth=2.3
    for(let j=0;j<38;j++){
      const a=rand()*6.28,d=Math.sqrt(rand())*214
      const x=d*Math.cos(a),y=d*Math.sin(a)
      for(let i=0;i<1+rand()*3;i++){
        ctx.save()
        ctx.translate(x+rand()*28-14,y+rand()*25-12)
        ctx.rotate(rand()*Math.PI)
        const w=3+rand()*5
        ctx.beginPath()
        ctx.moveTo(0,-w*1.6)
        ctx.bezierCurveTo(w*1.1,-w,w*1.5,w*.95,0,w*1.35)
        ctx.bezierCurveTo(-w,w,-w*1.3,-w*.4,0,-w*1.6)
        ctx.fillStyle=rand()<.5?'#acacac':'#d1d1d1'
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
    }
    ctx.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}

// Each cluster has a convex depth profile so twigs enter the crown.
// Orient in globe space to preserve the silhouette even at the poles.
export function canopy(){
  const geo=new T.PlaneGeometry(2,2,8,8)
  const v=geo.attributes.position
  for(let i=0;i<v.count;i++){
    v.setZ(i,.68*Math.sqrt(Math.max(0,1-v.getX(i)**2-v.getY(i)**2)))
  }
  const mat=new T.MeshBasicMaterial({map:paintLeaves(),alphaTest:.45,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 origin=instanceMatrix[3].xyz;
      vec2 tile=step(vec2(.5),fract(origin.xz*13.61));
      vMapUv=(vMapUv+tile)*.5;
    `).replace('#include <project_vertex>',`
      vec3 center=globePoint(origin);
      vec3 face=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
      vec3 right=cross(normalize(center),face);
      if(dot(right,right)<.025)right=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
      right=normalize(right);
      vec3 local=mat3(instanceMatrix)*position;
      vec4 globeWorld=vec4(center+mat3(right,cross(face,right),face)*local,1.);
      vec4 mvPosition=viewMatrix*globeWorld;
      gl_Position=projectionMatrix*mvPosition;
    `)
  }
  mat.userData.paintedLeaves=true
  return {geo,mat}
}
