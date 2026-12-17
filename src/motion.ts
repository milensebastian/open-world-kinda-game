import type {Vector2} from 'three'

// World units are metres. Limit the length of acceleration, not each axis,
// so diagonal starts and reversals obey the same traction limit.
export function approachVelocity(v:Vector2,x:number,z:number,dt:number,air:boolean,water:boolean){
  const speed=Math.hypot(x,z)
  const ratio=water?Math.min(1,1.52/Math.max(.001,speed)):1
  const dx=x*ratio-v.x,dz=z*ratio-v.y
  const acceleration=water?2.65:air?(speed?2.1:.18):v.x*dx+v.y*dz<0?11:7.8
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
