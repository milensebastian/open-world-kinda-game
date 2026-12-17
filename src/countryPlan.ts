export type CountryPlace={name:string;x:number;z:number;theme:'forest'|'farm'|'lake'|'coast';color:string}
export const countryPlaces:CountryPlace[]=[
 {name:'Willowmere',x:88,z:58,theme:'lake',color:'#839b83'},
 {name:'Amber Fields',x:35,z:112,theme:'farm',color:'#b8a16c'},
 {name:'Fern Hollow',x:-72,z:83,theme:'forest',color:'#64816b'},
 {name:'Saltwind',x:-138,z:28,theme:'coast',color:'#9ba99a'},
 {name:'Pinewatch',x:-101,z:-70,theme:'forest',color:'#71847b'},
 {name:'Stone Orchard',x:-28,z:-120,theme:'farm',color:'#a4a17e'},
 {name:'Reedbank',x:101,z:-87,theme:'lake',color:'#8dada1'},
 {name:'East Haven',x:145,z:-12,theme:'coast',color:'#a4b6ae'},
 {name:'Westport',x:-126,z:91,theme:'coast',color:'#64849b'},
 {name:'North Strand',x:36,z:-128,theme:'coast',color:'#668c98'},
 {name:'Azalea Heights',x:136,z:-53,theme:'coast',color:'#97778b'},
 {name:'South Grove',x:-30,z:103,theme:'farm',color:'#a78d53'},
 {name:'Elm Park',x:-53,z:35,theme:'forest',color:'#65876a'},
 {name:'Cedar Ridge',x:-34,z:-58,theme:'forest',color:'#627f76'}
]
export function creekZ(x:number){return -13+1.5*Math.sin((x+40)*.19)}
const saltZ=creekZ(-141)
export const countryRoutes:[number,number][][]=[
 [[36,0],[48,5],[58,18],[73,32],[79,49],[88,58],[104,62],[120,53],[137,36],[145,17],[145,-12]],
 [[0,36],[8,51],[23,64],[31,83],[26,99],[35,112],[48,123],[69,124],[88,118],[100,99],[104,80],[104,62]],
 [[-36,0],[-48,14],[-53,35],[-67,48],[-77,65],[-72,83],[-53,96],[-30,103],[-8,99],[14,104],[35,112]],
 [[-67,48],[-87,40],[-110,45],[-128,39],[-138,28],[-144,7],[-141,saltZ+9],[-141,saltZ+5],[-141,saltZ-5],[-141,saltZ-9],[-137,-27],[-120,-36],[-108,-53],[-101,-70]],
 [[0,-36],[-12,-50],[-34,-58],[-59,-55],[-80,-63],[-101,-70],[-117,-86],[-110,-106],[-88,-120],[-60,-126],[-43,-116],[-28,-120]],
 [[-28,-120],[-11,-133],[12,-138],[36,-128],[57,-126],[77,-122],[94,-108],[101,-87],[119,-74],[136,-53],[145,-32],[145,-12]],
 [[24,-24],[43,-36],[61,-46],[72,-64],[86,-75],[101,-87]],
 [[-72,83],[-91,94],[-112,102],[-126,91],[-136,70],[-128,52],[-128,39]]
]
export const lakes=[{x:108,z:29,rx:16,rz:12},{x:73,z:-101,rx:13,rz:9}]
export const mosswood={name:'Mosswood',x:47,z:-56,radius:23}
export const groves=[[mosswood.x,mosswood.z,mosswood.radius],[-70,69,31],[-110,-66,29],[-118,104,24],[126,98,35],[38,-81,25],[-8,148,23],[145,-75,22]]
export function forestDensity(x:number,z:number){
 const patches=groves
 let density=0
 for(const [cx,cz,r] of patches)density=Math.max(density,Math.exp(-((x-cx)**2+(z-cz)**2)/(r*r)))
 return density*(.74+.26*Math.sin(x*.13)*Math.cos(z*.11))
}
