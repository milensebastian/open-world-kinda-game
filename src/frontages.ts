import type {detailBatch} from './details'
import {countryPlaces} from './countryPlan'
import {countryHomes} from './planting'

type Frame=ReturnType<typeof detailBatch>['frame']
type Part=ReturnType<Frame>
const ink='#35464a',brass='#dfa050',ivory='#f4e6c5',oak='#996343',glass='#537778'
const paints=['#ce7153','#478784','#b58b48','#658458','#637a96','#b76360']
const walls=['#e3cbab','#a6bdb1','#d9ba95','#c6c5b0','#b1b8ae','#e8d7b9']
const homesBySite=new Map(countryHomes.map(home=>[home.x+','+home.z,countryPlaces[home.place]]))

function gable(p:Part,w:number,d:number,y:number,rise:number,color:string,tiles:boolean){
  p(0,y,0,w,rise,d,'#d2c4a4',5)
  const half=w/2+.32,slope=Math.atan2(rise,w/2),length=half/Math.cos(slope)
  for(const side of [-1,1]){
    const roll=-side*slope
    const top=y+rise+.08
    p(side*half/2,top-half/2*Math.tan(slope),0,length,.16,d+.65,color,0,roll)
    const rows=tiles?7:3
    for(let j=1;j<=rows;j++){
      const run=half*j/rows
      p(side*run,top+.079-run*Math.tan(slope),0,.09,.075,d+.66,tiles?'#585e5d':ink,0,roll)
    }
    p(side*half,y-.32*Math.tan(slope),0,.12,.15,d+.72,ink)
  }
  p(0,y+rise+.18,0,.22,.19,d+.81,color)
}

function service(p:Part,x:number,y:number,z:number){
  p(x,y,z,1.04,.68,.42,'#dbd7c2')
  p(x-.14,y,z+.22,.54,.54,.045,ink,3)
  for(let j=-2;j<=2;j++)p(x-.14,y+j*.09,z+.25,.48-Math.abs(j)*.045,.028,.02,'#a7b0a6')
  p(x+.31,y+.13,z+.22,.17,.08,.04,'#587e89')
  p(x+.58,y-.44,z,.056,1,.06,ink)
  for(const s of [-1,1])p(x+s*.36,y-.38,z,.07,.09,.55,ink)
}

function display(p:Part,x:number,z:number,width:number,kind:number){
  // The dark back, goods, pendant and outer trim sit on different depth planes.
  p(x,1.3,z-.4,width,2.2,.08,'#483e38')
  p(x,1.82,z-.345,width-.12,.86,.02,'#a67550')
  p(x,2.25,z-.15,.025,.48,.03,ink)
  p(x,2.05,z-.15,.35,.14,.23,'#ffdc8c',4)
  p(x,.42,z-.17,width-.042,.66,.39,oak)
  if(kind===1){
    for(const s of [-1,1]){
      p(x+s*width*.22,1.16,z-.17,.71,.71,.065,ink,3)
      p(x+s*width*.22,1.16,z-.126,.59,.59,.026,'#9aaba0',3)
      p(x+s*width*.22,1.34,z-.085,.059,.58,.055,brass,0,s*.56)
    }
    p(x,1.52,z-.08,width*.46,.064,.05,brass)
  }else{
    for(const level of [.8,1.32]){
      p(x,level,z-.17,width-.06,.064,.37,'#dfb279')
      for(let j=-2;j<=2;j++){
        const u=x+j*width*.174
        if(kind===0){
          p(u,level+.13,z-.17,width*.16,.20,.22,'#e6a552',2)
          p(u,level+.21,z-.17,.078,.04,.1,ivory,0,.23)
        }else{
          const height=.18+.07*((j+kind+3)%3)
          p(u,level+height/2+.033,z-.18,width*.134,height,.15,paints[(j+kind+6)%6])
          p(u,level+.125,z-.092,width*.11,.044,.026,ivory)
        }
      }
    }
  }
  for(const s of [-1,1]){
    p(x+s*width*.5,1.38,z-.18,.115,2.72,.55,ink)
    p(x+s*width*.49,1.36,z+.105,.065,2.32,.038,ivory)
  }
  p(x,1.89,z+.08,width,.062,.065,ink)
  p(x,.68,z+.08,width,.11,.15,ink)
  p(x,.32,z+.02,width-.16,.61,.15,'#617c73')
}

export function townHouse(frame:Frame,i:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,terrace:boolean){
  const p=frame(x,y,z,yaw),front=d/2,tone=paints[i%6],wall=walls[i%6]
  const office=h>=18||i===4,traditional=!terrace&&!office&&(i===0||i===2||i%5===3)
  const roof=traditional?h-1.32:h
  const floors=Math.max(1,Math.round((roof-4)/3.1)),step=(roof-4)/floors
  const plaster=office?'#98ada9':wall
  // Meet at the slab instead of overlapping the side and rear faces.
  // The projecting belt covers the join after globe projection.
  p(0,1.35,-.26,w,3.3,d-.52,ink)
  p(0,3,0,w+.14,.16,d+.15,plaster)
  p(0,(roof+3)/2,0,w,roof-3,d,plaster)
  for(const s of [-1,1]){
    p(s*(w/2-.14),1.44,front-.22,.345,3.04,.64,wall)
    display(p,s*(w/4+.205),front,w/2-.98,i)
  }
  p(0,1.28,front-.39,1.39,2.62,.11,tone)
  p(0,1.52,front-.32,1.11,1.72,.067,glass)
  p(.41,1.18,front-.25,.055,.43,.079,brass)
  for(const s of [-1,1])p(s*.66,1.26,front-.16,.11,2.59,.53,oak)
  p(0,.09,front-.09,1.49,.18,.53,'#bcb6a0')
  p(0,2.88,front,w+.21,.38,.75,ink)
  p(0,3.57,front+.04,w-.22,1.12,.15,wall)
  if(i===0||i===2||i===7||i===10){
    // Wood lattice, paper lanterns and short fabric curtains at the doorway.
    for(const s of [-1,1]){
      p(s*(w*.5-.14),1.35,front+.126,.16,2.7,.17,oak)
      p(s*.96,2.42,front+.35,.044,.45,.04,ink)
      p(s*.96,2.13,front+.35,.335,.46,.325,i===2?'#f3ab62':'#e6754b',2)
      for(const h of [1.94,2.32])p(s*.96,h,front+.35,.17,.059,.17,ink)
      p(s*.32,2.29,front+.08,.59,.51,.043,tone)
      p(s*.32,2.25,front+.11,.19,.19,.036,ivory,3)
    }
    p(0,2.56,front+.11,1.68,.064,.078,oak)
  }else if(office){
    // Wrap glazed corner bays around the lobby.
    for(const s of [-1,1]){
      p(s*w*.5,1.52,0,.086,2.87,d*.93,ink)
      for(let j=-1;j<=1;j++)p(s*(w*.5+.06),1.51,j*d*.3,.074,2.63,d*.29,'#6a9291')
      p(s*(w*.5-.14),roof*.5,0,.32,roof-.08,.22+d,'#bfc9bc')
    }
  }
  // Side and rear windows stay visible from alleys and the orbit camera.
  for(let level=0;level<floors;level++){
    const v=4+(level+.5)*step
    const columns=office?5:2
    for(const sign of [-1,1]){
      p(0,v,sign*front,w*.89,step*.62,.095,ink)
      for(let k=0;k<columns;k++){
        const u=w*.89*((k+.5)/columns-.5)
        const lit=(i*3+level+k)%7===0
        p(u,v,sign*(front+.066),w*.89/columns-.117,step*.62-.125,.06,lit?'#f3c486':office?'#619298':glass)
        if(!office&&sign===1){
          for(const s of [-1,1])p(u+s*w*.164,v,front+.106,w*.078,step*.56,.045,lit?ivory:'#aec0af')
          p(u,v,front+.12,.069,step*.62,.055,ink)
        }
      }
      p(sign*w*.5,v,0,.09,step*.53,d*.68,ink)
      for(const a of [-1,1])p(sign*(w*.5+.062),v,a*d*.17,.062,step*.53-.12,d*.34-.14,office?'#699397':'#708889')
    }
    const bottom=4+level*step
    p(0,bottom,0,w+.21,.17,d+.19,office?ink:'#e0d8be')
    if(office||traditional&&level===floors-1)continue
    const bx=(i%2?1:-1)*w*.11
    p(bx,bottom,front+.43,w*.68,.215,.96,'#7c8781')
    p(bx,bottom+.9,front+.86,w*.68,.061,.067,ink)
    for(let j=-4;j<=4;j++)p(bx+j*w*.084,bottom+.45,front+.86,.044,.91,.044,ink)
    if((i+level)%2===0){
      p(bx,bottom+1.53,front+.57,w*.63,.026,.03,ink)
      for(const s of [-1,1])p(bx+s*.45,bottom+1.18,front+.58,.64,.72,.044,s>0?'#ece2cc':tone,0,.04*s)
    }else{
      p(bx,bottom+.38,front+.4,.71,.07,.53,oak)
      p(bx,bottom+.2,front+.4,.08,.37,.08,ink)
      for(const s of [-1,1]){
        p(bx+s*.84,bottom+.25,front+.4,.39,.42,.38,'#b87755')
        p(bx+s*.84,bottom+.62,front+.4,.52,.53,.55,'#578562',2)
      }
    }
  }
  if(traditional)gable(p,w,d,roof,1.32,'#596b69',true)
  else if(!terrace){
    p(0,roof,0,w+.23,.28,d+.25,ink)
    p(-w*.19,roof+.69,-.27,w*.45,1.23,d*.56,wall)
    if(i%2===1){
      p(w*.29,roof+1.28,0,.059,2.62,.054,ink)
      for(let j=0;j<3;j++)p(w*.29,roof+2.48-j*.21,0,.92-j*.15,.039,.053,ink)
    }
  }
  const side=frame(x,y,z,yaw+(i%2?-1:1)*Math.PI/2)
  service(side,-d*.2,3.53,w/2+.24)
  side(d*.39,roof/2,w/2+.13,.11,roof,.11,'#566465')
  side(d*.31,1.58,w/2+.135,.39,.55,.22,'#86958d')
  side(d*.31,1.64,w/2+.26,.23,.23,.05,ivory,3)
  for(let j=0;j<5;j++)side(.65+.051*(j%2),2.63-j*.123,w/2+.083,.018,.163,.022,'#77786e',0,j%2?.6:-.42)
  for(let j=0;j<3;j++)side(-.38+j*.24,.46+j*.135,w/2+.08,.41,.112,.025,'#919b8d')
}

export function villageHouse(frame:Frame,i:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number){
  const site=homesBySite.get(x+','+z)!
  const p=frame(x,y,z,yaw),front=d/2
  const forest=site.theme==='forest',coast=site.theme==='coast',farm=site.theme==='farm'
  const shop=i%4===0,old=forest&&!shop&&i%5===0
  const eave=shop?h*1.9-1.21:Math.max(2.74,h-.89)
  const wood=old?'#807b67':forest?'#996e4e':farm?'#bb7052':walls[i%6]
  const roof=forest?'#44665a':farm?'#835045':coast?'#506875':'#6d857a'
  p(0,eave/2,0,w,eave,d,wood)
  gable(p,w,d,eave,forest?1.75:farm?1.47:.97,roof,!forest&&!coast)
  p(0,eave-.1,front,w+.28,.18,.27,site.color)
  for(const s of [-1,1]){
    p(s*(w/2-.11),eave/2,front,.17,eave-.06,.18,ink)
    p(s*w/2,1.55,0,.085,1.28,d*.55,ink)
    p(s*(w/2+.05),1.55,0,.048,1.11,d*.50,glass)
    const u=s*w*.294
    p(u,1.49,front,w*.244,1.29,.18,ink)
    p(u,1.49,front+.11,w*.244-.15,1.12,.058,old?ink:i%3===1?'#ecc58e':glass)
    p(u,1.49,front+.15,.054,1.21,.05,ivory)
    p(u,1.54,front+.15,w*.236,.064,.05,ivory)
    if(old)p(u,1.55,front+.21,w*.281,.17,.086,oak,0,s*.33)
    if(forest||farm)for(let k=0;k<4;k++)p(s*w*.49,.35+k*.52,front,.24,.14,.24,oak)
  }
  p(0,1.13,front,1.24,2.29,.19,ink)
  p(0,1.07,front+.11,1.04,2.14,.077,coast?site.color:oak)
  p(.34,1.01,front+.2,.085,.16,.1,brass)
  if(coast&&shop){
    // Salt-stained siding and a loading shutter facing the service lane.
    p(0,1.38,-front,w*.79,2.79,.14,ink)
    for(let j=0;j<9;j++)p(0,.19+j*.3,-front-.094,w*.75,.26,.085,'#8ea7a1')
    p(0,2.81,-front-.16,w*.88,.19,.52,site.color)
    for(const s of [-1,1]){
      p(s*(w*.5-.23),eave*.5,-front,.12,eave-.08,.16,ivory)
      for(let k=-3;k<=3;k++)p(s*w*.5,eave*.5,d*.139*k,.078,eave-.1,.045,site.color)
    }
    p(-w*.34,2.07,front+.24,.56,.56,.095,'#d86243',3)
    p(-w*.34,2.07,front+.303,.34,.34,.05,ivory,3)
    for(const s of [-1,1])p(s*.7,2.15,front+.29,.26,.34,.28,'#eeba69',2)
  }else if(forest){
    for(const s of [-1,1])p(s*w*.46,eave/2,front+.063,.15,eave-.14,.18,old?'#5e6356':'#714f3e')
    for(let k=0;k<5;k++)p(0,.3+k*.51,-front,w+.055,.037,.095,'#715d49')
    if(old){
      for(let k=0;k<6;k++)p(w*.38-k*.135,eave-.14-.34*Math.sin(k),front+.19,.43,.42,.27,'#597853',2)
      p(0,.95,front+.247,1.34,.21,.061,'#786043',0,-.28)
    }
  }else if(!farm){
    // Lake cottages have painted shutters and striped shades.
    for(const s of [-1,1]){
      p(s*w*.294,2.21,front+.14,w*.307,.11,.52,site.color)
      p(s*w*.294,2.12,front+.37,w*.307+.04,.092,.067,ivory)
      for(const a of [-1,1])p(s*w*.294+w*a*.14,1.5,front+.138,.14,1.24,.069,site.color)
    }
  }
  if(shop){
    p(0,3.54,front,w*.81,.92,.22,site.color)
    p(0,eave-.83,front,w*.69,.88,.1,glass)
    for(let k=-2;k<=2;k++)p(w*k*.133,eave-.83,front+.064,.055,.92,.065,ink)
  }else if(coast){
    p(0,1.63,front+.18,.59,.59,.09,ivory,3)
    p(0,1.63,front+.24,.42,.42,.07,glass,3)
  }else{
    p(0,2.37,front+.25,1.89,.15,.72,roof)
    p(-w*.26,eave+.95,0,.43,1.85,.53,'#816253')
    p(-w*.26,eave+1.91,0,.56,.17,.68,ink)
  }
}
