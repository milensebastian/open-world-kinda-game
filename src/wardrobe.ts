import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {Profile} from './profiles'
import type {Activity} from './poses'

const ink='#263345',cream='#fff2d6',brass='#d69d4b',leaf='#4c805b'
function part(parent:T.Object3D,geo:T.BufferGeometry,color:string,x:number,y:number,z:number){
  const o=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.78}))
  o.position.set(x,y,z)
  parent.add(o)
  return o
}
function box(parent:T.Object3D,color:string,x:number,y:number,z:number,w:number,h:number,d:number,r=.004){
  return part(parent,new RoundedBoxGeometry(w,h,d,2,r),color,x,y,z)
}
function oval(parent:T.Object3D,color:string,x:number,y:number,z:number,w:number,h:number,d:number){
  const o=part(parent,new T.SphereGeometry(1,16,10),color,x,y,z)
  o.scale.set(w,h,d)
  return o
}
function ring(parent:T.Object3D,color:string,x:number,y:number,z:number,r:number,t:number){
  return part(parent,new T.TorusGeometry(r,t,6,24),color,x,y,z)
}

// Caps, pins and bags are attached to the skeleton so that turns, waves and
// changes of posture all move the accessories with the wearer.
export function wardrobe(p:Profile,head:T.Bone,chest:T.Bone){
  const {job,top,lower}=p
  if(job==='player'||job==='photographer'||job==='reader'||job==='florist'){
    const pack=new T.Group()
    chest.add(pack)
    pack.position.set(job==='player'?.105:.033,-.085,.17)
    pack.rotation.z=job==='player'?-.38:-.14
    const fabric=job==='player'?'#54726b':top
    box(pack,ink,0,0,0,.335,.293,.141,.045)
    box(pack,fabric,0,.055,.062,.33,.177,.064,.028)
    box(pack,cream,.064,.052,.098,.095,.049,.008)
    box(pack,ink,.064,.052,.104,.057,.009,.006)
    for(const s of [-1,1]){
      box(pack,'#78473b',s*.105,-.069,.081,.043,.126,.019)
      box(pack,brass,s*.105,-.053,.094,.052,.032,.012)
      box(chest,ink,s*.115,.01,.083,.043,.19,.064,.015).rotation.x=-.65
    }
    if(job==='player'){
      box(chest,'#374c4b',-.012,.007,.143,.043,.313,.039,.012).rotation.z=.72
      box(pack,brass,-.107,.065,.096,.045,.028,.015)
      return
    }
  }
  const crown=new T.Group()
  head.add(crown)
  crown.position.set(0,.155,.012)
  if(job==='baker'){
    part(crown,new T.CylinderGeometry(.137,.128,.08,24),cream,0,.017,0)
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7
      oval(crown,cream,.079*Math.cos(a),.086,.077*Math.sin(a),.081,.078,.081)
    }
    oval(crown,cream,0,.11,0,.096,.076,.096)
  }else if(job==='courier'||job==='mechanic'){
    const color=job==='courier'?'#f69036':'#278286'
    oval(crown,color,0,.01,0,.146,.108,.16)
    for(const side of [-1,1]){
      oval(crown,ink,side*.054,.095,0,.017,.012,.073)
      box(crown,cream,side*.135,0,-.009,.012,.017,.12)
    }
    box(chest,ink,0,-.099,.167,.315,.348,.16,.04)
    box(chest,color,0,-.1,.233,.295,.29,.071,.028)
    box(chest,cream,0,-.112,.272,.26,.024,.009)
    for(const side of [-1,1])box(chest,ink,side*.119,-.04,-.107,.033,.245,.036).rotation.z=side*.13
  }else if(job==='gardener'||job==='orchardist'||job==='ranger'){
    const straw=job==='ranger'?lower:'#d6ad69'
    oval(crown,straw,0,.005,.01,.224,.019,.214)
    oval(crown,straw,0,.033,.01,.148,.093,.153)
    part(crown,new T.CylinderGeometry(.145,.149,.029,32),job==='ranger'?ink:top,0,.033,.01)
  }else if(job==='engineer'||job==='cleaner'||job==='guide'){
    const color=job==='engineer'?'#ecaa39':job==='cleaner'?'#318398':'#ab4938'
    oval(crown,color,0,.02,0,.143,.105,.164)
    oval(crown,color,0,-.014,-.126,.124,.014,.089)
    box(crown,cream,0,.024,-.164,.058,.029,.009)
    if(job==='engineer')ring(crown,color,0,.003,0,.151,.012).rotation.x=Math.PI/2
  }else if(job==='florist'||p.id%4===0){
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5
      oval(crown,i%2?cream:top,.106+.023*Math.cos(a),-.03+.023*Math.sin(a),-.082,.016,.018,.014)
    }
    oval(crown,brass,.106,-.03,-.096,.012,.012,.01)
  }
  if(job==='librarian'||job==='scientist'||job==='reader'){
    for(const s of [-1,1]){
      ring(head,ink,s*.043,.06,-.116,.036,.003)
      box(head,ink,s*.088,.068,-.067,.004,.005,.108).rotation.y=s*.16
    }
    box(head,ink,0,.064,-.116,.018,.004,.004)
  }
  if(job==='guide'||job==='scientist'||job==='surveyor'){
    for(const s of [-1,1])box(chest,ink,s*.035,-.037,-.12,.009,.195,.009).rotation.z=-s*.35
    box(chest,cream,0,-.155,-.129,.087,.108,.009)
    box(chest,top,0,-.133,-.136,.07,.03,.006)
    for(let i=0;i<2;i++)box(chest,ink,0,-.168-i*.013,-.136,.058,.005,.006)
  }
}

// Hand tools use the palm position in actor space and a gravity-relative
// orientation. This keeps a tray level and the watering spout pointing down.
export function equipment(p:Profile,root:T.Group,hands:T.Bone[]){
  const {job,top}=p
  const item=new T.Group()
  let pivot:T.Object3D|undefined
  let both=false
  switch(job){
    case 'reader':
    case 'librarian':
      both=true
      for(const side of [-1,1]){
        const cover=new T.Group()
        cover.rotation.z=side*.26
        item.add(cover)
        box(cover,'#923e34',side*.09,0,0,.18,.012,.223)
        box(cover,cream,side*.09,.018,0,.172,.028,.214)
        for(let i=0;i<6;i++)box(cover,'#aa9882',side*.09,.033,-.066+i*.022,.118,.002,.005)
      }
      pivot=new T.Group()
      item.add(pivot)
      box(pivot,cream,.088,.034,0,.166,.002,.211)
      break
    case 'scientist':
    case 'surveyor':
      both=true
      box(item,ink,0,0,0,.29,.018,.21,.012)
      box(item,'#89dbd9',0,.011,0,.261,.006,.18)
      for(let i=0;i<4;i++)box(item,'#36576d',-.07,.016,-.058+i*.035,.08+i*.012,.002,.008)
      break
    case 'engineer':
      box(item,'#859aa2',0,.056,0,.031,.27,.018)
      box(item,'#c45634',0,-.022,0,.039,.132,.023)
      ring(item,'#bacbd0',0,.209,0,.039,.012)
      break
    case 'gardener':
      part(item,new T.CylinderGeometry(.083,.101,.157,20),'#417f83',0,-.13,0)
      ring(item,'#274d54',0,-.059,0,.067,.011).rotation.y=Math.PI/2
      part(item,new T.CylinderGeometry(.02,.032,.221,12),'#417f83',0,-.114,.154).rotation.x=1.01
      part(item,new T.CylinderGeometry(.048,.025,.044,16),brass,0,-.05,.26).rotation.x=1.01
      break
    case 'florist':
      for(let j=0;j<7;j++){
        const a=j*2.4,x=Math.cos(a)*.068,z=Math.sin(a)*.06,y=.184+.03*(j%3)
        const stem=part(item,new T.CylinderGeometry(.004,.005,.34,6),leaf,x*.29,.075,z*.29)
        stem.rotation.set(z/y,0,-x/y)
        oval(item,[cream,'#ee8899','#f79044'][j%3],x,y,z,.046,.039,.044)
        oval(item,brass,x,y+.034,z,.017,.012,.017)
      }
      part(item,new T.CylinderGeometry(.104,.021,.153,12),'#bd8c64',0,.07,0)
      break
    case 'baker':
      both=true
      box(item,'#975630',0,0,0,.426,.023,.239)
      for(const x of [-.125,0,.125]){
        oval(item,'#e2963c',x,.056,0,.055,.049,.095)
        for(const z of [-.038,0,.038])oval(item,'#ffe2a1',x,.102,z,.036,.006,.009).rotation.y=.42
      }
      break
    case 'photographer':
    case 'ranger':
      both=true
      if(job==='photographer'){
        box(item,ink,0,0,0,.177,.108,.064)
        box(item,'#9eacae',0,.049,0,.175,.018,.068)
        box(item,ink,0,.068,0,.06,.026,.053)
      }
      for(const x of job==='ranger'?[-.054,.054]:[0]){
        part(item,new T.CylinderGeometry(.045,.043,.126,22),ink,x,0,.039).rotation.x=Math.PI/2
        ring(item,'#a5b8c1',x,0,.102,.041,.004)
        oval(item,'#365262',x,0,.102,.036,.036,.005)
      }
      break
    case 'orchardist':
      box(item,'#9d603a',0,-.104,0,.28,.14,.19)
      ring(item,'#754a29',0,-.066,0,.105,.01)
      for(let i=0;i<5;i++)oval(item,i%2?top:'#be4135',.094*Math.sin(i*2.4),-.024,.056*Math.cos(i*2.4),.049,.049,.049)
      break
    default:return
  }
  root.add(item)
  const other=new T.Vector3()
  return (action:Activity,time:number)=>{
    item.visible=action==='work'||(job==='librarian'&&action==='sit')
    if(!item.visible)return
    const palm=job==='orchardist'?0:1
    root.worldToLocal(hands[palm].getWorldPosition(item.position))
    if(both)item.position.lerp(root.worldToLocal(hands[0].getWorldPosition(other)),.5)
    item.position.z+=.04
    if(job==='baker')item.position.y-=.055
    if(pivot){
      item.rotation.x=-.47
      pivot.rotation.z=.27+2.58*T.MathUtils.smoothstep(time%4,2.94,3.68)
    }
    if(job==='scientist'||job==='surveyor')item.rotation.x=-.45
    if(job==='gardener')item.rotation.x=.39+.39*Math.sin(time*1.77+p.id)
    if(job==='engineer')item.rotation.z=.58*Math.sin(time*4.8+.49*Math.sin(time*1.23))
    if(job==='photographer'||job==='ranger')item.position.z+=.011
  }
}
