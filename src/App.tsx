import {countryPlaces,mosswood} from './countryPlan'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {ArrowRight, Check, Compass, Flower2, Trees, GraduationCap, Hammer, Headphones, Landmark, Map, MapPin, Navigation, Pause, Play, Shield, SlidersHorizontal, X} from 'lucide-react'
import IslandAtlas from './IslandAtlas'
import type {Point} from './geography'
const World = lazy(async()=>{const world=await import('./World');await world.loadWorld();return world})
const districts=[
 {name:'Central Plaza',type:'Fountain, shops and market streets',icon:Landmark,tint:'#a85c38'},
 {name:'East Exchange',type:'Glass offices',icon:Shield,tint:'#437a76'},
 {name:'South Works',type:'Workshop lane',icon:Hammer,tint:'#a77439'},
 {name:'Library Hill',type:'Reading terrace',icon:GraduationCap,tint:'#63738d'},
 {name:'Botanic Park',type:'Pond and rose garden',icon:Flower2,tint:'#65814c'},
 {name:'Arts Quarter',type:'Outdoor gallery',icon:Compass,tint:'#ab765b'},
 {name:'Sky Pavilion',type:'Hilltop terrace',icon:GraduationCap,tint:'#51756d'},
 {name:'Horizon Point',type:'Coastal lookout',icon:Navigation,tint:'#618880'},
 ...countryPlaces.map(place=>({name:place.name,type:({forest:'Woodland neighborhood',lake:'Lakeside homes',farm:'Orchard district',coast:'Coastal neighborhood'})[place.theme],icon:MapPin,tint:place.color})),
 {name:mosswood.name,type:'Old-growth forest and loop trails',icon:Trees,tint:'#296449'},
 {name:'Market Row',type:'North shopping street',icon:Landmark,tint:'#a05237'}
]
type Panel='help'|'map'|'pause'|null
function readSound(){try{return localStorage.getItem('pw-sound')==='on'}catch{return false}}
const keys=[['W A S D','Move'],['Shift','Run'],['Space','Jump'],['Drag','Orbit camera'],['Scroll','Zoom camera'],['E','Ride or park bicycle'],['M','District map'],['Esc','Pause or resume']]
export default function App(){
 const [district,setDistrict]=useState(0),[panel,show]=useState<Panel>(null),[sound,setSound]=useState(readSound)
 const closeRef=useRef<HTMLButtonElement>(null),overlay=useRef<HTMLDivElement>(null),origin=useRef<HTMLElement|null>(null)
 const [countryName,setCountryName]=useState('')
 const position=useRef<Point>([0,5.7]),[travelRequest,requestTravel]=useState(0)
 function enter(n:number){requestTravel(v=>v+1);setDistrict(n);show(null)}
 useEffect(()=>{function key(e:KeyboardEvent){if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='Escape'){show(panel?null:'pause')}if(e.code==='KeyM'){e.preventDefault();show(panel==='map'?null:'map')}}window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[panel])
 useEffect(()=>{if(!panel)return;origin.current=document.activeElement as HTMLElement;const prev=document.body.style.overflow;document.body.style.overflow='hidden';closeRef.current?.focus();function trap(e:KeyboardEvent){if(e.key!=='Tab'||!overlay.current)return;const els=overlay.current.querySelectorAll<HTMLElement>('button,a[href],input,select,textarea,[tabindex="0"]');if(!els.length)return;const [a,b]=[els[0],els[els.length-1]];if(document.activeElement===b&&!e.shiftKey){e.preventDefault();a.focus()}if(document.activeElement===a&&e.shiftKey){e.preventDefault();b.focus()}}document.addEventListener('keydown',trap);return()=>{document.body.style.overflow=prev;document.removeEventListener('keydown',trap);origin.current?.focus()}},[panel])
 function toggleSound(){setSound(v=>{try{localStorage.setItem('pw-sound',v?'off':'on')}catch{}return !v})}
 return <><main className="game"><Suspense fallback={<div className="world-load">Loading Sora Bay…</div>}><World district={district} onDistrict={setDistrict} travelRequest={travelRequest} onPosition={p=>{position.current=p;setCountryName(countryPlaces.find(v=>Math.hypot(p[0]-v.x,p[1]-v.z)<27)?.name??'')}} paused={!!panel} sound={sound}/></Suspense><div className="game-loc"><MapPin size={18}/>{countryName||districts[district].name}</div><div className="game-tools"><button onClick={()=>show('map')} aria-label="Open world map"><Map/></button><button onClick={()=>show('pause')} aria-label="Pause game"><Pause/></button></div></main>
 {panel&&<div className="veil" onClick={()=>show(null)}><div className="paper-modal" ref={overlay} role="dialog" aria-modal="true" aria-labelledby="panel-title" onClick={e=>e.stopPropagation()}><button className="round close" ref={closeRef} onClick={()=>show(null)} aria-label="Close"><X size={19}/></button><p className="eyebrow"><Compass size={14}/> SORA BAY</p><h2 id="panel-title">{panel==='map'?'World map':panel==='help'?'Explorer controls':'World paused'}</h2>{panel==='help'?<><div className="key-grid">{keys.map(([key,label])=><div key={key}><span>{label}</span><kbd>{key}</kbd></div>)}</div><p className="touch-note">The camera follows as you move. Hold forward and left or right to steer. Drag to look around.</p><button className="primary" onClick={()=>show(null)}>Got it <Check size={16}/></button></>:panel==='map'?<div className="map-list"><IslandAtlas position={position.current} names={districts.map(d=>d.name)} travel={enter}/>{districts.map(({name,type,icon:I,tint},i)=><button key={i} onClick={()=>enter(i)}><I style={{color:tint}}/><span><strong>{i+1}. {name}</strong><small>{type}</small></span>{district===i?<MapPin size={17}/>:<ArrowRight size={17}/>}</button>)}</div>:<div className="pause-list"><button onClick={()=>show(null)}><Play/>Resume exploring</button><button onClick={()=>show('help')}><SlidersHorizontal/>Controls</button><button onClick={toggleSound}><Headphones/>Sound {sound?'on':'off'}</button><button onClick={()=>show('map')}><Map/>District map</button></div>}</div></div>}</>
}


