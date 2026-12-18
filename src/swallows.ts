import * as T from 'three'
import {radius} from './planet'

// Flight paths live in globe coordinates, independent of the player and sky.
export function swallows(scene:T.Scene) {
  const flockCount=28,groupSize=5
  function batch(vertices:number[],color:string,count:number){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({color,side:T.DoubleSide}),count)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    scene.add(mesh)
    return mesh
  }
  // A slender body with a forked tail and swept, hinged wings.
  const bodies=batch([
    0,.045,.34, -.078,0,-.11, .078,0,-.11,
    0,-.064,.03, -.078,0,-.11, 0,.045,.34,
    0,.045,.34, .078,0,-.11, 0,-.064,.03,
    -.078,0,-.11, -.14,.024,-.36, .038,0,-.085,
    .078,0,-.11, .14,.024,-.36, -.038,0,-.085
  ],'#263b44',flockCount*groupSize)
  const wings=batch([
    0,0,.13, .36,.095,.14, 0,0,-.1,
    0,0,-.1, .36,.095,.14, .39,.072,-.035,
    .36,.095,.14, .72,-.022,-.136, .39,.072,-.035
  ],'#344b54',flockCount*groupSize*2)
  const routes=Array.from({length:flockCount},(_,i)=>{
    const y=1-2*(i+.5)/flockCount,r=Math.sqrt(1-y*y),a=i*2.39996
    const origin=new T.Vector3(r*Math.cos(a),y,r*Math.sin(a))
    if(!i)origin.set(-.22,.91,-.42).normalize()
    const heading=new T.Vector3(Math.cos(i*1.71),.23,Math.sin(i*1.71)).projectOnPlane(origin).normalize()
    return {origin,heading,side:new T.Vector3().crossVectors(origin,heading),speed:.048+.006*(i%5)}
  })
  const radial=new T.Vector3(),forward=new T.Vector3(),right=new T.Vector3()
  const pose=new T.Matrix4(),joint=new T.Matrix4(),size=new T.Vector3()
  return (time:number)=>{
    routes.forEach(({origin,heading,side,speed},i)=>{
      for(let j=0;j<groupSize;j++){
        const index=i*groupSize+j,phase=index*2.17
        const angle=time*speed-.022*j+.004*Math.sin(time*.84+phase)
        const c=Math.cos(angle),s=Math.sin(angle)
        const spread=(j%2?1:-1)*Math.ceil(j/2)*.027
        radial.copy(origin).multiplyScalar(c).addScaledVector(heading,s).addScaledVector(side,spread).normalize()
        forward.copy(heading).multiplyScalar(c).addScaledVector(origin,-s)
        right.crossVectors(radial,forward)
        pose.makeBasis(right,radial,forward)
        pose.setPosition(radial.multiplyScalar(radius+27+i%5+1.4*Math.sin(time*.83+phase)))
        pose.multiply(joint.makeRotationZ(.21*Math.sin(time*.92+i)))
        pose.scale(size.setScalar(.89+.16*Math.sin(phase)))
        bodies.setMatrixAt(index,pose)
        const beat=.5+.5*Math.sin(time*1.58+phase)
        const flap=.09+.63*Math.sin(time*13+phase)*T.MathUtils.smoothstep(beat,.28,.8)
        for(const dir of [-1,1]){
          joint.makeRotationZ(dir*flap).scale(size.set(dir,1,1)).premultiply(pose)
          wings.setMatrixAt(index*2+(dir+1)/2,joint)
        }
      }
    })
    bodies.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true
  }
}
