import {countryPlaces} from './countryPlan'
const greetings:Record<string,string[]>={
'Town guide':['Morning! The fountain is a fine place to get your bearings.','Head uphill for the library.'],
'Lab scientist':['These office windows catch the morning sun.','The best view in the city is up at Sky Pavilion.'],
'Workshop engineer':['I just finished tuning a bike.','Take a spin along the south road.'],
'Campus librarian':['Pull up a seat on the terrace.','I saved the window seat for you.'],
'Garden keeper':['Smell the rosemary? It does love this patch of sun.','Those roses by the pond opened this morning.'],
'Florist':['A sprig of rosemary for the baker, and roses for the window.','Hello there! The garden has been generous today.'],
'Town courier':['Coming through! Fresh bread waits for nobody.','Morning! One last parcel before the cinnamon rolls go cold.'],
'Street cleaner':['Mind the little pile! The breeze and I are still negotiating.','I had these leaves sorted until that swallow flew past.'],
'Market baker':['Caught the first batch, did you? Still warm.','The florist brings the rosemary. I supply the rolls.'],
'Cycle mechanic':['Passing on your side! Listen to that freshly tuned wheel.','Hear a rattle? That’s my lunch tin, thankfully.']}
for(const place of countryPlaces){
 const text={
  forest:['The trail winds through the ferns. Look for the rocky ridge above the trees.','I keep the woodland path clear after the rain.'],
  farm:['The terraced garden is just beyond these cottages.','We share the orchard harvest with the neighboring villages.'],
  lake:['Follow the reeds to the lakeshore. The water is calm this morning.','The cottages face the water here. Take the footpath through the gardens.'],
  coast:['You can walk down to the sea from here.','The coastal trail connects us to the next village.']
 }[place.theme]
 greetings[place.name+' keeper']=text
 greetings[place.name+' neighbor']=[text[1],'Welcome to '+place.name+'. Stay a while.']
}
type Candidate={name:string;distanceSq:number;visible:boolean;available:boolean}
export function interactionManager(count:number){
  const visits=new Uint16Array(count),readyAt=new Float64Array(count),entered=new Uint8Array(count)
  let active=-1,until=0,next=0,line=''
  return {update(now:number,actors:Candidate[]){
    let closest=-1,best=Infinity
    for(let i=0;i<count;i++){
      const a=actors[i]
      if(a.distanceSq>3.5**2)entered[i]=0
      if(a.distanceSq>9||!a.visible||!a.available)continue
      if(!entered[i]&&now>=readyAt[i]&&a.distanceSq<best){best=a.distanceSq;closest=i}
    }
    if(active>=0){const a=actors[active]
      if(now>=until||a.distanceSq>3.2**2||!a.visible||!a.available){active=-1;next=now+.55}}
    if(active<0&&closest>=0&&now>=next){
      active=closest;const lines=greetings[actors[active].name]
      line=lines[visits[active]++%lines.length];until=now+4.8;readyAt[active]=now+24;entered[active]=1
    }
    return {active,line}
  }}
}
