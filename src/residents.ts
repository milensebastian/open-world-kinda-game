import {countryPlaces} from './countryPlan'
import {paths} from './geography'
import * as T from 'three'
import {walkHeight,groundOffset} from './geography'
import {person} from './characterArt'
import {benches,lamps} from './planting'
import {people} from './scenery'
import {bicycle,wheelbase} from './bicycle'
import {type Activity} from './poses'

type Stop={x:number;z:number;action:Activity;seconds:number;facing:number}
const stop=(x:number,z:number,action:Activity='idle',seconds=1,facing=0):Stop=>({x,z,action,seconds,facing})
// Opposite quadrants keep the two long circuits on separate streets.
function cycleRoute(direction:number){
  const points=[
    [-12,-1.35],[-28,-1.35],[-30,-.85],[-30.6,0],[-30,.85],[-28,1.35],
    [-8,1.35],[-6,.8],[-4.4,-.6],[-3.6,-2.2],[-2,-3.6],[-.4,-4.6],[1.35,-7.2],
    [1.35,-29],[.85,-31],[0,-31.6],[-.85,-31],[-1.35,-29],[-1.35,-8],
    [-2,-6],[-3.5,-4.3],[-5.7,-2],[-8,-1.35]
  ]
  return points.map(([x,z])=>stop(x*direction,z*direction))
}
// Cyclic centerlines follow the existing streets. Destinations beside a bench
// use a frontal approach; only the seated pose settles onto the seat.
const routes:Stop[][]=[
  [stop(1,4,'wave',5),stop(3.8,3.2),stop(3.9,-.5,'idle',5),stop(3.8,3.2)],
  [stop(27,1,'work',8),stop(26,-1.2),stop(24,-2.7,'work',5),stop(26,-1.2)],
  [stop(1,27,'work',7),stop(-1.5,27),stop(-2.6,24.2,'work',5),stop(-1.5,27)],
  [stop(1,-27,'idle',5),stop(3,-25.1),stop(3,-24,'sit',12,Math.PI),stop(3,-25.1)],
  [stop(-27,1,'work',7),stop(-27.65,-1),stop(-27.65,-3.98),stop(-26,-3.98),stop(-26,-3,'sit',8,Math.PI),stop(-26,-3.98),stop(-27.65,-3.98),stop(-27.65,-1)],
  [stop(-4,-2,'idle',3),stop(-4.5,-4.7,'work',6),stop(-5.85,-4.52,'talk',6),stop(-4.5,-4.7)],
  cycleRoute(1),
  [stop(-3.7,1.5,'sweep',7),stop(-3.4,-1.2,'sweep',6),stop(-4.3,-2.9,'sweep',8),stop(-3.4,-1.2)],
  [stop(-6.15,-5.6,'work',5),stop(-7.25,-5.6,'work',4),stop(-8,-5.6,'work',3),stop(-8,-6.19,'idle',5,Math.PI),stop(-8,-5.6,'work',2)],
  cycleRoute(-1)
]
const names=[...people,'Street cleaner','Market baker','Cycle mechanic']
const lines=[
  ['The map says my stall is here. Good news for the bread.','Can you mark the cinnamon rolls, too?'],
  ['One bouquet for the window?','Make it two. The oven gets jealous.'],
  ['The courier called this express flour.','Did it arrive already risen?']
]
export function residents(scene:T.Scene,lots:{x:number;z:number;w:number;d:number}[],trees:{x:number;z:number;r:number}[]=[]){
  // Verify the entire segment, including its return edge, against solid scenery.
  const clear=(a:Stop,b:Stop)=>{
    const count=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.25))
    for(let k=0;k<=count;k++){const t=k/count,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
      if(Math.hypot(x,z)<2.65||lots.some(p=>Math.abs(x-p.x)<p.w/2+.24&&Math.abs(z-p.z)<p.d/2+.24))return false
    }return true
  }
  const allRoutes=[...routes],allNames=[...names]
  for(const place of countryPlaces){
    const path=paths.reduce((best,p)=>Math.min(...p.map(([x,z])=>Math.hypot(x-place.x,z-place.z)))<Math.min(...best.map(([x,z])=>Math.hypot(x-place.x,z-place.z)))?p:best,paths[0])
    let nearest=0;path.forEach(([x,z],i)=>{if(Math.hypot(x-place.x,z-place.z)<Math.hypot(path[nearest][0]-place.x,path[nearest][1]-place.z))nearest=i})
    for(let resident=0;resident<2;resident++){
      const section=path.slice(Math.max(0,nearest-8-resident*3),Math.min(path.length,nearest+9+resident*3))
      const loop=[...section,...section.slice(1,-1).reverse()].map(([x,z],i)=>stop(x,z,i===0?'work':'idle',i===0?6:0))
      if(loop.length>2&&loop.every((a,j)=>clear(a,loop[(j+1)%loop.length]))){
        allRoutes.push(resident?[...loop.slice(Math.floor(loop.length/2)),...loop.slice(0,Math.floor(loop.length/2))]:loop)
        allNames.push(place.name+(resident?' neighbor':' keeper'))
      }
    }
  }
  const roster=allRoutes.map((route,i)=>{
    if(!route.every((a,j)=>clear(a,route[(j+1)%route.length])))throw new Error('Blocked resident route: '+allNames[i])
    const actor=person(i+1),bike=i===6||i===9?bicycle(i===6?'#a86b47':'#498787'):undefined
    scene.add(actor.root);if(bike)scene.add(bike.group)
    const first=route[0];actor.root.position.set(first.x,walkHeight(first.x,first.z)+.24,first.z);actor.root.rotation.y=first.facing
    return {...actor,name:allNames[i],region:i<5?i:0,route,index:0,wait:bike?0:first.seconds,distance:0,bike,
      gaitPhase:0,poseDistance:0,radius:bike?.97:.43,passSide:1,velocity:0,ovenDuration:0,poseDt:0,inside:false,action:first.action,react:0,reaction:'wave' as Activity,heading:first.facing}
  })
  let nextEvent=18,clearAt=0,chat=0,chatIndex=0,replied=false,nextChat=0
  const streetProps=[
    ...lamps.map(([x,z])=>({x,z,w:.3,d:.3})),
    {x:-6.95,z:-4.94,w:1.65,d:.49},
    ...benches.map(([x,z])=>({x,z,w:2,d:.60})),
  ]
  function tick(dt:number,time:number,player:T.Vector3,announce:(s:string)=>void,speaker:number,playerRadius=.4){
    const florist=roster[5],baker=roster[8]
    if(speaker!==5&&speaker!==8&&!chat&&time>nextChat&&florist.index===2&&florist.wait>0&&florist.root.position.distanceTo(baker.root.position)<2){
      chat=5;chatIndex=(chatIndex+1)%lines.length;replied=false
      if(player.distanceTo(baker.root.position)<9){announce('Market baker: “'+lines[chatIndex][0]+'”');clearAt=time+5}
    }
    if(chat>0){chat=Math.max(0,chat-dt);if(chat<2.5&&!replied){replied=true;if(player.distanceTo(baker.root.position)<9){announce('Florist: “'+lines[chatIndex][1]+'”');clearAt=time+3}}if(!chat)nextChat=time+20}
    if(time>nextEvent){
      const options=roster.filter(n=>n.root.position.distanceTo(player)<12&&!n.bike&&n.action!=='sit'&&n!==baker&&n!==florist)
      const n=options[Math.floor(Math.random()*options.length)]
      if(n&&!chat&&!n.inside){const choices=[['wave','waves at a swallow. It ignores the invitation.'],['idle','stops to enjoy the breeze.'],['talk','rehearses a grand announcement for an audience of cobblestones.']] as const
        const [action,line]=choices[Math.floor(Math.random()*choices.length)];n.react=3.5;n.reaction=action;announce(n.name+' '+line);clearAt=time+4}
      nextEvent=time+20+Math.random()*16
    }
    if(clearAt&&time>=clearAt){announce('');clearAt=0}

    roster.forEach((n,i)=>{
      const p=n.root.position,here=n.route[n.index],to=n.route[(n.index+1)%n.route.length]
      n.inside=i===8&&n.index===3&&n.wait>0
      // Pass through the open threshold, wait in the oven room, and emerge.
      // The bakery walls hide the actor once fully inside.
      if(n.inside){
        const timeInside=n.ovenDuration-n.wait
        const travel=Math.min(1,Math.max(0,timeInside/.9),Math.max(0,n.wait/.9))
        p.z=-6.19-travel*1.22
      }
      n.root.visible=p.distanceToSquared(player)<48**2&&!(n.inside&&p.z< -7.05)
      let moved=0,action:Activity
      if(chat>0&&(n===florist||n===baker)){
        action='talk';const other=n===baker?florist.root.position:baker.root.position;n.heading=Math.atan2(other.x-p.x,other.z-p.z)
       }else if(i===speaker&&!n.bike){
        action=n.action==='sit'?'sit':'talk';n.heading=Math.atan2(player.x-p.x,player.z-p.z)
      }else if(n.react>0){n.react-=dt;action=n.reaction;n.heading=here.facing}
      else if(n.wait>0){n.wait-=dt;action=here.action;n.heading=here.facing
        if(n.inside){action='walk';moved=dt*1.1;n.distance+=moved;n.heading=n.wait<1?0:Math.PI}}
      else{
        const dx=to.x-p.x,dz=to.z-p.z,len=Math.hypot(dx,dz),speed=n.bike?(n.profile.job==='courier'?2.55:2.1):1.24*n.profile.tempo
        const desired=Math.atan2(dx,dz)
        const error=Math.atan2(Math.sin(desired-n.root.rotation.y),Math.cos(desired-n.root.rotation.y))
        const stopping=to.seconds>0&&!n.bike?Math.min(speed,Math.sqrt(2*2.1*len)):speed
        const goal=stopping*(1-.94*T.MathUtils.smoothstep(Math.abs(error),.45,1.72))
        n.velocity+=T.MathUtils.clamp(goal-n.velocity,-3.5*dt,2.2*dt)
        n.heading=desired
        moved=Math.min(len,dt*n.velocity)
        if(len>.001){
          const ux=dx/len,uz=dz/len,clearance=n.radius
          const valid=(x:number,z:number)=>{
            if(Math.hypot(x,z)<2.53||lots.some(b=>Math.abs(x-b.x)<b.w/2+.21&&Math.abs(z-b.z)<b.d/2+.21))return false
            if(trees.some(t=>Math.hypot(x-t.x,z-t.z)<t.r+.23))return false
            if(streetProps.some(b=>{
              const seat=(here.action==='sit'&&here.x===b.x&&here.z===b.z)||(to.action==='sit'&&to.x===b.x&&to.z===b.z)
              return !seat&&Math.abs(x-b.x)<b.w/2+.19&&Math.abs(z-b.z)<b.d/2+.19
            }))return false
            const closing=(q:T.Vector3,r:number)=>Math.hypot(x-q.x,z-q.z)<r&&Math.hypot(x-q.x,z-q.z)<Math.hypot(p.x-q.x,p.z-q.z)
            return !closing(player,clearance+playerRadius)&&!roster.some(o=>o!==n&&o.root.visible&&closing(o.root.position,clearance+o.radius+.08))
          }
          let nx=p.x+ux*moved,nz=p.z+uz*moved
          if(!valid(nx,nz)){
            // Keep right when paths cross; pedestrians can also pass on the left.
            let found=false
            for(const turn of [.65,1.05,1.52,1.85,-.65,-1.05,-1.52]){
              const angle=turn*n.passSide
              nx=p.x+(ux*Math.cos(angle)-uz*Math.sin(angle))*moved
              nz=p.z+(uz*Math.cos(angle)+ux*Math.sin(angle))*moved
              if(valid(nx,nz)){if(turn<0)n.passSide*=-1;found=true;break}
            }
            if(!found){nx=p.x;nz=p.z;n.velocity=0}
          }
          moved=Math.hypot(nx-p.x,nz-p.z)
          if(moved>.0001)n.heading=Math.atan2(nx-p.x,nz-p.z)
          p.x=nx;p.z=nz
        }
        n.distance+=moved;action=n.bike?'ride':'walk'
        const remaining=Math.hypot(p.x-to.x,p.z-to.z)
        // A person may be standing on a waypoint. Continue around them once
        // the route reaches their clearance boundary instead of circling it.
        const coversStop=(q:T.Vector3,r:number)=>Math.hypot(q.x-to.x,q.z-to.z)<r && remaining<r+.35
        const occupied=coversStop(player,n.radius+playerRadius)||roster.some(o=>o!==n&&o.root.visible&&coversStop(o.root.position,n.radius+o.radius+.08))
        if(remaining<.012||occupied){
          n.index=(n.index+1)%n.route.length
          n.wait=n.bike||occupied?0:to.seconds*(.86+Math.random()*.28)
          n.ovenDuration=n.wait
        }
      }
      p.y=walkHeight(p.x,p.z)+groundOffset(p.x,p.z)
      const turn=Math.atan2(Math.sin(n.heading-n.root.rotation.y),Math.cos(n.heading-n.root.rotation.y))
      const angularLimit=(n.bike?3.8:5.4)*dt
      const headingChange=T.MathUtils.clamp(turn*(1-Math.exp(-dt*10)),-angularLimit,angularLimit)
      n.root.rotation.y+=headingChange
      const steer=n.bike&&moved>.0001?T.MathUtils.clamp(Math.atan(wheelbase*headingChange/moved),-.61,.61):0
      if(n.bike){
        n.root.rotation.order='YXZ'
        const speed=moved/Math.max(dt,.001)
        const lean=-Math.atan(speed*speed*Math.tan(steer)/(9.81*wheelbase))
        n.root.rotation.z=T.MathUtils.damp(n.root.rotation.z,lean,9,dt)
      }
      if(!moved)n.velocity=T.MathUtils.damp(n.velocity,0,8,dt)
      if(n.bike)n.gaitPhase-=moved*2.65
      n.poseDistance+=moved
      n.poseDt+=dt
      const far=p.distanceToSquared(player)>32**2
      n.action=action
      if(n.root.visible&&(!far||n.poseDt>.066)){
        const c=Math.cos(n.root.rotation.y),s=Math.sin(n.root.rotation.y)
        const floor=(right:number,forward:number)=>{
          const x=p.x+c*right+s*forward,z=p.z+c*forward-s*right
          return walkHeight(x,z)+groundOffset(x,z)-p.y
        }
        n.animate(action,n.gaitPhase,n.poseDistance/Math.max(n.poseDt,.001),time*n.profile.tempo+i*1.67,n.poseDt,T.MathUtils.clamp(turn,-1,1),0,far?undefined:floor,undefined,undefined,steer)
        n.poseDt=0;n.poseDistance=0
      }
      if(n.bike){n.bike.group.position.copy(p);n.bike.group.quaternion.copy(n.root.quaternion);n.bike.spin(moved,n.gaitPhase,steer)}
    })
  }
  return {roster,tick,available:(i:number)=>!roster[i].inside&&!(chat>0&&(i===5||i===8))}
}
