import {villageRise,walkHeight,groundOffset} from './geography'
import type {detailBatch} from './details'

export const roofHeight=6.6
export const roofSite=(x:number,z:number)=>z===-49&&[5.6,11.5,17.4].includes(x)
const start=6.35,end=16.25,steps=36,run=(end-start)/steps
const level=villageRise(11.5,-49)+roofHeight
const oak='#996344'
const base=walkHeight(start,-52.25)+groundOffset(start,-52.25)
const rise=(level-base)/steps

// The bridge has two vertical layers. Walking down the alley below never
// selects the deck until the player reaches it from the top landing.
export function terraceFloor(x:number,z:number,height:number){
  if(z< -53.08||z> -47.22||x<3.49||x>19.51)return
  if(height>level-1.2){
    if(x>=16.25&&x<=18.57&&z<=-50.5)return level
    if(z< -50.17&&(Math.abs(x-5.6)<1.09||Math.abs(x-11.5)<1.09))return
    if(z> -47.72&&[4,5.1,11.4,12.5,16.7].some(u=>Math.abs(x-u)<.73))return
    if(z>=-50.77&&(x<=7.71||x>=9.39&&x<=13.61||x>=15.29||Math.abs(z+49)<.78))return level
  }
  if(x>=start&&x<end&&z<=-51.42)return base+(Math.floor((x-start)/run)+1)*rise
}
export function terraceBlocked(x:number,z:number,ground:number,bike:boolean){
  const next=terraceFloor(x,z,ground)
  if(next!==undefined)return bike||Math.abs(next-ground)>.34
  if(x>=start&&x<=18.84&&z>=-53.33&&z<=-51.12)return true
  return ground>walkHeight(x,z)+.31
}
export function terraceArea(x:number,z:number){
  return x>2.6&&x<20.5&&z> -54&&z< -46.8
}

export function roofWalk(frame:ReturnType<typeof detailBatch>['frame']){
  const p=frame(0,0,0,0),ink='#394e51',tile='#bea989',cream='#e5d8af'
  for(let j=0;j<steps;j++){
    const h=base+(j+1)*rise,x=start+(j+.5)*run
    p(x,(h+1.8)/2,-52.25,run,h-1.8,2.12,'#929d92')
    p(x,h-.037,-52.25,run+.02,.074,2.14,cream)
    if(j%4===0)for(const z of [-53.26,-51.24])p(x,h+.44,z,.065,.96,.065,ink)
  }
  for(const z of [-53.26,-51.24])p((start+end)/2,(base+level)/2+1,z,Math.hypot(end-start,level-base),.078,.078,ink,0,Math.atan2(rise,run))
  p(17.54,(level+1.8)/2,-52.16,2.58,level-1.8,2.32,'#91a39a')
  function rail(x:number,z:number,w:number,d:number){
    const n=Math.ceil(Math.hypot(w,d)/1.21)
    for(let j=0;j<=n;j++)p(x+j*w/n,level+.5,z+j*d/n,.054,1,.054,ink)
    for(const h of [.41,.98])p(x+w/2,level+h,z+d/2,Math.abs(w)+.06,.064,Math.abs(d)+.06,ink)
  }
  rail(16.25,-53.27,2.53,0);rail(18.78,-53.27,0,2.26)
  for(const x of [5.6,11.5,17.4]){
    p(x,level-.044,-49,4.82,.09,4.12,tile)
    rail(x-2.36,-47.01,4.72,0)
    if(x!==17.4)rail(x-2.36,-50.99,4.72,0)
    else {rail(15.04,-50.99,1.21,0);rail(18.78,-50.99,.98,0)}
    for(const s of [-1,1]){
      const edge=x+s*2.36
      if(edge<4||edge>19)rail(edge,-50.99,0,3.98)
      else {rail(edge,-50.99,0,.99);rail(edge,-48,0,.99)}
    }
  }
  for(const x of [8.55,14.45]){
    for(let k=-3;k<=3;k++)p(x+k*.16,level-.086,-49,.156,.17,2.08,oak)
    for(const z of [-50,-48])rail(x-.59,z,1.18,0)
  }
  // Keep the route down the middle open to the sunset lookout.
  for(const x of [4,5.1,11.4,12.5,16.7]){
    p(x,level+.21,-47.25,1.04,.42,.39,'#ad6c4d')
    for(let j=-1;j<=1;j++)p(x+j*.32,level+.56,-47.25,.49,.49,.44,'#619263',2)
  }
  for(const x of [5.6,11.5]){
    p(x,level+.43,-50.57,1.8,.12,.47,oak)
    p(x,level+.73,-50.8,1.8,.44,.085,oak)
    for(const s of [-1,1])p(x+s*.69,level+.21,-50.57,.11,.42,.41,ink)
  }
}
