import * as T from 'three'
import {detailBatch} from './details'
import {villageRise,streetBend,terrainHeight,groundOffset,nearTrail} from './geography'
import {houses,type Footprint,type plantingPlan} from './planting'

const charcoal='#36474b',mint='#60b39d',ochre='#df9d45',paper='#eee8cd',steel='#748082'
type Part=ReturnType<ReturnType<typeof detailBatch>['frame']>

function drinks(p:Part,body:string){
  p(0,.95,0,1.04,1.87,.63,body)
  for(const x of [-.39,.39])p(x,.047,0,.16,.094,.56,charcoal)
  p(0,1.24,.321,.91,.97,.033,charcoal)
  p(0,1.24,.344,.87,.93,.023,paper)
  const labels=['#2a7884','#88aa85','#d79a48','#b65941','#aebeba']
  for(let j=0;j<3;j++){
    const y=.88+j*.3
    p(0,y-.076,.37,.86,.035,.07,steel)
    for(let i=0;i<6;i++){
      const x=(i-2.5)*.136,tint=labels[(i+j*2)%5]
      p(x,y+.05,.373,.087,.151,.05,tint)
      p(x,y+.039,.403,.089,.049,.012,paper)
      p(x,y+.15,.373,.059,.046,.044,tint)
      p(x,y-.044,.397,.038,.017,.015,charcoal)
    }
  }
  p(-.11,.29,.33,.64,.21,.055,charcoal)
  p(-.11,.354,.36,.59,.035,.034,steel)
  p(.327,.567,.336,.226,.174,.058,charcoal)
  p(.33,.59,.37,.14,.042,.02,ochre)
  p(-.22,.603,.334,.4,.035,.03,paper)
}

function utility(p:Part){
  p(0,.68,0,.73,1.35,.48,'#71976f')
  p(0,1.38,0,.8,.09,.53,'#93af86')
  p(0,.69,.256,.62,1.19,.05,'#85a27b')
  for(let i=0;i<5;i++)p(-.081,.26+i*.053,.286,.32,.021,.015,charcoal)
  p(.225,.76,.29,.038,.155,.053,steel)
  p(-.136,1.085,.29,.24,.11,.018,paper)
  p(-.136,1.085,.303,.155,.024,.015,charcoal)
}

function mirror(p:Part){
  p(0,1.26,0,.077,2.56,.084,'#b4653b')
  p(0,2.33,.051,.81,.81,.131,'#ca713f',3)
  p(0,2.33,.13,.735,.735,.044,charcoal,3)
  p(0,2.33,.162,.703,.703,.033,'#b6cdc4',3)
  p(-.095,2.45,.183,.32,.028,.009,paper,0,.63)
  p(-.044,2.375,.183,.17,.019,.009,paper,0,.63)
  p(.38,.031,.16,.38,.062,.38,charcoal)
  p(.38,.303,.16,.313,.511,.313,'#dc7039',4)
  p(.38,.32,.16,.206,.09,.206,paper,4)
}

function arrow(p:Part,dir:number){
  p(0,0,0,.92,1.21,.13,charcoal)
  p(0,0,.072,.873,1.162,.035,paper)
  p(0,0,.096,.768,1.065,.022,ochre)
  p(0,-.255,.12,.51,.076,.023,'#973f3e')
  for(const s of [-1,1])p(.179*dir,-.255+s*.079,.12,.235,.068,.024,'#973f3e',0,-s*dir*.74)
  p(0,.187,.114,.43,.407,.026,paper)
  p(0,.211,.135,.308,.146,.025,charcoal)
  for(const s of [-1,1])p(.122*s,.059,.138,.058,.048,.02,charcoal)
}

export function streetCorners(scene:T.Scene,lots:Footprint[],plan:ReturnType<typeof plantingPlan>){
  const batch=detailBatch(scene)
  function fixture(x:number,z:number,yaw:number,kind:number){
    const w=kind===0?1.07:kind===1?.81:1.18,d=kind===0?.72:.56
    const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw)),width=w*c+d*s,depth=w*s+d*c
    if(lots.some(b=>Math.abs(x-b.x)<(width+b.w)/2+.05&&Math.abs(z-b.z)<(depth+b.d)/2+.05))return
    const y=terrainHeight(x,z)+groundOffset(x,z)
    const p=batch.frame(x,y,z,yaw)
    p(0,-.071,0,w,.15,d,steel)
    if(kind===0)drinks(p,mint)
    else if(kind===1)utility(p)
    else mirror(p)
    lots.push({x,z,w:width,d:depth})
    plan.reserve(x,z,width+.33,depth+.33)
  }
  // Leave the baker's route and the two bicycle circuits unobstructed.
  fixture(9.3,-6.75,0,1)
  fixture(4.85,-6.72,-.21,2)
  fixture(-9.57,-5.87,.21,0)
  fixture(7.28,5.81,Math.PI,0)
  fixture(-7.13,5.79,Math.PI,2)
  fixture(5.16,6.63,Math.PI,1)
  for(const [x,z,dir] of [[-5,-4,1],[5,4,-1],[-5,5,1],[4,-6,-1]]){
    const p=batch.frame(x,terrainHeight(x,z)+3.94,z,z>0?Math.PI:0)
    p(-.43,.39,0,.92,.068,.1,charcoal)
    arrow(batch.frame(x+(z>0?.79:-.79),terrainHeight(x,z)+3.78,z,z>0?Math.PI:0),dir)
  }
  // Upper courtyard stairs set into the side of the plaza buildings.
  for(const [x,z,s] of [[-5,-9,1],[4,-10,-1],[-6,9,1],[6.5,9,-1]]){
    const p=batch.frame(x,terrainHeight(x,z)+.21,z,s*Math.PI/2)
    for(let i=0;i<12;i++){
      const h=(i+1)*.16
      p((i-5.5)*.267,h/2-.07,.44,.267,h+.14,.91,'#c2c3af')
      if(i%3===0)p((i-5.5)*.267,h+.405,.868,.043,.87,.043,charcoal)
    }
    p(0,1.86,.868,3.63,.059,.059,charcoal,0,.54)
    p(1.89,.94,.44,.83,1.96,.91,'#a4a99b')
    p(1.89,2.83,.14,.85,1.85,.32,'#566b68')
    p(1.89,3.85,.43,1.18,.106,1.07,mint)
    const sx=x+s*.43
    lots.push({x:sx,z,w:.93,d:4.61})
    plan.reserve(sx,z,1.1,4.8)
  }
  for(const axis of [1,-1])for(const end of [-1,1])for(const a of [12.9,22.2,29.3]){
    const b=streetBend(a)*(axis===1?.38:1)+end*2.27
    const x=axis===1?a*end:b,z=axis===1?b:a*end
    const p=batch.frame(x,terrainHeight(x,z)+.182,z,axis===1?0:Math.PI/2)
    p(0,0,0,.59,.016,.31,charcoal)
    for(let j=-3;j<=3;j++)p(j*.071,.01,0,.032,.012,.27,'#899992')
  }
  // Keep doors and garden paths clear. Village shops get a street-facing
  // cabinet or drinks machine, homes get shutters and numbered mail slots.
  for(const [i,[x,z,w,h,d,angle]] of houses.entries()){
    const yaw=(angle??0)+(z>0?Math.PI:0)
    const c=Math.cos(yaw),s=Math.sin(yaw),out=d/2
    const outside=angle!==undefined
    const base=outside?terrainHeight(x,z)+.1:villageRise(x,z)
    const trim=[mint,'#b95943','#548295',ochre,'#819567'][i%5]
    const side=i%2?-1:1
    const shop=!outside||i%4===0
    const p=batch.frame(x,base,z,yaw)
    if(shop){
      const eave=outside?2.49:2.82
      // End caps and striped scallops below the canvas awnings.
      const span=w*(outside?.74:.85)
      for(let k=0;k<11;k++){
        const dx=span*((k+.5)/11-.5)
        p(dx,eave-.17,out+(outside?1.05:1.25),span/11,.185,.075,k%2?paper:trim)
      }
      const edge=side*(w/2-.14)
      p(edge,eave+.65,out+.36,.055,.065,.94,charcoal)
      p(edge,eave+.18,out+.72,.18,.884,.74,trim)
      for(const dy of [.08,.28])p(edge,eave+dy,out+1.098,.123,.082,.028,paper)
    }else{
      p(side*w*.42,1.11,out+.08,.28,.37,.16,trim)
      p(side*w*.42,1.18,out+.17,.22,.038,.025,charcoal)
      p(side*w*.42,1.04,out+.17,.13,.047,.023,paper)
      if(i%3===1){
        p(-w*.31,1.9,out+.07,1.05,.79,.18,'#667b79')
        for(let k=0;k<5;k++)p(-w*.31,1.63+k*.134,out+.18,1,.08,.05,trim)
      }
    }
    if(i>3&&i%3!==1&&(!outside||shop||i%7===0)){
      const dx=side*w*.31,dz=out+.84
      const px=x+c*dx+s*dz,pz=z+c*dz-s*dx
      if(!nearTrail(px,pz,2.53)&&(outside||Math.hypot(px,pz)>11)&&Math.abs(terrainHeight(px,pz)-base)<.36)
        fixture(px,pz,yaw,shop?0:1)
    }
    if(outside&&!shop)continue
    // Side walls face the cross streets. Add a recessed service bay,
    // clerestory windows, a vent and a rain pipe at different heights.
    const wall=batch.frame(x+c*side*w*.5,base,z-s*side*w*.5,yaw+side*Math.PI/2)
    const length=d*.67,plaster=['#b6b59e','#a2aaa3','#b8ad96','#b1baaa'][i%4]
    const top=Math.min(h*(outside?1.9:1)-.42,5.94)
    if(i>3){
      wall(0,1.47,.013,d*.98,3.23,.14,plaster)
      wall(-.29,1.18,.098,length,2.37,.078,steel)
      for(let k=0;k<9;k++)wall(-.29,.16+k*.255,.15,length-.135,.233,.041,'#a4ada4')
      wall(-.29,2.49,.213,length+.21,.139,.45,trim)
    }
    wall(0,top-.61,.025,d*.94,1.38,.12,plaster)
    wall(-.2,top-.6,.109,length,.81,.075,charcoal)
    for(let k=0;k<4;k++)wall((k-1.5)*length*.25-.2,top-.6,.162,length*.25-.094,.69,.044,'#779395')
    wall(0,top+.133,.11,d,.18,.32,trim)
    wall(d*.438,top*.51,.184,.083,top+.27,.085,steel)
    for(let j=0;j<3;j++)wall(d*.438,.71+j*1.94,.18,.14,.071,.12,charcoal)
  }
  batch.flush()
}
