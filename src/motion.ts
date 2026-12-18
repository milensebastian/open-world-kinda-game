import type {Vector2} from 'three'

// Keep movement independent of the trailing camera. A held side or back
// input chooses one bearing, while forward + left/right steers continuously.
export function walkingGuide(){
  let heading=0,previousX=0,previousZ=0
  return {
    reset(){previousX=previousZ=0},
    steer(x:number,z:number,yaw:number,dt:number,drag:boolean){
      const side=Math.sign(x),along=Math.sign(z)
      if(drag||(!previousX&&!previousZ))heading=yaw
      if(drag){
        if(side||along)heading+=Math.atan2(-x,-z)
      }else if(along<0){
        heading-=side*dt*2.25
      }else if((side||along)&&(side!==previousX||along!==previousZ)){
        // Releasing forward just before the steering key shouldn't add a turn.
        if(!(previousZ<0&&side===previousX&&!along))
          heading=yaw+Math.atan2(-x,-z)
      }
      previousX=side;previousZ=along
      return heading
    }
  }
}

export function followWalking(yaw:number,facing:number,dt:number){
  const gap=facing-Math.PI-yaw
  const angle=Math.atan2(Math.sin(gap),Math.cos(gap))
  const limit=4.2*dt
  return yaw+Math.max(-limit,Math.min(limit,angle*(1-Math.exp(-7*dt))))
}

// World units are metres. Limit the length of acceleration, not each axis,
// so diagonal starts and reversals obey the same traction limit.
export function approachVelocity(v:Vector2,x:number,z:number,dt:number,air:boolean,water:boolean){
  const speed=Math.hypot(x,z)
  const ratio=water?Math.min(1,1.52/Math.max(.001,speed)):1
  const dx=x*ratio-v.x,dz=z*ratio-v.y
  // Bring a released stick to rest within a closing step, even after a sprint.
  const brake=Math.max(12,v.length()*6)
  const acceleration=water?2.65:air?(speed?2.1:.18):!speed?brake:v.x*dx+v.y*dz<0?15:7.8
  const k=Math.min(1,acceleration*dt/Math.max(1e-9,Math.hypot(dx,dz)))
  v.x+=dx*k
  v.y+=dz*k
}

// Integrate vertical velocity independently of the ground under the jump.
export function stepJump(height:number,velocity:number,dt:number,rise:number){
  const gravity=9.81
  height+=velocity*dt-.5*gravity*dt*dt-rise
  return height<=0?{height:0,velocity:0}:{height,velocity:velocity-gravity*dt}
}
