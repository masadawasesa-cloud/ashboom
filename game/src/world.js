import {seeded} from './rigs.js';
export const WORLD={w:176,h:128};
export const LANDMARKS=[
 {id:'lanternrest',name:'Lanternrest',x:25,y:66,kind:'village'},
 {id:'briar',name:'Cherry Briar',x:52,y:48,kind:'briar'},
 {id:'mere',name:"Fisher's Mere",x:84,y:88,kind:'mere'},
 {id:'tower',name:'Old Lamp Tower',x:108,y:42,kind:'tower'},
 {id:'hermit',name:"Hermit's Rest",x:118,y:62,kind:'hermit'},
 {id:'hollow',name:'South Hollow',x:58,y:96,kind:'ruins'},
 {id:'worldroot',name:'The Worldroot',x:156,y:66,kind:'root'}];
export const ROADS=[
 [[12,70],[25,66],[38,60],[52,48],[68,58],[84,84],[96,68],[108,46],[124,58],[140,64],[156,66]],
 [[25,70],[40,82],[58,96],[72,94],[84,88],[98,78],[118,62],[140,64],[156,66]]];
export const HOUSES=[
 // Lanternrest ring: forge, inn, market, cottages
 {x:16,y:58,w:5,d:4,h:34,kind:'forge',label:'TORV · FORGE'},{x:25,y:55,w:6,d:4,h:42,kind:'inn',label:'THE HEARTH & HOUND'},
 {x:34,y:59,w:5,d:4,h:30,kind:'market',label:"ODETTE'S STALL"},{x:15,y:72,w:5,d:4,h:30,kind:'cottage'},
 {x:34,y:73,w:5,d:4,h:32,kind:'cottage'},{x:22,y:78,w:5,d:4,h:28,kind:'cottage'},{x:30,y:78,w:4,d:4,h:27,kind:'cottage'},
 // Fisher's Camp stilt houses
 {x:78,y:82,w:5,d:4,h:30,kind:'stilt',label:"BRAN'S CAMP"},{x:89,y:82,w:5,d:4,h:28,kind:'stilt'},
 // Hermit + tower keeper hut
 {x:116,y:58,w:4,d:4,h:24,kind:'turf',label:"WREN'S HUT"},{x:104,y:50,w:4,d:4,h:25,kind:'cottage'},
 // ruined hamlets
 {x:48,y:91,w:5,d:4,h:22,kind:'ruin'},{x:63,y:101,w:5,d:4,h:18,kind:'ruin'},{x:72,y:62,w:4,d:4,h:20,kind:'ruin'},{x:132,y:76,w:5,d:4,h:19,kind:'ruin'}];
export const NPC_DEFS=[
 {id:'maren',name:'Maren',role:'Elder',x:25,y:65,cloak:'#6d5548',tunic:'#7a6552',hair:'#b8b0a0',bun:true,tool:'staff',line:'The root still breathes. Plant this, and remember what color felt like.',activity:'feed',home:[22,78],work:[25,65],evening:[27,68]},
 {id:'torv',name:'Torv',role:'Blacksmith',x:18,y:62,cloak:'#4c4238',tunic:'#5d4a38',hair:'#2e2118',beard:true,activity:'hammer',line:'Iron remembers every road. Yours is a long one.',home:[15,72],work:[18,62],evening:[24,63]},
 {id:'odette',name:'Odette',role:'Trader',x:33,y:63,cloak:'#74504a',tunic:'#8a6650',hair:'#3a2418',bun:true,activity:'arrange',line:'Oil, cherries, dry socks. The three sacraments.',home:[34,73],work:[33,63],evening:[29,67]},
 {id:'rowan',name:'Rowan',role:'Innkeeper',x:27,y:60,cloak:'#5a6250',tunic:'#6d6a52',hair:'#5a4030',activity:'carry',line:'A bed, a bowl, and no ash in either. Mostly.',home:[25,58],work:[27,60],evening:[25,62]},
 {id:'pip',name:'Pip',role:'Kid',x:23,y:70,cloak:'#8a5a48',tunic:'#a06850',hair:'#3a2818',child:true,line:'We lost our toy by the cherries. Boma could smell it!',home:[22,78],work:[20,68],evening:[24,70]},
 {id:'tilly',name:'Tilly',role:'Kid',x:28,y:71,cloak:'#5d7060',tunic:'#71806a',hair:'#6b4a2d',child:true,line:'Pip says the moths steal lamp-light. I say they borrow it.',home:[30,78],work:[31,69],evening:[27,71]},
 {id:'bran',name:'Bran',role:'Fisherman',x:84,y:87,cloak:'#4f605f',tunic:'#62706a',hair:'#33261c',beard:true,tool:'rod',activity:'cast',line:'The Old King still circles the mere. Bring him up, earn my reed bow.',home:[78,82],work:[84,87],evening:[86,85]},
 {id:'wren',name:'Wren',role:'Hermit',x:118,y:62,cloak:'#5d6658',tunic:'#6d6250',hair:'#8b8578',hood:true,tool:'staff',line:'Look at Boma. Same bones as what hunts you at night. Different heart.',home:[116,58],work:[118,62],evening:[119,64]},
 {id:'silas',name:'Silas',role:'Lamp Keeper',x:108,y:48,cloak:'#66584a',tunic:'#7a6a52',hair:'#b8b0a0',beard:true,activity:'arrange',line:'Three flasks of oil and the old lamp will show you the Root.',home:[104,50],work:[108,48],evening:[108,45]}];
export function distToSegment(px,py,a,b){const vx=b[0]-a[0],vy=b[1]-a[1],wx=px-a[0],wy=py-a[1];const t=Math.max(0,Math.min(1,(wx*vx+wy*vy)/(vx*vx+vy*vy||1)));return Math.hypot(px-(a[0]+vx*t),py-(a[1]+vy*t))}
export function roadDistance(x,y){let d=1e9;for(const road of ROADS)for(let i=0;i<road.length-1;i++)d=Math.min(d,distToSegment(x,y,road[i],road[i+1]));return d}
export function makeProps(){
 const r=seeded(20261225),props=[];
 const nearHouse=(x,y)=>HOUSES.some(h=>Math.abs(x-h.x)<h.w&&Math.abs(y-h.y)<h.d);
 for(let i=0;i<520;i++){const x=4+r()*(WORLD.w-8),y=4+r()*(WORLD.h-8);if(roadDistance(x,y)<1.7||nearHouse(x,y))continue;
   const lake=((x-86)/17)**2+((y-98)/12)**2<1; if(lake)continue;
   let kind='grass';const roll=r();
   if(roll>.93)kind='deadtree';else if(roll>.86)kind='rock';else if(roll>.80)kind='shrub';else if(roll>.76)kind='bones';
   if(x>40&&x<68&&y>34&&y<62&&r()>.72)kind='cherry';
   if(x>148&&r()>.82)kind='rootshrub';
   props.push({kind,x,y,seed:Math.floor(r()*99999),s:.75+r()*.7});}
 // authored living details around settlements and route
 const authored=[
  ['well',25,68],['fire',21,66],['rack',19,66],['barrel',30,62],['crates',32,65],['fence',13,66],['fence',37,67],['lantern',20,63],['lantern',30,66],['lantern',25,72],
  ['dock',84,92],['boat',88,95],['netrack',80,86],['fire',86,85],['lantern',82,84],['cherry',76,80],
  ['cairn',121,65],['herbrack',115,63],['fire',119,65],['lantern',112,55],['lantern',96,66],['lantern',68,58],['lantern',140,64],
  ['sign',38,60],['sign',70,72],['sign',124,58],['cherry',48,52],['cherry',56,44],['cherry',60,55],['cherry',44,43],['bones',55,98],['bones',66,92],['bones',136,72]];
 for(const[kind,x,y]of authored)props.push({kind,x,y,seed:Math.floor(r()*99999),s:1,authored:true});
 return props;
}
export const OBJECTIVES=[
 {text:'Leave Lanternrest with the last seed',x:38,y:60},
 {text:"Reach Fisher's Mere",x:84,y:88},
 {text:'Cross to the Old Lamp Tower',x:108,y:46},
 {text:'Find the Worldroot',x:150,y:66},
 {text:'Plant the last seed at the Worldroot',x:156,y:66}];
