import * as T from 'three'
import {streetCorners} from './corners'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {detailBatch} from './details'
import {frontageYaw,countryHomes,firstNewShop,houses,type Footprint,type plantingPlan} from './planting'
import {arrivalClearing,nearTrail,terrainHeight,villageRise} from './geography'
import {countryPlaces,countryRoutes,mosswood} from './countryPlan'
import {seeded} from './paint'

const shops=['Tide Hardware','Bay Print','One Leaf Tea','Night Owl Books','Radio Club','Juniper Studio',
  'The Lantern','Skyline Cinema','Paper Moon','Hilltop Inn','Apricot Market','Miso Kitchen',
  'West Arcade','North Camera','Rain Records','Cedar Coffee','Maple Goods','Summer Fruit',
  'Bluebird Deli','Kite Kitchen','Sunrise Market','Atlas Optics','Studio Nine','Woodblock Press']
const colors=['#a34936','#266463','#425174','#976027','#526e48']
const ink='#273a40',wood='#865537',oak='#c68c55',cream='#ffe9ba'

// One shared sign atlas and one merged mesh for all districts.
function signPainter(scene:T.Scene){
  const canvas=document.createElement('canvas')
  canvas.width=4096;canvas.height=2304
  const ctx=canvas.getContext('2d')!,planes:T.PlaneGeometry[]=[]
  function board(label:string,x:number,y:number,z:number,yaw:number,w:number,color:string,illustrate=false){
    const col=planes.length%8,row=Math.floor(planes.length/8)
    if(row>=18)throw new Error('Sign atlas full')
    ctx.save();ctx.translate(col*512,row*128)
    ctx.fillStyle=ink;ctx.fillRect(0,0,512,128)
    ctx.fillStyle=color;ctx.fillRect(6,6,500,116)
    ctx.lineWidth=3;ctx.strokeStyle=cream;ctx.strokeRect(14,14,484,100)
    ctx.fillStyle=cream;ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='800 56px "Trebuchet MS",sans-serif'
    if(illustrate){
      ctx.save();ctx.translate(77,64);ctx.strokeStyle=cream;ctx.lineWidth=5
      const oval=(x:number,y:number,w:number,h:number)=>{ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.stroke()}
      if(/cycle/i.test(label)){
        for(const s of [-1,1])oval(21*s,9,15,15)
        ctx.beginPath();ctx.moveTo(-21,9);ctx.lineTo(-7,-15);ctx.lineTo(12,-15);ctx.lineTo(21,9);ctx.lineTo(-21,9);ctx.stroke()
      }else if(/bakery|loaf/i.test(label)){
        oval(0,0,34,21)
        for(const x of [-14,0,14]){ctx.beginPath();ctx.moveTo(x+5,-12);ctx.lineTo(x-4,3);ctx.stroke()}
      }else if(/fish|catch|harbor|pier/i.test(label)){
        oval(-6,0,23,16);oval(-16,-3,2,2)
        ctx.beginPath();ctx.moveTo(17,0);ctx.lineTo(32,-15);ctx.lineTo(32,15);ctx.closePath();ctx.stroke()
      }else if(/tea|coffee|kitchen|café/i.test(label)){
        ctx.strokeRect(-23,-6,39,26);oval(24,4,8,8)
        for(const x of [-13,0,13]){ctx.beginPath();ctx.moveTo(x,-12);ctx.quadraticCurveTo(x-7,-19,x,-26);ctx.stroke()}
      }else{
        oval(0,0,32,32)
        ctx.beginPath();ctx.moveTo(-27,13);ctx.lineTo(-7,-17);ctx.lineTo(8,6);ctx.lineTo(16,-5);ctx.lineTo(27,13);ctx.closePath();ctx.stroke()
      }
      ctx.restore()
      ctx.font=/bakery|café|books|inn/i.test(label)?'bold 53px Georgia':'800 50px Trebuchet MS, sans-serif'
    }
    ctx.fillText(label.toUpperCase(),illustrate?302:256,67,illustrate?348:427)
    for(const dx of [29,483]){ctx.beginPath();ctx.arc(dx,64,5,0,Math.PI*2);ctx.fill()}
    ctx.restore()
    const g=new T.PlaneGeometry(w,w/4),uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,(col*512+2+uv.getX(i)*508)/4096,1-(row*128+126-uv.getY(i)*124)/2304)
    g.rotateY(yaw);g.translate(x,y,z);planes.push(g)
  }
  function finish(){
    const texture=new T.CanvasTexture(canvas)
    texture.anisotropy=4;texture.colorSpace=T.SRGBColorSpace
    scene.add(new T.Mesh(mergeGeometries(planes),new T.MeshBasicMaterial({map:texture})))
    planes.forEach(p=>p.dispose())
  }
  return {board,finish}
}

export function streets(scene:T.Scene,lots:Footprint[],planting:ReturnType<typeof plantingPlan>){
  const {board,finish}=signPainter(scene),batch=detailBatch(scene)
  const random=seeded(3871)
  const reserve=(x:number,z:number,w:number,d:number)=>{
    lots.push({x,z,w,d});planting.reserve(x,z,w+.32,d+.32)
  }
  const plaza=['Sora Bakery','Nami Cycles','Azalea Café','Bay Corner Mart','East Exchange','Port Offices','Sunset Tower','South Works','Campus Library','Hilltop Tea','Botanical House','Indigo Press','Wave Radio','Sky Offices','Marine Supply','Amber Cinema','Garden Books','Shell Studio','Juniper Inn','Ocean Tower','Beacon House']
  const villages={coast:['Pier Kitchen','Fish Market','Harbor Supply'],lake:['Reed Café','Lake House','Boat Hire'],farm:['Farm Stand','Honey & Tea','Orchard Deli'],forest:['Pine Lodge','Trail Café','Cedar Supply']}
  let home=0
  for(const [i,[x,z,w,,d,a]] of houses.slice(0,firstNewShop).entries()){
    const place=a===undefined?null:countryPlaces[countryHomes[home++].place]
    if(place&&i%4!==0)continue
    const yaw=frontageYaw(x,z,a),out=d/2+.19
    const label=place?villages[place.theme][i%3]:plaza[i]
    const y=place?terrainHeight(x,z)+.1:villageRise(x,z)
    board(label,x+Math.sin(yaw)*out,y+3.52,z+Math.cos(yaw)*out,yaw,Math.min(4,w*.76),colors[i%5],true)
  }
  // A covered pedestrian cut-through leads to a small courtyard on the
  // service side of the market. Keep a two-metre opening between posts.
  for(const side of [-1,1]){
    const z=side*47.1,y=villageRise(1.8,z),gate=batch.frame(1.8,y,z,0)
    for(const u of [.64,2.96]){
      reserve(u,z,.145,.145)
      gate(u-1.8,1.55,0,.145,3.27,.145,wood)
      gate(u-1.8,2.21,0,.31,.41,.31,'#efb562',2)
    }
    gate(0,3.12,0,2.97,.16,.72,ink)
    gate(0,2.75,0,2.22,.61,.14,wood)
    board(side<0?'Roof garden ↑':'Sun Court ↑',1.8,y+2.75,z-side*.085,side<0?0:Math.PI,2.17,'#346354')
    for(let j=0;j<10;j++){
      const v=side*(.4+j*.51)
      gate(0,terrainHeight(1.8,z+v)-y+.055,v,1.51,.099,.475,j%2?'#b6b19c':'#bfc2ac')
    }
    for(let j=0;j<8;j++){
      const x=1.8+j*.58,cz=side*52.32
      gate(x-1.8,terrainHeight(x,cz)-y+.055,cz-z,.555,.098,1.58,'#bcbca7')
    }
    const garden=batch.frame(3.6,terrainHeight(3.6,side*53.63),side*53.63,0)
    reserve(3.6,side*53.63,4.4,.64)
    garden(0,.17,0,4.4,.5,.6,'#b67858')
    for(let j=-6;j<=6;j++){
      garden(j*.32,.51,0,.61,.59,.58,j%2?'#689161':'#4d8066',2)
      garden(j*.32,.75,.05,.19,.21,.23,j%2?'#ffd482':'#e59589',2)
    }
    garden(0,.38,-side*.32,1.74,.104,.34,wood)
  }
  board('← Garden steps',5.26,3.95,-51.19,Math.PI,1.94,'#356458')
  board('Sunset lookout',5.6,10.52,-50.91,0,2.16,'#a14b3b')
  const lookout=batch.frame(5.6,9,-50.96,0)
  for(const x of [-.81,.81])lookout(x,.89,0,.06,1.79,.06,wood)
  for(const [i,[x,z,w,,d]] of houses.slice(firstNewShop).entries()){
    const yaw=frontageYaw(x,z),c=Math.cos(yaw),s=Math.sin(yaw),y=villageRise(x,z),front=z+c*d/2,fx=x+s*d/2
    const part=batch.frame(fx,y,front,yaw),accent=colors[i%colors.length]
    part(0,3.69,.22,w*.87,1.1,.34,ink)
    board(shops[i%shops.length],fx+s*.405,y+3.69,front+c*.405,yaw,w*.85,accent,true)
    for(const dx of [-1.58,1.58]){
      part(dx,4.38,.19,.065,.40,.08,ink)
      part(dx,4.56,.36,.07,.08,.5,ink)
      part(dx,4.47,.59,.29,.11,.21,cream)
    }
    const market=/Market|Fruit|Deli|Goods/.test(shops[i%shops.length])
    const offset=(firstNewShop+i)%4===2?Math.sign(-z)*1.28:-1.28
    const spot=fx+offset*c+s*.63,sz=front+c*.63-offset*s
    if(nearTrail(spot,sz,2.25)||lots.some(b=>Math.abs(spot-b.x)<b.w/2+.55&&Math.abs(sz-b.z)<b.d/2+.34))continue
    if(market){
      reserve(spot,sz,1.05,.6)
      for(const dy of [.17,.39,.61])part(offset,dy,.63,1,.19,.57,oak)
      for(const side of [-1,1])part(offset+side*.43,.38,.94,.08,.68,.07,wood)
      for(let k=0;k<14;k++)part(offset+(k%5-2)*.17,.78+random()*.06,.47+Math.floor(k/5)*.16,.172,.19,.18,k%3?'#e48b36':'#bf4935',2)
    }else if(i%2===0){
      reserve(spot,sz,.64,.57)
      part(offset,.73,.63,.6,1.44,.51,accent)
      part(offset,1.24,.9,.52,.17,.065,cream)
      part(offset,1.24,.94,.38,.066,.035,ink)
      part(offset,.72,.91,.41,.36,.046,ink)
      part(offset,1.51,.63,.68,.12,.63,ink)
    }else{
      reserve(spot,sz,.65,.63)
      part(offset,.29,.63,.53,.56,.53,'#b86340')
      part(offset,.57,.63,.63,.11,.63,oak)
      for(let k=0;k<7;k++)part(offset+random()*.38-.19,.8+random()*.24,.45+random()*.37,.37,.56,.37,k%2?'#418356':'#749a51',2)
    }
  }
  // Existing plaza lamps carry wayfinding without adding obstacles.
  for(const [x,z,title] of [[-5,5,'Botanic Park  ←'],[5,4,'Exchange  →'],[-5,-4,'Library Hill  ↑'],[4,-6,'Pavilion  ↗']] as const){
    const h=terrainHeight(x,z)+2.86
    const part=batch.frame(x,h,z,0)
    const side=x<0?1:-1,dx=side*1.31
    part(side*.71,.32,0,1.46,.085,.12,ink)
    part(dx,0,0,2.03,.56,.16,ink)
    board(title,x+dx,h,z+.095,0,2,'#266463')
    board('Central Plaza',x+dx,h,z-.095,Math.PI,2,'#a64e35')
  }
  function marker(x:number,z:number,yaw:number,label:string,color:string){
    const y=terrainHeight(x,z),part=batch.frame(x,y,z,yaw)
    reserve(x,z,.27,.27)
    part(0,.88,0,.129,2.14,.129,wood)
    part(0,1.98,0,.19,.11,.19,oak)
    part(0,1.54,0,1.94,.51,.135,ink)
    board(label,x+Math.sin(yaw)*.08,y+1.54,z+Math.cos(yaw)*.08,yaw,1.92,color)
    board(label,x-Math.sin(yaw)*.08,y+1.54,z-Math.cos(yaw)*.08,yaw+Math.PI,1.92,color)
  }
  for(const [x,z,label] of [[44.9,-58,'Mosswood'],[48.6,-63,'Ridge loop'],[38,-51,'Forest trail'],[56,-57,'East trail'],[45.5,-43,'Mosswood']] as const){
    for(const dx of [0,-.65,.65,-1.25,1.25,-2,2,-2.8,2.8]){
      if(!nearTrail(x+dx,z,1.52)&&planting.free(x+dx,z,.25)){
        marker(x+dx,z,0,label,'#37664b');break
      }
    }
  }
  // Place a two-sided name board by each village approach, perpendicular to the road.
  for(const place of countryPlaces){
    const entries=countryRoutes.flatMap(road=>road.slice(1).map(([x,z],i)=>{
      const [px,pz]=road[i],a=Math.atan2(x-px,z-pz)
      return {x,z,a,dist:Math.hypot(x-place.x,z-place.z)}
    })).filter(p=>p.dist>=15&&p.dist<28)
    let done=false
    for(const {x,z,a} of entries){
      for(const side of [-1,1]){
        const px=x+side*3.37*Math.cos(a),pz=z-side*3.37*Math.sin(a)
        if(nearTrail(px,pz,3.05)||!planting.free(px,pz,1.04)||arrivalClearing(px,pz))continue
        marker(px,pz,a,place.name,place.theme==='coast'?'#266463':'#465b42')
        done=true;break
      }
      if(done)break
    }
  }
  // Field crates, trail seats and stacked firewood stay on clear verges.
  for(const place of [...countryPlaces,{...mosswood,theme:'forest'}]){
    let count=0
    for(let i=0;i<120&&count<4;i++){
      const a=i*2.4,r=5+random()*14,x=place.x+Math.sin(a)*r,z=place.z+Math.cos(a)*r
      if(arrivalClearing(x,z)||!nearTrail(x,z,4.9)||nearTrail(x,z,3.25)||!planting.free(x,z,1.2))continue
      const y=terrainHeight(x,z)
      if(Math.abs(terrainHeight(x-1,z)-terrainHeight(x+1,z))>.29)continue
      const part=batch.frame(x,y,z,0)
      reserve(x,z,1.65,.74)
      if(place.theme==='forest'&&count%2===0){
        for(const [h,d] of [[.16,-.17],[.16,.17],[.44,0]]){
          part(0,h,d,1.62,.33,.33,wood,1)
          for(const end of [-1,1])part(end*.814,h,d,.016,.269,.269,oak,1)
        }
      }else if(place.theme==='farm'){
        for(const dx of [-.39,.39]){
          for(let k=0;k<3;k++)part(dx,.115+k*.16,0,.73,.136,.65,oak)
          for(let k=0;k<9;k++)part(dx+(k%3-1)*.195,.53+random()*.08,Math.floor(k/3)*.2-.2,.19,.2,.19,k%3?'#d8833b':'#c64e30',2)
        }
      }else{
        for(const dx of [-.6,.6])part(dx,.18,0,.145,.62,.5,ink)
        for(let k=-1;k<=1;k++)part(0,.51,k*.19,1.65,.095,.172,oak)
      }
      count++
    }
  }
  streetCorners(scene,lots,planting)
  finish();batch.flush()
}
