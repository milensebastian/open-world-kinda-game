import {countryPlaces} from './countryPlan'

export const models=['AvatarC','AvatarA','AvatarB','HairSample_Male','Sakurada_Fumiriya','Sendagaya_Shino','Victoria_Rubin','Vita','HairSample_Female'] as const
const jobs=['player','guide','scientist','engineer','librarian','gardener','florist','courier','cleaner','baker','mechanic'] as const
export type Job=typeof jobs[number]|'photographer'|'ranger'|'reader'|'surveyor'|'orchardist'
const townModels=[0,1,4,3,5,1,6,0,3,8,2]
const townHair=[0,1,4,3,5,7,6,0,4,8,1]
const palette=['#e1a33c','#5488bd','#4b967c','#a56c77','#79884d','#df7489','#e46b32','#4496a2','#bc845c','#6c71ab','#5394b6','#b26b48','#426480']
const hair=['#48302d','#213042','#804238','#b87b49','#453248','#312724','#805954','#363548','#5a3826','#987367','#545050']
const tones=['#fff8ef','#e0b796','#f6d5b7','#bc8867','#ffece1']
const rural={
  lake:['surveyor','reader'],forest:['ranger','photographer'],
  coast:['photographer','surveyor'],farm:['orchardist','gardener']
} as const

// Roster IDs are permanent. Neighbors use different silhouettes even when
// they share an occupation with someone in the next district.
export function profile(id:number){
  const local=id-jobs.length
  const place=countryPlaces[Math.floor(local/2)]
  const job:Job=local<0?jobs[id]:rural[place.theme][local%2]
  // Short styles are also fitted to other bodies. Long hair stays on
  // its original rig so its silhouette lines up with the shoulders.
  const outfits=[2,5,3,8,4,0,6,1]
  const model=local<0?townModels[id]:outfits[(local*5)%outfits.length]
  const cuts:number[][]=[[0,3,4,7],[1,7,6,8],[2,6,1,7],[3,0,4,7],[4,3,0,7],[5,1,7,8],[6,8,1,7],[],[8,6,7,1]]
  const haircut=local<0?townHair[id]:cuts[model][Math.floor(local/8)%4]
  return {
    id,job,model,haircut,
    size:id===0?1:.96+((id*7)%11)*.009,
    top:palette[(id+palette.length-1)%palette.length],
    lower:palette[(id*7+4)%palette.length],
    hair:hair[(id*7+3)%hair.length],skin:tones[(id*3+2)%tones.length],
    tempo:id===0?1:.9+(id*13%19)/100
  }
}
export type Profile=ReturnType<typeof profile>
