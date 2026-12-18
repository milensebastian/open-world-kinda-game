import {streetBend,terrainHeight} from './geography'
import * as T from 'three'

export function seeded(seed: number) {
  return () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296)
}

function painted(size: number, draw: (ctx: CanvasRenderingContext2D, random: () => number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  draw(ctx, seeded(351))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}

// Draw a tile at world scale. Fine grain softens into its base colour in the distance.
export function surfaceGrain(kind:'meadow'|'gravel'|'asphalt'){
  return painted(256,(c,random)=>{
    c.fillStyle=kind==='meadow'?'#f6faf1':kind==='gravel'?'#bbaa90':'#749697'
    c.fillRect(0,0,256,256)
    for(let i=0;i<(kind==='asphalt'?150:kind==='meadow'?140:3200);i++){
      const x=random()*256,y=random()*256,light=random()>.52
      c.fillStyle=c.strokeStyle=kind==='asphalt'?(light?'#ffffff12':'#14203422'):light?'rgba(255,251,222,.22)':'rgba(42,55,47,.18)'
      if(kind==='meadow'){
        const len=2+random()*7
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+1,y-len*.6,x+len*.47,y-len);c.stroke()
      }else{
        const radius=(kind==='gravel'?1.5:.7)*random()+.35
        c.beginPath();c.ellipse(x,y,radius*1.6,radius,random()*3,0,Math.PI*2);c.fill()
      }
    }
  })
}

function flagstones(){
  return painted(512,(c,random)=>{
    c.fillStyle='#949487';c.fillRect(0,0,512,512)
    for(let row=0;row<8;row++){
      const cuts=[0,85,170,256,341,426,512].map((x,i)=>x+(i>0&&i<6?(random()-.5)*39:0))
      for(let i=0;i<6;i++){
        const x=cuts[i]+(row%2)*44,w=cuts[i+1]-cuts[i],y=row*64,l=69+random()*6
        for(const offset of [-512,0]){
          const left=x+offset
          c.fillStyle='hsl(79 9% '+l+'%)'
          c.beginPath();c.moveTo(left+3,y+2);c.lineTo(left+w-5,y+1);c.lineTo(left+w-1,y+5);c.lineTo(left+w-2,y+59);c.lineTo(left+w-7,y+63);c.lineTo(left+2,y+62);c.closePath();c.fill()
          c.strokeStyle='rgba(245,239,215,.48)';c.lineWidth=1.2
          c.beginPath();c.moveTo(left+2,y+58);c.lineTo(left+3,y+3);c.lineTo(left+w-6,y+2);c.stroke()
          if((i+row*3)%9===0){
            c.strokeStyle='rgba(70,74,66,.52)';c.beginPath();c.moveTo(left+w*.72,y+2);c.lineTo(left+w*.67,y+11);c.lineTo(left+w*.7,y+14);c.lineTo(left+w*.62,y+21);c.stroke()
          }
        }
      }
    }
    for(let i=0;i<150;i++){
      c.fillStyle=random()>.5?'#f3efdb29':'#424f4924'
      c.fillRect(random()*512,random()*512,1+random()*2,1)
    }
  })
}

export function plaza(scene:T.Scene){
  const slab=flagstones(),road=surfaceGrain('asphalt')
  const paving=new T.MeshStandardMaterial({map:slab,roughness:.95})
  const asphalt=new T.MeshStandardMaterial({map:road,roughness:1})
  function lay(g:T.BufferGeometry,y:number,material:T.Material,repeat:number,axis=0){
    g.rotateX(-Math.PI/2)
    const uv=g.attributes.uv,points=g.attributes.position
    for(let i=0;i<uv.count;i++){
      let x=points.getX(i),z=points.getZ(i)
      if(axis===1)z+=streetBend(Math.abs(x))*.38
      if(axis===-1)x+=streetBend(Math.abs(z))
      points.setX(i,x);points.setZ(i,z)
      // Fade the raised surface into the painted network at the four exits.
      const t=axis?T.MathUtils.smoothstep(Math.max(Math.abs(x),Math.abs(z)),34,36):0
      points.setY(i,points.getY(i)+terrainHeight(x,z)-t*(y-.015));uv.setXY(i,x/repeat,z/repeat)
    }
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,material);mesh.position.y=y;mesh.receiveShadow=true;scene.add(mesh)
  }
  // A single asphalt strip widens around the parked vehicles. Sidewalks
  // follow the same edge vertices so the bays never overlap the kerb.
  const skirt=new T.MeshLambertMaterial({color:'#7a8981',side:T.DoubleSide})
  const kerb=new T.MeshStandardMaterial({color:'#d1d1c9'})
  for(const eastWest of [true,false])for(const end of [-1,1]){
    for(const side of [-1,1])for(let band=0;band<3;band++){
      const g=new T.PlaneGeometry(1,1,112,band===0?10:3),v=g.attributes.position
      for(let i=0;i<v.count;i++){
        const a=(v.getX(i)+.5)*28+8
        const taper=1-T.MathUtils.smoothstep(a,30,36)
        const bay=eastWest&&(end>0||side>0)?1-T.MathUtils.smoothstep(Math.abs(a-16.5),2.3,3.55):0
        const edge=1.06+1.51*taper+1.8*bay
        const bounds=[0,edge,edge+.14*taper,edge+(1.04-.68*bay)*taper]
        const t=.5+v.getY(i)*side*end
        const b=side*T.MathUtils.lerp(bounds[band],bounds[band+1],t)
        v.setXY(i,eastWest?a*end:-b,eastWest?b:a*end)
      }
      const axis=eastWest?1:-1
      lay(g,[.17,.216,.209][band],[asphalt,kerb,paving][band],4,axis)
      if(band===0)continue
      // Close the exposed edges of the raised curb and sidewalk.
      const fascia=new T.PlaneGeometry(1,1,112,1),wall=fascia.attributes.position
      const row=(band===1)===(side*end>0)?3:0
      for(let j=0;j<113;j++){
        const k=row*113+j
        const px=eastWest?v.getX(k):v.getX(k)-streetBend(Math.abs(v.getZ(k)))
        const pz=eastWest?v.getZ(k)-streetBend(Math.abs(v.getX(k)))*.38:v.getZ(k)
        wall.setXYZ(j,px,-pz,0)
        wall.setXYZ(j+113,px,-pz,band===1?-.054:-.25)
      }
      lay(fascia,.215,skirt,4,axis)
    }
  }
  const paint=new T.MeshLambertMaterial({color:'#ece9d9',side:T.DoubleSide})
  for(const axis of [1,-1])for(const sign of [1,-1]){
    for(let i=-4;i<=4;i++){
      const g=new T.PlaneGeometry(1.31,.25,6,1)
      g.translate(11.38*sign,i*.53,0)
      if(axis<0)g.rotateZ(Math.PI/2)
      lay(g,.189,paint,1,axis)
    }
    for(let i=0;i<6;i++){
      const g=new T.PlaneGeometry(2.99,.104,12,1)
      g.translate((15+i*3)*sign,0,0)
      if(axis<0)g.rotateZ(Math.PI/2)
      lay(g,.189,paint,1,axis)
    }
  }
  lay(new T.RingGeometry(.001,10.22,144,42),.212,paving,5.8)
  const border=paving.clone();border.color.set('#788983')
  lay(new T.RingGeometry(9.85,10.07,144,2),.222,border,2)
}

export function atmosphere(scene:T.Scene) {
  scene.background=new T.Color('#91b9d5')
  scene.fog=null
  scene.add(new T.HemisphereLight('#fff9e8','#96b7bc',1.65))
  const sun=new T.DirectionalLight('#fff0cd',2.05)
  sun.target.position.set(0,81,0);scene.add(sun.target);sun.position.set(-26,120,23);sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-43,right:43,top:43,bottom:-43})
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00035;sun.shadow.normalBias=.032
  scene.add(sun)
}
