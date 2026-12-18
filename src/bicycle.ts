import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const wheelbase=1.08
export const tireRadius=.349
export const stemZ=.37

// Dimensions use the same local axes as the character, facing positive Z.
export function bicycle(color:string){
  const group=new T.Group(),parts:T.BufferGeometry[]=[]
  function finish(g:T.BufferGeometry,c:string){
    const src=g.index?g.toNonIndexed():g;src.deleteAttribute('uv')
    const tint=new T.Color(c),rgb=new Float32Array(src.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3){rgb[i]=tint.r;rgb[i+1]=tint.g;rgb[i+2]=tint.b}
    src.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(src);if(src!==g)g.dispose()
  }
  type Point=[number,number,number]
  function bar(a:Point,b:Point,r:number,c:string){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),v=end.clone().sub(start)
    const g=new T.CylinderGeometry(r,r,v.length(),7);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()))
    const center=start.lerp(end,.5);g.translate(center.x,center.y,center.z);finish(g,c)
  }
  const wheels:T.Mesh[]=[]
  const material=new T.MeshToonMaterial({vertexColors:true})
  function batch(){const mesh=new T.Mesh(mergeGeometries(parts),material);mesh.castShadow=true;group.add(mesh);parts.forEach(p=>p.dispose());parts.length=0;return mesh}
  const steering=new T.Group()
  steering.position.z=wheelbase/2
  group.add(steering)
  for(const z of [-wheelbase/2,wheelbase/2]){
    const rim=new T.TorusGeometry(.32,.029,9,48);rim.rotateY(Math.PI/2);finish(rim,'#292f36')
    for(const side of [-1,1]){
      const lip=new T.TorusGeometry(.293,.009,5,44)
      lip.rotateY(Math.PI/2);lip.translate(side*.014,0,0);finish(lip,'#d5d4bd')
      const reflector=new T.BoxGeometry(.015,.085,.03)
      reflector.translate(side*.006,side*.231,0);finish(reflector,'#f29737')
    }
    bar([-.067,0,0],[.067,0,0],.041,'#adb5ad')
    for(let i=0;i<12;i++){const a=i*Math.PI/12;bar([0,Math.sin(a)*.293,Math.cos(a)*.293],[0,-Math.sin(a)*.293,-Math.cos(a)*.293],.004,'#c5c5ae')}
    const wheel=batch();wheel.position.set(0,tireRadius,z);wheels.push(wheel)
    if(z>0){steering.add(wheel);wheel.position.z=0}
  }
  const pedal:Point=[0,.36,0],saddle:Point=[0,.91,-.16],fork:Point=[0,.88,wheelbase/2]
  for(const [a,b] of [[saddle,pedal],[saddle,fork],[fork,pedal]])bar(a,b,.031,color)
  batch()
  bar(fork,[0,1.07,wheelbase/2],.024,'#727b70')
  bar([0,1.07,wheelbase/2],[0,1.07,stemZ],.024,'#727b70')
  bar([-.28,1.07,.37],[.28,1.07,.37],.029,'#695241')
  // Split stays flank the tires. The drivetrain sits on the right.
  for(const side of [-1,1]){
    bar([side*.056,tireRadius,.54],fork,.019,color)
    bar([side*.17,1.07,.37],[side*.295,1.07,.37],.032,'#492f28')
    bar([side*.165,1.05,.37],[side*.26,1.016,.422],.009,'#bcc7c3')
    const cable=new T.QuadraticBezierCurve3(new T.Vector3(side*.17,1.05,.38),new T.Vector3(side*.08,.88,.65),new T.Vector3(0,.76,.42))
    finish(new T.TubeGeometry(cable,9,.006,4,false),'#293439')
  }
  bar([0,.94,.54],[0,.94,.647],.068,'#36434a')
  bar([0,.94,.646],[0,.94,.66],.054,'#fff3b5')
  const forkMesh=batch()
  steering.add(forkMesh);forkMesh.position.z=-wheelbase/2
  for(const side of [-1,1]){
    const axle:Point=[side*.055,tireRadius,-.54]
    bar(axle,saddle,.014,color);bar(axle,pedal,.017,color)
    bar(axle,[side*.08,.74,-.66],.009,'#48494b')
    bar([side*.08,.74,-.79],[side*.08,.74,-.28],.014,'#495660')
    bar([.069,.36+side*.094,0],[.069,.34+side*.043,-.54],.008,'#3f4446')
  }
  for(let i=0;i<6;i++)bar([-.083,.74,-.79+i*.1],[.083,.74,-.79+i*.1],.011,'#586166')
  for(const [y,z,r] of [[.36,0,.094],[.34,-.54,.043]]){
    const ring=new T.TorusGeometry(r,.012,6,30)
    ring.rotateY(Math.PI/2);ring.translate(.069,y,z);finish(ring,'#8b9391')
  }
  bar([0,.73,-.79],[0,.73,-.83],.037,'#ed533e')
  const seat=new T.SphereGeometry(1,10,6);seat.scale(.145,.047,.158);seat.translate(0,.94,-.13);finish(seat,'#79553f');batch()
  const cranks=[-1,1].map(side=>{
    const arm=new T.Group()
    arm.position.set(side*.092,.36,0)
    group.add(arm)
    const rod=new T.Mesh(new T.BoxGeometry(.019,.021,.15),new T.MeshStandardMaterial({color:'#5e666a'}))
    rod.position.z=side*.075
    const pad=new T.Mesh(new T.BoxGeometry(.109,.022,.072),new T.MeshStandardMaterial({color:'#393f44'}))
    pad.position.set(side*.046,0,side*.15)
    arm.add(rod,pad)
    return {arm,pad}
  })
  return {group,spin(distance:number,phase=0,steer=0){
    steering.rotation.y=steer
    wheels[0].rotation.x+=distance/tireRadius
    wheels[1].rotation.x+=distance/(tireRadius*Math.cos(steer))
    for(const {arm,pad} of cranks){
      arm.rotation.x=-phase
      pad.rotation.x=phase
    }
  }}
}
