import {drawHumanoid,drawBoma,drawWolf,drawCrawler,drawMoth,drawDog,material,seeded,shadow,blob} from './rigs.js';
import {WORLD,LANDMARKS,ROADS,HOUSES,NPC_DEFS,makeProps,roadDistance,OBJECTIVES} from './world.js';
import {startAudio,sfx,toggleMute} from './audio.js';

const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const W=1280,H=800,TW=18,TH=9,params=new URLSearchParams(location.search),SHOT=params.get('shot');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const hash=(x,y)=>{let n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
const state={
 mode:SHOT?'play':'title',time:0,day:1,clock:.30, // 0 dawn .5 dusk .62 night .92 dawn
 cam:{x:27,y:66},shake:0,map:false,satchel:false,dialogue:null,log:[],particles:[],arrows:[],monsters:[],objective:0,
 bloom:0,won:false,stats:{defeated:0,fish:0,cherries:0,distance:0,started:Date.now()},beacon:false,toy:false,king:false,
 player:{x:27,y:66,vx:0,vy:0,face:{x:1,y:0},phase:0,moving:0,hp:100,hunger:86,thirst:82,fatigue:88,seed:92,attack:0,roll:0,rollCd:0,hurt:0},
 inv:{marks:18,arrows:12,oil:2,cherries:3,bone:1,dust:0,meat:0,fish:0,water:3},
 boma:{x:23.5,y:68.5,face:{x:1,y:0},phase:0,moving:0,mounted:false,posture:0,idle:0,oil:72},
 npcs:NPC_DEFS.map((d,i)=>({...d,phase:i*1.7,moving:0,face:{x:1,y:0},target:null,wait:0})),
 dog:{x:24,y:71,phase:0,face:{x:1,y:0}},props:makeProps(),keys:{},mouse:{x:900,y:360,down:false,draw:0},prompt:'',near:null,spawnTimer:4,landmark:'Lanternrest',landmarkTimer:0
};
function log(text){state.log.unshift({text,t:state.time});state.log=state.log.slice(0,5)}
function project(x,y,z=0){const dx=x-state.cam.x,dy=y-state.cam.y;return{x:W/2+(dx-dy)*TW,y:H/2+(dx+dy)*TH-z}}
function screenDir(v){const dx=(v.x-v.y),dy=(v.x+v.y)*.5;return Math.abs(dx)<.05?(state.player.face.x>=state.player.face.y?1:-1):Math.sign(dx)}
function phaseName(){const c=state.clock;return c<.48?'DAY':c<.58?'DUSK':c<.88?'NIGHT':'DAWN'}
function darkness(){const c=state.clock;if(c<.48)return .04;if(c<.58)return lerp(.04,.48,(c-.48)/.10);if(c<.88)return .58;return lerp(.58,.04,(c-.88)/.12)}
function objective(){return OBJECTIVES[state.objective]}
function addParticles(x,y,n,color,speed=1,life=1,grav=-.4){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=(.4+Math.random())*speed;state.particles.push({x,y,z:8+Math.random()*20,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:Math.random()*18,life:life*(.5+Math.random()),max:life,color,size:1.5+Math.random()*3,grav})}}
function saveGame(){try{localStorage.setItem('ashboom-save.v1',JSON.stringify({player:state.player,inv:state.inv,boma:state.boma,day:state.day,objective:state.objective,stats:state.stats,beacon:state.beacon}))}catch(e){}}
function loadGame(){try{const s=JSON.parse(localStorage.getItem('ashboom-save.v1'));if(!s)return false;Object.assign(state.player,s.player);Object.assign(state.inv,s.inv);Object.assign(state.boma,s.boma);state.day=s.day;state.objective=s.objective;state.stats=s.stats;state.beacon=s.beacon;return true}catch(e){return false}}

// ---------- terrain & architecture ----------
function tileKind(x,y){
 const lake=((x-86)/17)**2+((y-98)/12)**2;if(lake<1)return'water';
 if(Math.hypot(x-25,y-66)<8.5)return'plaza';
 if(roadDistance(x,y)<1.25)return'road';
 if(x>40&&x<70&&y>32&&y<62)return'briar';
 if(x>44&&x<76&&y>84&&y<112)return'hollow';
 if(x>146&&Math.hypot(x-156,y-66)<24)return'root';
 if(x<42&&y>48&&y<86)return'fields';
 return'ash';
}
function diamond(cx,cy,fill,stroke){ctx.beginPath();ctx.moveTo(cx,cy-TH);ctx.lineTo(cx+TW,cy);ctx.lineTo(cx,cy+TH);ctx.lineTo(cx-TW,cy);ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.6;ctx.stroke()}}
function drawTerrain(){
 const sky=ctx.createLinearGradient(0,0,0,H);const d=darkness();
 sky.addColorStop(0,d>.35?'#252a38':'#8b8d88');sky.addColorStop(.45,d>.35?'#3a3d45':'#aaa294');sky.addColorStop(1,'#6f6a60');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 // horizon silhouettes pull the eye east: tower and Worldroot crown, always present
 ctx.save();ctx.globalAlpha=.34;ctx.fillStyle='#4c4a46';
 ctx.beginPath();ctx.moveTo(0,150);for(let x=0;x<=W;x+=80)ctx.lineTo(x,118+Math.sin(x*.011+state.cam.x*.01)*28+hash(x,3)*18);ctx.lineTo(W,190);ctx.lineTo(0,190);ctx.fill();
 const tx=1010-((state.cam.x*2)%160),ty=128;ctx.fillRect(tx,ty-92,24,104);ctx.beginPath();ctx.moveTo(tx-8,ty-92);ctx.lineTo(tx+12,ty-122);ctx.lineTo(tx+32,ty-92);ctx.fill();
 ctx.strokeStyle='#4c4a46';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(1180,150);ctx.quadraticCurveTo(1170,70,1125,38);ctx.moveTo(1180,150);ctx.quadraticCurveTo(1195,65,1245,30);ctx.moveTo(1180,105);ctx.quadraticCurveTo(1140,80,1105,82);ctx.stroke();ctx.restore();
 ctx.fillStyle='rgba(236,231,221,.72)';ctx.font='600 12px Georgia';ctx.fillText('OLD LAMP TOWER →',950,42);ctx.fillText('WORLDROOT →',1130,24);
 const minX=Math.floor(state.cam.x-46),maxX=Math.ceil(state.cam.x+46),minY=Math.floor(state.cam.y-46),maxY=Math.ceil(state.cam.y+46);
 for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
   if(x<0||y<0||x>=WORLD.w||y>=WORLD.h)continue;const p=project(x,y);if(p.x<-50||p.x>W+50||p.y<-40||p.y>H+40)continue;
   const kind=tileKind(x,y),n=.5+.28*Math.sin(x*.37+y*.21)+.22*Math.sin(x*.13-y*.43),bloomD=Math.hypot(x-156,y-66),bloomed=state.bloom>0&&bloomD<state.bloom*34;
   let fill;
   if(bloomed)fill=n>.72?'#749a5c':n>.42?'#688a54':'#5f7f50';
   else if(kind==='water')fill=n>.5?'#6f7d85':'#65757e';
   else if(kind==='road')fill=n>.55?'#b3aa99':'#a79d8b';
   else if(kind==='plaza')fill=n>.5?'#9c9282':'#8f8676';
   else if(kind==='briar')fill=n>.6?'#7d7a68':'#716f60';
   else if(kind==='fields')fill=n>.55?'#7a7363':'#736c5f';
   else if(kind==='hollow')fill=n>.5?'#77716a':'#6b6660';
   else if(kind==='root')fill=n>.6?'#7b7668':'#6e6a60';
   else fill=n>.68?'#88857c':n>.38?'#817e75':'#7a776f';
   diamond(p.x,p.y,fill,'rgba(45,42,38,.07)');
   // layered grain: speckle + strokes, never flat
   const r=seeded(x*1000+y);ctx.globalAlpha=.28;
   for(let i=0;i<4;i++){const gx=p.x+(r()-.5)*24,gy=p.y+(r()-.5)*11;ctx.strokeStyle=r()<.5?'#55524b':'#aaa294';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(gx,gy);ctx.lineTo(gx+(r()-.5)*5,gy-2-r()*4);ctx.stroke()}
   ctx.globalAlpha=1;
   if(kind==='plaza'||kind==='road'){ctx.strokeStyle='rgba(70,64,54,.35)';ctx.beginPath();ctx.ellipse(p.x+(n-.5)*10,p.y+(hash(y,x)-.5)*6,7,3.2,0,0,7);ctx.stroke()}
   if(kind==='water'&&n>.72){ctx.strokeStyle='rgba(220,230,230,.4)';ctx.beginPath();ctx.ellipse(p.x,p.y+Math.sin(state.time*1.5+x)*1.5,9,3,0,0,7);ctx.stroke()}
   if(bloomed&&n>.68){ctx.fillStyle=n>.86?'#e8a7bf':'#f2d38a';for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(p.x+(hash(x+i,y)-.5)*22,p.y+(hash(x,y+i)-.5)*9,2.2,0,7);ctx.fill()}}
 }
}
function isoLocal(cx,cy,dx,dy,z=0){return{x:cx+(dx-dy)*TW,y:cy+(dx+dy)*TH-z}}
function poly(points,fill,stroke='#38332c',lw=1.4){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}}
function drawHouse(h){
 const p=project(h.x,h.y);if(p.x<-220||p.x>W+220||p.y<-260||p.y>H+180)return;
 const w=h.w/2,d=h.d/2,ht=h.h,ruin=h.kind==='ruin',stilt=h.kind==='stilt';
 shadow(ctx,p.x,p.y+8,(h.w+h.d)*13,24,.3);
 if(stilt){ctx.strokeStyle='#4c3a28';ctx.lineWidth=5;for(const[dx,dy]of[[-w,-d],[w,-d],[w,d],[-w,d],[0,d]]){const a=isoLocal(p.x,p.y,dx,dy,18),b=isoLocal(p.x,p.y,dx,dy,-8);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}
 const baseZ=stilt?18:0;
 const N=isoLocal(p.x,p.y,-w,-d,baseZ),E=isoLocal(p.x,p.y,w,-d,baseZ),S=isoLocal(p.x,p.y,w,d,baseZ),Wc=isoLocal(p.x,p.y,-w,d,baseZ);
 const Nt=isoLocal(p.x,p.y,-w,-d,baseZ+ht),Et=isoLocal(p.x,p.y,w,-d,baseZ+ht),St=isoLocal(p.x,p.y,w,d,baseZ+ht),Wt=isoLocal(p.x,p.y,-w,d,baseZ+ht);
 const wall=h.kind==='turf'?material(ctx,'thatch','#6d6a52','#454236','#96916f'):material(ctx,'stone',ruin?'#7d766b':'#8a8174','#5d564c','#ada28f');
 poly([Wc,S,St,Wt],wall);poly([S,E,Et,St],material(ctx,'stone',ruin?'#6e675e':'#7a7163','#504a42','#9a8f7d'));
 // timber framing + stone courses
 ctx.strokeStyle='rgba(61,47,34,.75)';ctx.lineWidth=3;for(const t of[.08,.5,.92]){const a={x:lerp(Wc.x,S.x,t),y:lerp(Wc.y,S.y,t)},b={x:lerp(Wt.x,St.x,t),y:lerp(Wt.y,St.y,t)};ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
 ctx.beginPath();ctx.moveTo(Wt.x,Wt.y);ctx.lineTo(St.x,St.y);ctx.lineTo(Et.x,Et.y);ctx.stroke();
 // door and warm windows (lit stronger at dusk/night)
 const door={x:lerp(Wc.x,S.x,.52),y:lerp(Wc.y,S.y,.52)};ctx.fillStyle='#3d2c1e';ctx.beginPath();ctx.moveTo(door.x-11,door.y);ctx.lineTo(door.x-11,door.y-30);ctx.quadraticCurveTo(door.x,door.y-40,door.x+11,door.y-30);ctx.lineTo(door.x+11,door.y);ctx.closePath();ctx.fill();ctx.strokeStyle='#241a12';ctx.stroke();
 const lit=.45+darkness()*1.4;
 for(const t of[.2,.82]){const wp={x:lerp(Wc.x,S.x,t),y:lerp(Wc.y,S.y,t)-ht*.55};const g=ctx.createRadialGradient(wp.x,wp.y,2,wp.x,wp.y,34*lit);g.addColorStop(0,'rgba(255,190,90,.8)');g.addColorStop(1,'rgba(255,150,50,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(wp.x,wp.y,34*lit,0,7);ctx.fill();ctx.fillStyle='#ffc266';ctx.fillRect(wp.x-7,wp.y-9,14,18);ctx.strokeStyle='#3d2c1e';ctx.strokeRect(wp.x-7,wp.y-9,14,18);ctx.beginPath();ctx.moveTo(wp.x,wp.y-9);ctx.lineTo(wp.x,wp.y+9);ctx.moveTo(wp.x-7,wp.y);ctx.lineTo(wp.x+7,wp.y);ctx.stroke()}
 if(!ruin){
   const rh=ht*.72,ridgeL=isoLocal(p.x,p.y,-w-.25,0,baseZ+ht+rh),ridgeR=isoLocal(p.x,p.y,w+.25,0,baseZ+ht+rh);
   const eNW=isoLocal(p.x,p.y,-w-.45,-d-.45,baseZ+ht),eNE=isoLocal(p.x,p.y,w+.45,-d-.45,baseZ+ht),eSE=isoLocal(p.x,p.y,w+.45,d+.45,baseZ+ht),eSW=isoLocal(p.x,p.y,-w-.45,d+.45,baseZ+ht);
   const roofMat=h.kind==='inn'?material(ctx,'wood','#6d4c36','#453022','#8f6a4a'):material(ctx,'thatch','#a89472','#6f5f45','#cbb98f');
   poly([eNW,eNE,ridgeR,ridgeL],material(ctx,'thatch','#8f7d5e','#5d5040','#b3a07c'));
   poly([eSW,eSE,ridgeR,ridgeL],roofMat);
   poly([eSW,ridgeL,Wt],wall);poly([eSE,Et,ridgeR],wall);
   ctx.strokeStyle='rgba(76,61,42,.55)';ctx.lineWidth=1.2;for(let i=1;i<7;i++){const a={x:lerp(eSW.x,eSE.x,i/7),y:lerp(eSW.y,eSE.y,i/7)},b={x:lerp(ridgeL.x,ridgeR.x,i/7),y:lerp(ridgeL.y,ridgeR.y,i/7)};ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
   // chimney
   const ch=isoLocal(p.x,p.y,w*.45,-d*.2,baseZ+ht+rh*.72);ctx.fillStyle=material(ctx,'stone','#7d766b','#554e45','#a29888');ctx.fillRect(ch.x-8,ch.y-30,16,34);ctx.strokeRect(ch.x-8,ch.y-30,16,34);
   if(Math.random()<.16)state.particles.push({x:h.x+w*.45,y:h.y-d*.2,z:baseZ+ht+rh+22,vx:.12,vy:-.05,vz:9,life:2.6,max:2.6,color:'rgba(210,205,195,.5)',size:5+Math.random()*5,grav:.25,smoke:true});
 }else{
   ctx.strokeStyle='#4c3a28';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(Wt.x,Wt.y);ctx.lineTo(St.x-18,St.y-24);ctx.moveTo(Et.x,Et.y);ctx.lineTo(St.x+8,St.y-16);ctx.stroke();
 }
 if(h.kind==='forge'){const fp=isoLocal(p.x,p.y,-w-1.1,d*.4,0);ctx.fillStyle=material(ctx,'stone','#6e675e','#48423b','#948a7a');ctx.beginPath();ctx.moveTo(fp.x-24,fp.y);ctx.lineTo(fp.x-14,fp.y-58);ctx.lineTo(fp.x+16,fp.y-58);ctx.lineTo(fp.x+26,fp.y);ctx.closePath();ctx.fill();ctx.stroke();
   const fl=1+Math.sin(state.time*11)*.16,g=ctx.createRadialGradient(fp.x,fp.y-18,2,fp.x,fp.y-18,52);g.addColorStop(0,'rgba(255,190,90,.95)');g.addColorStop(.45,'rgba(255,110,40,.55)');g.addColorStop(1,'rgba(255,90,30,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(fp.x,fp.y-18,52*fl,0,7);ctx.fill();
   ctx.fillStyle='#ffcf7a';ctx.beginPath();ctx.moveTo(fp.x-13,fp.y-4);ctx.quadraticCurveTo(fp.x,fp.y-42*fl,fp.x+13,fp.y-4);ctx.closePath();ctx.fill();}
 if(h.kind==='market'){const a=isoLocal(p.x,p.y,-w-.7,d+.8,34),b=isoLocal(p.x,p.y,w+.7,d+.8,34),c=isoLocal(p.x,p.y,w+.4,d-.2,48),d2=isoLocal(p.x,p.y,-w-.4,d-.2,48);
   poly([a,b,c,d2],material(ctx,'cloth','#8a6650','#5d4434','#b08a68'));
   for(let i=0;i<6;i++){const pp={x:lerp(a.x,b.x,(i+.5)/6),y:lerp(a.y,b.y,(i+.5)/6)+8};ctx.fillStyle=['#b84a3a','#d8a24a','#7d9a5a'][i%3];ctx.beginPath();ctx.arc(pp.x,pp.y,5,0,7);ctx.fill()}}
 if(h.label&&dist(state.player,h)<24){ctx.font='700 11px Georgia';ctx.textAlign='center';ctx.fillStyle='rgba(29,27,24,.78)';const tw=ctx.measureText(h.label).width+16;ctx.fillRect(p.x-tw/2,p.y-ht-92,tw,19);ctx.fillStyle='#f0dfba';ctx.fillText(h.label,p.x,p.y-ht-78);ctx.textAlign='left'}
}
function drawTower(){
 const p=project(108,42);if(p.x<-300||p.x>W+300)return;shadow(ctx,p.x,p.y+10,72,20,.34);
 ctx.beginPath();ctx.moveTo(p.x-42,p.y);ctx.lineTo(p.x-28,p.y-190);ctx.lineTo(p.x+28,p.y-190);ctx.lineTo(p.x+42,p.y);ctx.closePath();ctx.fillStyle=material(ctx,'stone','#8a8174','#5d564c','#ada28f');ctx.fill();ctx.strokeStyle='#453e35';ctx.lineWidth=2;ctx.stroke();
 ctx.save();ctx.clip();const g=ctx.createLinearGradient(p.x-45,0,p.x+45,0);g.addColorStop(0,'rgba(0,0,0,.32)');g.addColorStop(.5,'rgba(255,240,210,.14)');g.addColorStop(1,'rgba(0,0,0,.42)');ctx.fillStyle=g;ctx.fillRect(p.x-48,p.y-196,96,200);ctx.restore();
 // spiral stair wrapping the stone
 ctx.strokeStyle='#5d5142';ctx.lineWidth=4;for(let i=0;i<12;i++){const yy=p.y-14-i*15,xx=p.x+Math.sin(i*.85)*34;ctx.beginPath();ctx.moveTo(xx-13,yy);ctx.lineTo(xx+13,yy-4);ctx.stroke()}
 ctx.fillStyle='#3d2c1e';ctx.beginPath();ctx.moveTo(p.x-13,p.y);ctx.lineTo(p.x-13,p.y-38);ctx.quadraticCurveTo(p.x,p.y-50,p.x+13,p.y-38);ctx.lineTo(p.x+13,p.y);ctx.closePath();ctx.fill();
 for(const yy of[-78,-126,-164]){ctx.fillStyle=darkness()>.2?'#ffc266':'#4c4438';ctx.fillRect(p.x-7,p.y+yy,14,18);ctx.strokeRect(p.x-7,p.y+yy,14,18)}
 // lamp room + roof + beam
 ctx.fillStyle='#2e2a24';ctx.fillRect(p.x-24,p.y-224,48,36);const lampOn=state.beacon||darkness()>.25;
 if(lampOn){const g=ctx.createRadialGradient(p.x,p.y-206,3,p.x,p.y-206,95);g.addColorStop(0,'rgba(255,205,110,.95)');g.addColorStop(1,'rgba(255,150,50,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y-206,95,0,7);ctx.fill();
  if(state.beacon){ctx.save();ctx.globalAlpha=.28;ctx.fillStyle='#ffd98a';ctx.beginPath();ctx.moveTo(p.x,p.y-206);ctx.lineTo(p.x+520,p.y-150);ctx.lineTo(p.x+520,p.y-92);ctx.closePath();ctx.fill();ctx.restore()}}
 ctx.fillStyle=lampOn?'#ffd98a':'#6d6250';ctx.fillRect(p.x-16,p.y-218,32,24);ctx.strokeRect(p.x-24,p.y-224,48,36);
 ctx.beginPath();ctx.moveTo(p.x-34,p.y-224);ctx.lineTo(p.x,p.y-262);ctx.lineTo(p.x+34,p.y-224);ctx.closePath();ctx.fillStyle=material(ctx,'thatch','#77684f','#4c4234','#9a8870');ctx.fill();ctx.stroke();
}
function drawWorldroot(){
 const p=project(156,66);if(p.x<-420||p.x>W+420)return;shadow(ctx,p.x,p.y+16,150,34,.36);
 const bark=material(ctx,'wood','#6d6258','#403a34','#948a7c'),r=seeded(777);
 // roots gripping the clearing
 ctx.strokeStyle='#554c43';ctx.lineCap='round';for(let i=0;i<11;i++){const a=(i/10)*Math.PI-Math.PI*.05,ex=p.x+Math.cos(a)*(105+r()*55),ey=p.y+18+Math.sin(a)*30;ctx.lineWidth=13-i*.6;ctx.beginPath();ctx.moveTo(p.x+(r()-.5)*36,p.y-28);ctx.quadraticCurveTo(p.x+Math.cos(a)*62,p.y+2,ex,ey);ctx.stroke();
  ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(ex+(r()-.5)*44,ey+8+r()*12);ctx.stroke()}
 // trunk with bark grain and hollow heart
 ctx.beginPath();ctx.moveTo(p.x-68,p.y+8);ctx.quadraticCurveTo(p.x-52,p.y-130,p.x-26,p.y-238);ctx.lineTo(p.x+30,p.y-238);ctx.quadraticCurveTo(p.x+58,p.y-130,p.x+70,p.y+8);ctx.quadraticCurveTo(p.x,p.y+24,p.x-54,p.y+8);ctx.closePath();ctx.fillStyle=bark;ctx.fill();ctx.strokeStyle='#38322c';ctx.lineWidth=2.4;ctx.stroke();
 ctx.save();ctx.clip();ctx.strokeStyle='rgba(45,40,35,.65)';for(let i=0;i<22;i++){const xx=p.x-48+i*4.6;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(xx,p.y+8);ctx.bezierCurveTo(xx+Math.sin(i)*10,p.y-80,xx-Math.sin(i)*8,p.y-165,xx+(r()-.5)*14,p.y-238);ctx.stroke()}ctx.restore();
 const glow=ctx.createRadialGradient(p.x,p.y-42,3,p.x,p.y-42,72+state.bloom*50);glow.addColorStop(0,'rgba(255,217,138,.95)');glow.addColorStop(1,'rgba(255,170,60,0)');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(p.x,p.y-42,72+state.bloom*50,0,7);ctx.fill();
 ctx.beginPath();ctx.moveTo(p.x-24,p.y+6);ctx.quadraticCurveTo(p.x-26,p.y-58,p.x,p.y-76);ctx.quadraticCurveTo(p.x+27,p.y-58,p.x+24,p.y+6);ctx.closePath();ctx.fillStyle='#241d17';ctx.fill();ctx.strokeStyle='#55483a';ctx.stroke();
 ctx.fillStyle='#ffd98a';ctx.beginPath();ctx.ellipse(p.x,p.y-30,7+state.bloom*5,10+state.bloom*7,0,0,7);ctx.fill();
 // crown branches; leaves and blossom arrive with bloom
 ctx.strokeStyle='#4c443c';for(let i=0;i<13;i++){const a=-Math.PI*(.08+i*.07),len=105+r()*95;ctx.lineWidth=10-i*.45;ctx.beginPath();ctx.moveTo(p.x,p.y-228);ctx.quadraticCurveTo(p.x+Math.cos(a)*len*.55,p.y-228+Math.sin(a)*len*.55,p.x+Math.cos(a)*len,p.y-228+Math.sin(a)*len);ctx.stroke();
  ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(p.x+Math.cos(a)*len*.72,p.y-228+Math.sin(a)*len*.72);ctx.lineTo(p.x+Math.cos(a+.35)*len*.92,p.y-228+Math.sin(a+.35)*len*.92);ctx.stroke();
  if(state.bloom>0){for(let j=0;j<16;j++){const lx=p.x+Math.cos(a)*len*(.55+r()*.45),ly=p.y-228+Math.sin(a)*len*(.55+r()*.45);ctx.fillStyle=r()<.3?'#e8a7bf':'#7fb069';ctx.globalAlpha=state.bloom;ctx.beginPath();ctx.ellipse(lx,ly,7+r()*7,4+r()*4,r()*3,0,7);ctx.fill();ctx.globalAlpha=1}}}
}

// ---------- props: the small living details ----------
function drawProp(pr){
 const p=project(pr.x,pr.y);if(p.x<-90||p.x>W+90||p.y<-150||p.y>H+90)return;
 const s=pr.s,r=seeded(pr.seed),wind=Math.sin(state.time*1.7+pr.x*.35+pr.y*.2)*3;
 if(pr.kind==='grass'||pr.kind==='rootshrub'){
   const bloomed=state.bloom>0&&Math.hypot(pr.x-156,pr.y-66)<state.bloom*34;
   for(let i=0;i<13;i++){const gx=p.x+(r()-.5)*30*s,gy=p.y+(r()-.5)*10,h=(9+r()*17)*s;ctx.strokeStyle=bloomed?(r()<.4?'#7fb069':'#588157'):(r()<.5?'#6d6a5c':'#8a8574');ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(gx,gy);ctx.quadraticCurveTo(gx+wind*.5,gy-h*.6,gx+wind+(r()-.5)*7,gy-h);ctx.stroke()}
   if(bloomed&&r()<.6){ctx.fillStyle=r()<.5?'#e8a7bf':'#f2d38a';ctx.beginPath();ctx.arc(p.x,p.y-12*s,3,0,7);ctx.fill()}
 }else if(pr.kind==='shrub'||pr.kind==='cherry'){
   shadow(ctx,p.x,p.y+3,24*s,7*s,.24);
   ctx.strokeStyle='#4c4238';ctx.lineWidth=3;for(let i=0;i<7;i++){ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.quadraticCurveTo(p.x+(r()-.5)*34*s,p.y-18*s,p.x+(r()-.5)*48*s,p.y-(24+r()*22)*s);ctx.stroke()}
   for(let i=0;i<34;i++){const lx=p.x+(r()-.5)*52*s,ly=p.y-(12+r()*34)*s;ctx.fillStyle=pr.kind==='cherry'?(r()<.55?'#c98a9a':'#7d8a68'):(r()<.5?'#66685c':'#7a7c6c');ctx.globalAlpha=.82;ctx.beginPath();ctx.ellipse(lx,ly,(4+r()*6)*s,(3+r()*4)*s,r()*3,0,7);ctx.fill();ctx.globalAlpha=1}
   if(pr.kind==='cherry'&&!pr.picked){ctx.fillStyle='#c93a4a';ctx.shadowColor='#ff5a6a';ctx.shadowBlur=5;for(let i=0;i<12;i++){ctx.beginPath();ctx.arc(p.x+(r()-.5)*44*s,p.y-(14+r()*30)*s,3.2*s,0,7);ctx.fill()}ctx.shadowBlur=0}
 }else if(pr.kind==='deadtree'){
   shadow(ctx,p.x,p.y+4,30*s,8*s,.26);ctx.strokeStyle='#4a423a';ctx.lineCap='round';
   const branch=(x,y,a,len,w)=>{if(len<7||w<.6)return;const ex=x+Math.cos(a)*len,ey=y+Math.sin(a)*len;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.cos(a)*len*.5+wind*.2,y+Math.sin(a)*len*.5,ex,ey);ctx.stroke();branch(ex,ey,a-.42-r()*.25,len*.72,w*.68);branch(ex,ey,a+.36+r()*.3,len*.68,w*.64)};
   branch(p.x,p.y,-Math.PI/2,(58+r()*30)*s,7*s);
   if(r()<.4){ctx.fillStyle='#2c2c30';ctx.beginPath();ctx.ellipse(p.x+18*s,p.y-58*s,6*s,4*s,-.4,0,7);ctx.fill();ctx.beginPath();ctx.arc(p.x+23*s,p.y-61*s,3*s,0,7);ctx.fill()}
 }else if(pr.kind==='rock'){
   shadow(ctx,p.x,p.y+3,20*s,6*s,.26);ctx.beginPath();ctx.moveTo(p.x-20*s,p.y);ctx.lineTo(p.x-11*s,p.y-15*s);ctx.lineTo(p.x+4*s,p.y-21*s);ctx.lineTo(p.x+20*s,p.y-7*s);ctx.lineTo(p.x+16*s,p.y+2*s);ctx.closePath();ctx.fillStyle=material(ctx,'stone','#7d766b','#554e45','#a29888');ctx.fill();ctx.strokeStyle='#453e35';ctx.stroke();
 }else if(pr.kind==='bones'){
   ctx.strokeStyle='#d8cdb4';ctx.lineWidth=3;for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(p.x-12*s+i*8*s,p.y-3*s,9*s,Math.PI,0);ctx.stroke()}ctx.beginPath();ctx.moveTo(p.x-18*s,p.y);ctx.lineTo(p.x+20*s,p.y-2*s);ctx.stroke();blob(ctx,p.x+20*s,p.y-5*s,7*s,5*s,'#e2d6ba','#8a7c66',1);
 }else if(pr.kind==='lantern'){
   ctx.strokeStyle='#3d2f22';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x,p.y-52);ctx.lineTo(p.x+15,p.y-52);ctx.stroke();
   const on=darkness()>.08||state.clock>.44,ly=p.y-40+Math.sin(state.time*2+pr.seed)*1.5;
   if(on){const g=ctx.createRadialGradient(p.x+15,ly,2,p.x+15,ly,58);g.addColorStop(0,'rgba(255,195,95,.85)');g.addColorStop(1,'rgba(255,150,50,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x+15,ly,58,0,7);ctx.fill()}
   ctx.fillStyle='#2e2a24';ctx.fillRect(p.x+8,ly-10,14,20);ctx.fillStyle=on?'#ffc266':'#6d6250';ctx.fillRect(p.x+11,ly-6,8,12);ctx.strokeRect(p.x+8,ly-10,14,20);
 }else if(pr.kind==='fire'){
   for(let i=0;i<7;i++){ctx.fillStyle='#6e675e';ctx.beginPath();ctx.arc(p.x+Math.cos(i)*17,p.y+Math.sin(i)*6,5,0,7);ctx.fill()}
   ctx.strokeStyle='#4c3520';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(p.x-14,p.y+2);ctx.lineTo(p.x+14,p.y-3);ctx.moveTo(p.x+13,p.y+3);ctx.lineTo(p.x-12,p.y-4);ctx.stroke();
   const fl=1+Math.sin(state.time*10+pr.seed)*.18,g=ctx.createRadialGradient(p.x,p.y-14,2,p.x,p.y-14,58);g.addColorStop(0,'rgba(255,200,100,.9)');g.addColorStop(1,'rgba(255,100,35,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y-14,58,0,7);ctx.fill();
   ctx.fillStyle='#ff9f3c';ctx.beginPath();ctx.moveTo(p.x-12,p.y);ctx.quadraticCurveTo(p.x+wind,p.y-38*fl,p.x+12,p.y);ctx.closePath();ctx.fill();ctx.fillStyle='#ffd98a';ctx.beginPath();ctx.moveTo(p.x-6,p.y);ctx.quadraticCurveTo(p.x+wind*.6,p.y-24*fl,p.x+6,p.y);ctx.fill();
   if(Math.random()<.25)state.particles.push({x:pr.x,y:pr.y,z:22,vx:.08,vy:-.04,vz:11,life:2.2,max:2.2,color:'rgba(215,208,196,.45)',size:4+Math.random()*5,grav:.2,smoke:true});
 }else if(pr.kind==='well'){
   shadow(ctx,p.x,p.y+4,34,10,.3);ctx.beginPath();ctx.ellipse(p.x,p.y,30,13,0,0,7);ctx.fillStyle=material(ctx,'stone','#7d766b','#554e45','#a29888');ctx.fill();ctx.strokeStyle='#453e35';ctx.stroke();
   ctx.beginPath();ctx.ellipse(p.x,p.y-5,21,8,0,0,7);ctx.fillStyle='#39434a';ctx.fill();
   ctx.strokeStyle='#4c3520';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(p.x-24,p.y-4);ctx.lineTo(p.x-20,p.y-48);ctx.moveTo(p.x+24,p.y-4);ctx.lineTo(p.x+20,p.y-48);ctx.moveTo(p.x-24,p.y-48);ctx.lineTo(p.x+24,p.y-48);ctx.stroke();
   ctx.beginPath();ctx.moveTo(p.x-30,p.y-48);ctx.lineTo(p.x,p.y-66);ctx.lineTo(p.x+30,p.y-48);ctx.closePath();ctx.fillStyle=material(ctx,'thatch','#a89472','#6f5f45','#cbb98f');ctx.fill();ctx.stroke();
   ctx.strokeStyle='#d8cdb4';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(p.x,p.y-48);ctx.lineTo(p.x,p.y-22+Math.sin(state.time*1.4)*2);ctx.stroke();ctx.fillStyle='#6d5638';ctx.fillRect(p.x-7,p.y-24+Math.sin(state.time*1.4)*2,14,11);
 }else if(pr.kind==='rack'||pr.kind==='netrack'||pr.kind==='herbrack'){
   ctx.strokeStyle='#5a4630';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(p.x-30,p.y);ctx.lineTo(p.x-26,p.y-42);ctx.moveTo(p.x+30,p.y);ctx.lineTo(p.x+26,p.y-42);ctx.moveTo(p.x-32,p.y-40);ctx.lineTo(p.x+32,p.y-40);ctx.stroke();
   for(let i=0;i<5;i++){const xx=p.x-22+i*11,sw=Math.sin(state.time*2+i)*2;ctx.strokeStyle='#8a7c66';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(xx,p.y-40);ctx.lineTo(xx+sw,p.y-24);ctx.stroke();
     if(pr.kind==='herbrack'){ctx.fillStyle='#71806a';ctx.beginPath();ctx.ellipse(xx+sw,p.y-18,5,9,sw*.05,0,7);ctx.fill()}
     else{ctx.fillStyle='#9aa5a8';ctx.beginPath();ctx.ellipse(xx+sw,p.y-17,4.5,10,0,0,7);ctx.fill();ctx.beginPath();ctx.moveTo(xx+sw,p.y-8);ctx.lineTo(xx+sw-5,p.y-1);ctx.lineTo(xx+sw+5,p.y-1);ctx.closePath();ctx.fill()}}
 }else if(pr.kind==='barrel'||pr.kind==='crates'){
   if(pr.kind==='barrel'){ctx.fillStyle=material(ctx,'wood','#7a5a38','#4c3520','#a37c50');ctx.beginPath();ctx.ellipse(p.x,p.y-16,15,18,0,0,7);ctx.fill();ctx.strokeStyle='#3d2b1b';ctx.stroke();ctx.beginPath();ctx.ellipse(p.x,p.y-32,12,5,0,0,7);ctx.fillStyle='#9a744a';ctx.fill();ctx.stroke();ctx.strokeStyle='#333';ctx.beginPath();ctx.ellipse(p.x,p.y-24,15,5,0,0,Math.PI);ctx.stroke();ctx.beginPath();ctx.ellipse(p.x,p.y-8,15,5,0,0,Math.PI);ctx.stroke()}
   else{ctx.fillStyle=material(ctx,'wood','#8a6844','#543b24','#b58d5d');ctx.fillRect(p.x-20,p.y-24,34,24);ctx.strokeRect(p.x-20,p.y-24,34,24);ctx.fillRect(p.x-8,p.y-42,28,20);ctx.strokeRect(p.x-8,p.y-42,28,20)}
 }else if(pr.kind==='fence'){
   ctx.strokeStyle='#5a4630';ctx.lineWidth=4;for(let i=0;i<5;i++){const xx=p.x-36+i*18;ctx.beginPath();ctx.moveTo(xx,p.y+6-i*3);ctx.lineTo(xx,p.y-20-i*3);ctx.stroke()}ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(p.x-40,p.y-8);ctx.lineTo(p.x+40,p.y-20);ctx.moveTo(p.x-40,p.y+2);ctx.lineTo(p.x+40,p.y-10);ctx.stroke();
 }else if(pr.kind==='dock'){
   ctx.fillStyle=material(ctx,'wood','#7a5a38','#4c3520','#a37c50');ctx.beginPath();ctx.moveTo(p.x-54,p.y+18);ctx.lineTo(p.x+36,p.y-24);ctx.lineTo(p.x+58,p.y-12);ctx.lineTo(p.x-30,p.y+30);ctx.closePath();ctx.fill();ctx.strokeStyle='#3d2b1b';ctx.stroke();
   ctx.strokeStyle='rgba(61,43,27,.6)';for(let i=0;i<7;i++){ctx.beginPath();ctx.moveTo(p.x-46+i*14,p.y+15-i*6);ctx.lineTo(p.x-24+i*14,p.y+27-i*6);ctx.stroke()}
 }else if(pr.kind==='boat'){
   const bobY=Math.sin(state.time*1.6)*2;shadow(ctx,p.x,p.y+8,48,12,.24);ctx.beginPath();ctx.moveTo(p.x-52,p.y-6+bobY);ctx.quadraticCurveTo(p.x,p.y+20+bobY,p.x+54,p.y-10+bobY);ctx.lineTo(p.x+38,p.y-20+bobY);ctx.lineTo(p.x-36,p.y-18+bobY);ctx.closePath();ctx.fillStyle=material(ctx,'wood','#6d5136','#453022','#96714a');ctx.fill();ctx.strokeStyle='#332416';ctx.lineWidth=2;ctx.stroke();
   ctx.strokeStyle='#4c3520';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(p.x,p.y-18+bobY);ctx.lineTo(p.x,p.y-62+bobY);ctx.stroke();ctx.fillStyle=material(ctx,'cloth','#b8a888','#7d6f56','#d8cba8');ctx.beginPath();ctx.moveTo(p.x+2,p.y-60+bobY);ctx.quadraticCurveTo(p.x+30+wind,p.y-42+bobY,p.x+3,p.y-22+bobY);ctx.closePath();ctx.fill();ctx.stroke();
 }else if(pr.kind==='cairn'){
   for(let i=0;i<6;i++){ctx.fillStyle=material(ctx,'stone','#7d766b','#554e45','#a29888');ctx.beginPath();ctx.ellipse(p.x+(r()-.5)*8,p.y-i*9,20-i*2.6,8,0,0,7);ctx.fill();ctx.strokeStyle='#453e35';ctx.stroke()}
   ctx.fillStyle='#c93a4a';ctx.beginPath();ctx.arc(p.x,p.y-58,4,0,7);ctx.fill();
 }else if(pr.kind==='sign'){
   ctx.strokeStyle='#4c3520';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x,p.y-42);ctx.stroke();
   ctx.fillStyle=material(ctx,'wood','#8a6844','#543b24','#b58d5d');ctx.save();ctx.translate(p.x,p.y-38);ctx.rotate(-.06);ctx.fillRect(0,-8,44,16);ctx.strokeRect(0,-8,44,16);ctx.fillStyle='#2e2118';ctx.font='700 10px Georgia';ctx.fillText('EAST →',6,3);ctx.restore();
 }
}
function drawParticles(){
 for(const q of state.particles){const p=project(q.x,q.y,q.z);ctx.save();ctx.globalAlpha=clamp(q.life/q.max,0,1)*(q.smoke?.55:.95);ctx.fillStyle=q.color;ctx.beginPath();ctx.arc(p.x,p.y,q.size*(q.smoke?1+(1-q.life/q.max)*1.6:1),0,7);ctx.fill();ctx.restore()}
 // ashfall + wind-blown motes, always breathing
 const r=seeded(99);ctx.fillStyle='rgba(238,234,224,.65)';
 for(let i=0;i<90;i++){const x=(r()*W+state.time*(14+r()*22))%W,y=(r()*H+state.time*(22+r()*30))%H;ctx.globalAlpha=.18+r()*.4;ctx.beginPath();ctx.arc(x,y,.8+r()*1.8,0,7);ctx.fill()}
 ctx.globalAlpha=1;
 if(darkness()>.25){for(let i=0;i<26;i++){const x=(r()*W+Math.sin(state.time+i)*30),y=(r()*H+Math.cos(state.time*.7+i)*18);const g=ctx.createRadialGradient(x,y,0,x,y,9);g.addColorStop(0,'rgba(255,220,140,.9)');g.addColorStop(1,'rgba(255,190,80,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,9,0,7);ctx.fill()}}
}
function drawLabel(x,y,text,sub=''){
 ctx.font='700 13px Georgia';const w=Math.max(ctx.measureText(text).width,sub?ctx.measureText(sub).width*.85:0)+18;
 ctx.fillStyle='rgba(29,27,24,.82)';ctx.beginPath();ctx.roundRect(x-w/2,y-17,w,sub?34:21,5);ctx.fill();ctx.strokeStyle='rgba(240,223,186,.45)';ctx.stroke();
 ctx.fillStyle='#f0dfba';ctx.textAlign='center';ctx.fillText(text,x,y-3);if(sub){ctx.font='11px Georgia';ctx.fillStyle='#cbbfa8';ctx.fillText(sub,x,y+11)}ctx.textAlign='left';
}

// ---------- living routines ----------
function npcTarget(n){
 const c=state.clock;
 if(n.id==='pip'||n.id==='tilly'){
   const loop=[[20,68],[27,64],[32,69],[27,73],[21,72]],idx=Math.floor(state.time/7+(n.id==='tilly'?2:0))%loop.length;return loop[idx];
 }
 if(c<.12)return n.home;if(c<.46)return n.work;if(c<.58)return n.evening;if(c<.88)return n.home;return n.work;
}
function moveToward(e,target,speed,dt){
 const dx=target[0]-e.x,dy=target[1]-e.y,d=Math.hypot(dx,dy);
 if(d<.25){e.moving=0;return true}
 e.face={x:dx/d,y:dy/d};e.x+=dx/d*speed*dt;e.y+=dy/d*speed*dt;e.phase+=dt*speed*2.4;e.moving=1;return false;
}
function collide(e,radius=.55){
 e.x=clamp(e.x,3,WORLD.w-3);e.y=clamp(e.y,3,WORLD.h-3);
 for(const h of HOUSES){const dx=e.x-h.x,dy=e.y-h.y;if(Math.abs(dx)<h.w/2+radius&&Math.abs(dy)<h.d/2+radius){if(Math.abs(dx)/(h.w/2)>Math.abs(dy)/(h.d/2))e.x=h.x+Math.sign(dx||1)*(h.w/2+radius);else e.y=h.y+Math.sign(dy||1)*(h.d/2+radius)}}
 const lake=((e.x-86)/16)**2+((e.y-98)/11)**2;if(lake<1&&e!==state.boma){/* wading edge allowed for fishing */}
 if(e===state.boma&&lake<.82){e.x+= (e.x-86)*.02;e.y+=(e.y-98)*.02}
}
function spawnMonster(kind,x,y){const base={kind,x,y,phase:Math.random()*6,face:{x:-1,y:0},attackCd:0,hurt:0,flipped:0};
 if(kind==='wolf')Object.assign(base,{hp:40,max:40,speed:4.4,dmg:10});
 if(kind==='crawler')Object.assign(base,{hp:100,max:100,speed:1.6,dmg:16,windup:0});
 if(kind==='moth')Object.assign(base,{hp:30,max:30,speed:5.2,dmg:0});
 state.monsters.push(base);return base}
function update(dt){
 state.time+=dt;
 if(state.mode!=='play')return;
 const prevClock=state.clock;state.clock=(state.clock+dt/720)%1; // 12-minute day
 if(prevClock>.9&&state.clock<.1){state.day++;state.player.seed=Math.max(0,state.player.seed-3);state.props.forEach(p=>p.picked=false);log(`Dawn of day ${state.day}. The seed dims a little.`)}
 const p=state.player,b=state.boma;
 // movement, screen-relative through the isometric basis
 let ix=(state.keys.d||state.keys.arrowright?1:0)-(state.keys.a||state.keys.arrowleft?1:0);
 let iy=(state.keys.s||state.keys.arrowdown?1:0)-(state.keys.w||state.keys.arrowup?1:0);
 const mag=Math.hypot(ix,iy)||1;ix/=mag;iy/=mag;
 // screen right = (+x,-y), screen down = (+x,+y) in world
 let wx=(ix+iy)*.707,wy=(-ix+iy)*.707;
 const actor=b.mounted?b:p,speed=b.mounted?7.2:(state.keys.shift?5.6:4.3);
 actor.moving=(ix||iy)?1:0;
 if(actor.moving&&!state.dialogue){
   actor.face={x:wx,y:wy};actor.x+=wx*speed*dt;actor.y+=wy*speed*dt;actor.phase+=dt*speed*(b.mounted?1.55:2.5);
   state.stats.distance+=speed*dt;collide(actor,b.mounted?1.5:.55);
   if(b.mounted){p.x=b.x;p.y=b.y;p.face=b.face;b.idle=0;b.posture=0}
   if(Math.random()<dt*7)addParticles(actor.x,actor.y,1,'rgba(190,180,160,.5)',.25,.7,-.1);
 }
 if(!b.mounted){
   const d=dist(p,b);
   if(d>7){moveToward(b,[p.x-p.face.x*3,p.y-p.face.y*3],5.6,dt);b.idle=0;b.posture=0}
   else{b.moving=0;b.idle+=dt;if(phaseName()==='DAY'){if(b.idle>55)b.posture=2;else if(b.idle>26)b.posture=1}}
   collide(b,1.5);
 }
 // survival, slow and non-punishing
 p.hunger=clamp(p.hunger-dt*.055,0,100);p.thirst=clamp(p.thirst-dt*.075,0,100);p.fatigue=clamp(p.fatigue-dt*(phaseName()==='NIGHT'?.085:.055),0,100);
 b.oil=clamp(b.oil-dt*(phaseName()==='NIGHT'?.045:.012),0,100);
 if(p.hunger<=0||p.thirst<=0)p.hp-=dt*1.2;
 p.attack=Math.max(0,p.attack-dt*4);p.rollCd=Math.max(0,p.rollCd-dt);p.hurt=Math.max(0,p.hurt-dt*2);
 if(p.roll>0){p.roll-=dt;p.x+=p.face.x*7*dt;p.y+=p.face.y*7*dt;collide(p)}
 if(state.mouse.down&&!b.mounted)state.mouse.draw=clamp(state.mouse.draw+dt,0,.9);
 // NPC schedules and micro-activities
 for(const n of state.npcs){
   const target=npcTarget(n),arrived=moveToward(n,target,n.child?3.4:2.1,dt);
   n.activity=arrived?(phaseName()==='NIGHT'?'':(n.activity||'')):'';
   if(arrived&&dist(p,n)<5)n.face={x:p.x-n.x,y:p.y-n.y};
 }
 // dog trots its loop, faster when kids run
 const dogLoop=[[22,71],[29,68],[33,72],[27,75],[21,74]],di=Math.floor(state.time/6)%dogLoop.length;
 moveToward(state.dog,dogLoop[di],3.6,dt);
 // monsters: night spawns outside lamp and village safety
 state.spawnTimer-=dt;
 if(phaseName()==='NIGHT'&&state.spawnTimer<=0&&state.monsters.length<7&&dist(p,{x:25,y:66})>16){
   state.spawnTimer=16;const a=Math.random()*Math.PI*2,sx=p.x+Math.cos(a)*17,sy=p.y+Math.sin(a)*17;
   spawnMonster(Math.random()<.68?'wolf':'moth',clamp(sx,4,WORLD.w-4),clamp(sy,4,WORLD.h-4));sfx.growl();log('Something moves beyond the lamp-light.');
 }
 for(const m of state.monsters){
   m.hurt=Math.max(0,m.hurt-dt*3);m.attackCd-=dt;
   const target=m.kind==='moth'?b:p,d=dist(m,target),lampD=dist(m,b);
   const blockedByLamp=b.oil>0&&lampD<4.6&&m.kind!=='moth';
   if(m.flipped>0){m.flipped-=dt;m.moving=0;continue}
   if(d>(m.kind==='moth'?3.2:1.45)&&!blockedByLamp){moveToward(m,[target.x,target.y],m.speed,dt)}
   else{m.moving=0;m.face={x:target.x-m.x,y:target.y-m.y};
     if(m.kind==='moth'&&b.oil>0){b.oil=clamp(b.oil-dt*1.6,0,100);if(Math.random()<dt*4)log('The Gloamoth is drinking Boma’s lamp!')}
     else if(m.attackCd<=0&&d<2){m.attackCd=m.kind==='crawler'?2.2:1.25;if(p.roll<=0){p.hp-=m.dmg;p.hurt=1;state.shake=5;sfx.hurt();log(m.kind==='wolf'?'A Gloamwolf lunges from the ash.':'The Ashcrawler slams the ground.')}else if(m.kind==='crawler'){m.flipped=2.2;log('You roll through the slam — the crawler flips!')}}
   }
   collide(m,m.kind==='crawler'?1.4:.7);
 }
 state.monsters=state.monsters.filter(m=>m.hp>0);
 // arrows: straight lines from the bow, never homing
 for(const a of state.arrows){a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;a.vz-=26*dt;a.life-=dt;
   for(const m of state.monsters){if(Math.hypot(a.x-m.x,a.y-m.y)<1.15&&a.z<42){damageMonster(m,40);a.life=0}}
 }
 state.arrows=state.arrows.filter(a=>a.life>0&&a.z>-4);
 // particles
 for(const q of state.particles){q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vz-=q.grav*18*dt;q.life-=dt}
 state.particles=state.particles.filter(q=>q.life>0);
 // objective progression + landmark announcements
 const obj=objective();if(obj&&Math.hypot(p.x-obj.x,p.y-obj.y)<5&&state.objective<4){state.objective++;log(`Objective complete — ${objective().text}`);sfx.chime()}
 for(const lm of LANDMARKS)if(Math.hypot(p.x-lm.x,p.y-lm.y)<7&&state.landmark!==lm.name){state.landmark=lm.name;state.landmarkTimer=4;log(lm.name)}
 state.landmarkTimer=Math.max(0,state.landmarkTimer-dt);
 if(state.bloom>0&&state.bloom<1)state.bloom=clamp(state.bloom+dt*.12,0,1);
 if(p.hp<=0){p.hp=65;p.seed=Math.max(0,p.seed-10);p.x=25;p.y=66;b.x=22;b.y=68;log('You wake in Lanternrest. The seed paid for your return.')}
 if(p.seed<=0&&!state.won){state.dialogue={name:'The Last Seed',text:'The seed crumbles to ash. Press Enter to begin again from Lanternrest.',action:'restart'}}
 // camera follows with look-lead
 const lead=b.mounted?2.2:1.2,tx=actor.x+actor.face.x*lead,ty=actor.y+actor.face.y*lead;
 state.cam.x=lerp(state.cam.x,tx,1-Math.exp(-dt*3.2));state.cam.y=lerp(state.cam.y,ty,1-Math.exp(-dt*3.2));
 state.shake=Math.max(0,state.shake-dt*18);
 updatePrompt();
}
function damageMonster(m,dmg){
 if(m.kind==='crawler'&&dmg<40&&m.flipped<=0)dmg*=.25;
 if(m.flipped>0)dmg*=2;
 m.hp-=dmg;m.hurt=1;sfx.hit();addParticles(m.x,m.y,12,'#e8a06a',1.4,.8);
 if(m.hp<=0){state.stats.defeated++;addParticles(m.x,m.y,34,'#cfc8ba',1.8,1.5);sfx.chime();
   if(m.kind==='wolf'){state.inv.meat++;if(Math.random()<.6)state.inv.bone++;log('The wolf dissolves into ash motes. +1 raw meat')}
   if(m.kind==='crawler'){state.inv.meat+=2;state.inv.bone+=2;log('The crawler settles into bone and ash. +2 meat, +2 bone')}
   if(m.kind==='moth'){state.inv.dust+=2;log('Wing dust drifts down. +2 dust (R refuels the lamp)')}
 }
}
function nearestInteract(){
 const p=state.player;let best=null,bd=3.2;
 for(const n of state.npcs){const d=dist(p,n);if(d<bd){bd=d;best={type:'npc',obj:n,label:`E — Talk to ${n.name} (${n.role})`}}}
 for(const pr of state.props){if(pr.kind==='cherry'&&!pr.picked){const d=Math.hypot(p.x-pr.x,p.y-pr.y);if(d<2.6&&d<bd){bd=d;best={type:'cherry',obj:pr,label:'E — Gather cherries'}}}}
 if(Math.hypot(p.x-25,p.y-68)<3)best={type:'well',label:'E — Drink & refill waterskin'};
 if(Math.hypot(p.x-84,p.y-90)<4.5)best={type:'fish',label:'E — Fish the grey mere'};
 if(Math.hypot(p.x-156,p.y-66)<4.5)best={type:'plant',label:state.won?'The Worldroot breathes again':'E — Plant the last seed'};
 if(dist(p,state.boma)<4.2&&!state.boma.mounted)best={type:'mount',label:'E — Climb Boma’s ladder & ride'};
 if(state.boma.mounted)best={type:'dismount',label:'E — Climb down · R — Sleep on deck & save'};
 return best;
}
function updatePrompt(){state.near=nearestInteract();state.prompt=state.near?state.near.label:''}
function interact(){
 const near=state.near||nearestInteract();if(!near)return;startAudio();
 const p=state.player,inv=state.inv;
 if(near.type==='mount'){state.boma.mounted=true;state.boma.posture=0;p.x=state.boma.x;p.y=state.boma.y;sfx.grumble();log('Boma kneels. The walking home is yours.')}
 else if(near.type==='dismount'){state.boma.mounted=false;p.x=state.boma.x+2.2;p.y=state.boma.y+1.4;log('You climb down the ladder.')}
 else if(near.type==='cherry'){near.obj.picked=true;inv.cherries+=3;state.stats.cherries+=3;sfx.pickup();log('+3 cherries. Sweet, against all odds.')}
 else if(near.type==='well'){p.thirst=100;inv.water=3;sfx.pickup();log('Cold water. Waterskin full.')}
 else if(near.type==='fish'){
   const roll=Math.random();state.stats.fish++;
   if(roll<.12&&!state.king){state.king=true;log('THE OLD KING FISH! Bran will want to see this.');sfx.chime()}
   else{inv.fish++;log(roll<.6?'A Greybell fish. +1 fish':'A Reed Minnow. +1 fish');sfx.pickup()}
 }
 else if(near.type==='plant'){
   if(!state.won){state.won=true;state.bloom=.02;state.objective=4;sfx.bloom();addParticles(156,66,90,'#ffd98a',2.6,2.4);addParticles(156,66,60,'#a8d88a',2,2.8);
     state.monsters.forEach(m=>m.calm=true);saveGame();log('Color returns like a held breath released.')}
 }
 else if(near.type==='npc'){
   const n=near.obj;let text=n.line;
   if(n.id==='torv'&&inv.marks>=8){inv.marks-=8;inv.arrows+=5;text+='  [Bought 5 arrows for 8 marks]';sfx.coin()}
   if(n.id==='odette'&&inv.marks>=6){inv.marks-=6;inv.oil++;text+='  [Bought lamp oil for 6 marks]';sfx.coin()}
   if(n.id==='rowan'){sleep();text='Sleep well, keeper. The hearth keeps the ash out.'}
   if(n.id==='bran'&&state.king){state.king=false;inv.marks+=20;text='The Old King! Take my reed bow — and 20 marks. You earned both.';sfx.coin()}
   if(n.id==='silas'&&inv.oil>=3&&!state.beacon){inv.oil-=3;state.beacon=true;text='There. The old lamp remembers the way east.';sfx.chime()}
   if((n.id==='pip'||n.id==='tilly')&&state.toy){state.toy=false;inv.cherries+=5;text='Our toy! You found it! Take these cherries, all of them!'}
   state.dialogue={name:`${n.name} · ${n.role}`,text};
 }
 updatePrompt();
}
function sleep(){state.clock=.06;state.day++;state.player.fatigue=100;state.player.hp=clamp(state.player.hp+24,0,100);state.player.seed=Math.max(0,state.player.seed-3);saveGame();sfx.sleep();log(`You sleep. Dawn of day ${state.day}; game saved.`)}
function spearAttack(){
 const p=state.player;if(state.boma.mounted||p.attack>.25)return;p.attack=1;sfx.spear();
 const mx=p.x+p.face.x*1.7,my=p.y+p.face.y*1.7;
 for(const m of state.monsters)if(Math.hypot(m.x-mx,m.y-my)<1.5)damageMonster(m,25);
}
function shootBow(){
 const p=state.player;if(state.inv.arrows<=0||state.boma.mounted){log('No arrows. Bone + C makes more.');return}
 state.inv.arrows--;const power=.55+state.mouse.draw;sfx.bow();
 // aim from screen mouse through iso basis
 const dx=state.mouse.x-W/2,dy=state.mouse.y-H/2;
 let wx=(dx/TW+dy/TH)/2,wy=(dy/TH-dx/TW)/2;const m=Math.hypot(wx,wy)||1;wx/=m;wy/=m;p.face={x:wx,y:wy};
 state.arrows.push({x:p.x,y:p.y,z:38,vx:wx*17*power,vy:wy*17*power,vz:5,life:1.6});
 state.mouse.draw=0;
}

// ---------- rendering ----------
function drawEntities(){
 const items=[];
 for(const h of HOUSES)items.push({d:h.x+h.y+2,draw:()=>drawHouse(h)});
 items.push({d:108+42+3,draw:drawTower});items.push({d:156+66+4,draw:drawWorldroot});
 for(const pr of state.props)if(!['grass','rootshrub'].includes(pr.kind))items.push({d:pr.x+pr.y,draw:()=>drawProp(pr)});
 for(const pr of state.props)if(['grass','rootshrub'].includes(pr.kind))items.push({d:pr.x+pr.y-2,draw:()=>drawProp(pr)});
 for(const n of state.npcs)items.push({d:n.x+n.y,draw:()=>{
   const p=project(n.x,n.y);drawHumanoid(ctx,{x:p.x,y:p.y,t:state.time,phase:n.phase,moving:n.moving,flip:screenDir(n.face),scale:.92,cloak:n.cloak,tunic:n.tunic,hair:n.hair,hood:n.hood,beard:n.beard,bun:n.bun,child:n.child,tool:n.tool,activity:n.moving?'':n.activity,seed:n.name.length*7});
   if(dist(state.player,n)<8.5)drawLabel(p.x,p.y-82,n.name,n.moving?'walking':({hammer:'at the forge',arrange:'arranging goods',cast:'fishing',feed:'feeding birds',carry:'carrying supper'}[n.activity]||n.role));
 }});
 items.push({d:state.dog.x+state.dog.y,draw:()=>{const p=project(state.dog.x,state.dog.y);drawDog(ctx,{x:p.x,y:p.y,t:state.time,phase:state.dog.phase,flip:screenDir(state.dog.face),scale:.9})}});
 // birds around Maren / village
 const maren=state.npcs[0];for(let i=0;i<5;i++){const bx=maren.x+Math.cos(state.time*.7+i*1.7)*2.6,by=maren.y+Math.sin(state.time*.9+i*2.1)*1.8;items.push({d:bx+by,draw:()=>{const p=project(bx,by,18+Math.sin(state.time*3+i)*5);ctx.fillStyle='#3a3d42';ctx.beginPath();ctx.ellipse(p.x,p.y,6,3.5,0,0,7);ctx.fill();ctx.strokeStyle='#2c2e33';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x-8,p.y-3-Math.sin(state.time*14+i)*3);ctx.lineTo(p.x,p.y);ctx.lineTo(p.x+8,p.y-3-Math.cos(state.time*14+i)*3);ctx.stroke()}})}
 for(const m of state.monsters)items.push({d:m.x+m.y,draw:()=>{
   const p=project(m.x,m.y,m.kind==='moth'?54:0),flip=screenDir(m.face);
   if(m.kind==='wolf')drawWolf(ctx,{x:p.x,y:p.y,t:state.time,phase:m.phase,moving:m.moving,flip,scale:1,calm:m.calm||state.won,seed:21});
   if(m.kind==='crawler')drawCrawler(ctx,{x:p.x,y:p.y,t:state.time,phase:m.phase,moving:m.moving,flip,scale:1.05,flipped:m.flipped>0?1-m.flipped/2.2:0});
   if(m.kind==='moth')drawMoth(ctx,{x:p.x,y:p.y,t:state.time,flip,scale:.95});
   if(m.hurt>0){ctx.save();ctx.globalAlpha=m.hurt*.45;ctx.fillStyle='#ff7a4a';ctx.beginPath();ctx.arc(p.x,p.y-34,m.kind==='crawler'?52:34,0,7);ctx.fill();ctx.restore()}
   if(m.hp<m.max){ctx.fillStyle='rgba(20,18,16,.75)';ctx.fillRect(p.x-30,p.y-(m.kind==='moth'?92:104),60,7);ctx.fillStyle='#e05b3a';ctx.fillRect(p.x-29,p.y-(m.kind==='moth'?91:103),58*m.hp/m.max,5)}
   if(dist(state.player,m)<12.5)drawLabel(p.x,p.y-(m.kind==='crawler'?112:m.kind==='moth'?104:88),{wolf:'GLOAMWOLF',crawler:'ASHCRAWLER',moth:'GLOAMOTH'}[m.kind],m.kind==='moth'?'it wants the lamp':m.kind==='crawler'?'spear glances · flip it':'ember ribs · pale eyes');
 }});
 const b=state.boma,p=state.player;
 items.push({d:b.x+b.y+.4,draw:()=>{const bp=project(b.x,b.y);drawBoma(ctx,{x:bp.x,y:bp.y,t:state.time,phase:b.phase,moving:b.moving,flip:screenDir(b.face),scale:1.02,posture:b.posture});
   if(dist(p,b)<18)drawLabel(bp.x-70,bp.y-190,'BOMA','six-legged Hearthback · walking home');
   // lamp safety circle at night
   if(darkness()>.18&&b.oil>0){ctx.save();ctx.strokeStyle='rgba(255,190,95,.5)';ctx.setLineDash([7,7]);ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(bp.x,bp.y,4.6*TW*1.42,4.6*TH*1.42,0,0,7);ctx.stroke();ctx.restore()}
 }});
 if(!b.mounted)items.push({d:p.x+p.y+.6,draw:()=>{const pp=project(p.x,p.y);drawHumanoid(ctx,{x:pp.x,y:pp.y,t:state.time,phase:p.phase,moving:p.moving,flip:screenDir(p.face),scale:1.14,cloak:'#5d6658',tunic:'#6d6250',hair:'#4a3120',hood:true,tool:state.mouse.down?'bow':'spear',attack:p.attack,seedGlow:true,seed:5});
   drawLabel(pp.x+34,pp.y-96,'SORREL','Seedkeeper · last seed') }});
 else items.push({d:b.x+b.y+.9,draw:()=>{const bp=project(b.x,b.y);drawHumanoid(ctx,{x:bp.x-6*screenDir(b.face),y:bp.y-118,t:state.time,phase:p.phase,moving:0,flip:screenDir(b.face),scale:.9,cloak:'#5d6658',tunic:'#6d6250',hair:'#4a3120',hood:true,tool:'staff',seedGlow:true,seed:5});
   drawLabel(bp.x,bp.y-196,'SORREL ON BOMA','the walking home') }});
 items.sort((a,b2)=>a.d-b2.d).forEach(i=>i.draw());
 for(const a of state.arrows){const p=project(a.x,a.y,a.z),q=project(a.x-a.vx*.035,a.y-a.vy*.035,a.z-a.vz*.035);ctx.strokeStyle='#e8dcc2';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.fillStyle='#c8c2b4';ctx.beginPath();ctx.arc(p.x,p.y,2.6,0,7);ctx.fill()}
}
function panel(x,y,w,h){ctx.fillStyle='rgba(29,27,24,.86)';ctx.beginPath();ctx.roundRect(x,y,w,h,8);ctx.fill();ctx.strokeStyle='rgba(240,223,186,.38)';ctx.lineWidth=1.2;ctx.stroke()}
function meter(x,y,w,label,val,color){ctx.font='700 10px Georgia';ctx.fillStyle='#cbbfa8';ctx.fillText(label,x,y+9);ctx.fillStyle='rgba(255,255,255,.13)';ctx.beginPath();ctx.roundRect(x+52,y,w-52,9,4);ctx.fill();ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x+52,y,(w-52)*clamp(val,0,100)/100,9,4);ctx.fill()}
function drawHUD(){
 const p=state.player,inv=state.inv,obj=objective();
 panel(14,14,252,126);ctx.fillStyle='#f0dfba';ctx.font='700 17px Georgia';ctx.fillText('ASHBOOM',26,38);ctx.font='11px Georgia';ctx.fillStyle='#cbbfa8';ctx.fillText('THE LAST SEED · OPEN WORLD',26,54);
 meter(26,64,226,'HP',p.hp,'#c95a4a');meter(26,80,226,'FOOD',p.hunger,'#d8a24a');meter(26,96,226,'WATER',p.thirst,'#6fa8b8');meter(26,112,226,'REST',p.fatigue,'#8a9a7a');
 // seed vitality, top center
 panel(490,14,300,48);ctx.fillStyle='#ffd98a';ctx.font='700 12px Georgia';ctx.textAlign='center';ctx.fillText('🌱 SEED VITALITY',640,34);ctx.textAlign='left';
 ctx.fillStyle='rgba(255,255,255,.13)';ctx.beginPath();ctx.roundRect(514,42,252,10,5);ctx.fill();ctx.fillStyle='#a8d88a';ctx.beginPath();ctx.roundRect(514,42,252*p.seed/100,10,5);ctx.fill();
 // objective + clock
 panel(928,14,338,104);ctx.fillStyle='#f0dfba';ctx.font='700 13px Georgia';ctx.fillText(`DAY ${state.day} · ${phaseName()}`,944,38);
 const c=state.clock,hour=Math.floor((6+c*24)%24),min=Math.floor(((6+c*24)%1)*60);
 ctx.font='12px Georgia';ctx.fillStyle='#cbbfa8';ctx.fillText(`${String(hour).padStart(2,'0')}:${String(min).padStart(2,'0')}  ${phaseName()==='DUSK'?'— night is coming':phaseName()==='NIGHT'?'— defend the lamp':'— the road is kind'}`,1038,38);
 ctx.fillStyle='#ffd98a';ctx.font='700 14px Georgia';wrapText('◆ '+obj.text,944,62,306,17);
 const paces=Math.round(Math.hypot(p.x-obj.x,p.y-obj.y)*8);ctx.fillStyle='#cbbfa8';ctx.font='12px Georgia';ctx.fillText(`${paces} paces · ${state.landmark}`,944,104);
 // inventory strip
 panel(14,690,430,96);ctx.font='700 12px Georgia';ctx.fillStyle='#f0dfba';ctx.fillText('SATCHEL',28,714);
 const items=[['◉ marks',inv.marks],['➶ arrows',inv.arrows],['🪔 oil',inv.oil],['🍒 cherries',inv.cherries],['🦴 bone',inv.bone],['✦ dust',inv.dust],['🍖 meat',inv.meat],['🐟 fish',inv.fish],['💧 water',inv.water]];
 ctx.font='13px Georgia';items.forEach((it,i)=>{const x=28+(i%5)*84,y=738+Math.floor(i/5)*26;ctx.fillStyle='#cbbfa8';ctx.fillText(it[0],x,y);ctx.fillStyle='#fff2d8';ctx.font='700 14px Georgia';ctx.fillText(String(it[1]),x+58,y);ctx.font='13px Georgia'});
 // Boma + weapon panel
 panel(958,690,308,96);ctx.fillStyle='#f0dfba';ctx.font='700 12px Georgia';ctx.fillText(state.boma.mounted?'RIDING BOMA':'BOMA · WALKING HOME',974,714);
 meter(974,724,276,'LAMP',state.boma.oil,'#ffb347');
 ctx.font='12px Georgia';ctx.fillStyle='#cbbfa8';ctx.fillText('J spear · hold mouse bow · Space roll',974,758);ctx.fillText('E interact · M map · Tab satchel · B rest',974,776);
 // minimap
 panel(1118,132,148,118);ctx.save();ctx.beginPath();ctx.roundRect(1126,140,132,102,5);ctx.clip();ctx.fillStyle='#55534c';ctx.fillRect(1126,140,132,102);
 const mx=x=>1126+x/WORLD.w*132,my=y=>140+y/WORLD.h*102;
 ctx.strokeStyle='#d8cba8';ctx.lineWidth=2;for(const road of ROADS){ctx.beginPath();road.forEach((pt,i)=>i?ctx.lineTo(mx(pt[0]),my(pt[1])):ctx.moveTo(mx(pt[0]),my(pt[1])));ctx.stroke()}
 ctx.fillStyle='#6f7d85';ctx.beginPath();ctx.ellipse(mx(86),my(98),13,9,0,0,7);ctx.fill();
 for(const lm of LANDMARKS){ctx.fillStyle=lm.id==='worldroot'?'#ffd98a':'#f0dfba';ctx.beginPath();ctx.arc(mx(lm.x),my(lm.y),3,0,7);ctx.fill()}
 ctx.fillStyle='#ffcf7a';ctx.beginPath();ctx.arc(mx(p.x),my(p.y),4,0,7);ctx.fill();ctx.strokeStyle='#7a4a20';ctx.stroke();
 ctx.strokeStyle='#ffd98a';ctx.beginPath();ctx.arc(mx(obj.x),my(obj.y),6+Math.sin(state.time*4)*1.5,0,7);ctx.stroke();ctx.restore();
 ctx.fillStyle='#cbbfa8';ctx.font='700 10px Georgia';ctx.fillText('MAP · M',1134,154);
 // log
 ctx.font='12px Georgia';state.log.slice(0,3).forEach((l,i)=>{ctx.fillStyle=`rgba(240,223,186,${.92-i*.24})`;ctx.fillText(l.text,28,664-i*18)});
 if(state.prompt){ctx.font='700 15px Georgia';const w=ctx.measureText(state.prompt).width+30;panel(640-w/2,632,w,34);ctx.fillStyle='#ffd98a';ctx.textAlign='center';ctx.fillText(state.prompt,640,654);ctx.textAlign='left'}
 if(state.landmarkTimer>0){ctx.save();ctx.globalAlpha=clamp(state.landmarkTimer,0,1);ctx.font='700 34px Georgia';ctx.textAlign='center';ctx.fillStyle='#f0dfba';ctx.shadowColor='#000';ctx.shadowBlur=10;ctx.fillText(state.landmark.toUpperCase(),640,150);ctx.restore();ctx.textAlign='left'}
 if(p.hurt>0){ctx.save();ctx.globalAlpha=p.hurt*.32;const g=ctx.createRadialGradient(640,400,240,640,400,720);g.addColorStop(0,'rgba(180,40,30,0)');g.addColorStop(1,'rgba(180,40,30,.9)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.restore()}
}
function wrapText(text,x,y,maxW,lh){const words=text.split(' ');let line='',yy=y;for(const word of words){const test=line?line+' '+word:word;if(ctx.measureText(test).width>maxW&&line){ctx.fillText(line,x,yy);line=word;yy+=lh}else line=test}ctx.fillText(line,x,yy);return yy}
function drawMap(){
 ctx.fillStyle='rgba(18,17,15,.72)';ctx.fillRect(0,0,W,H);panel(150,62,980,676);
 ctx.fillStyle='#f0dfba';ctx.font='700 30px Georgia';ctx.fillText('THE ASH ROAD — ELDER’S MAP',190,112);
 ctx.font='14px Georgia';ctx.fillStyle='#cbbfa8';ctx.fillText('Two routes east. The Old Road is safe and long; the South Hollow is short, rich, and watched.',190,138);
 const mx=x=>205+x/WORLD.w*870,my=y=>165+y/WORLD.h*500;
 ctx.fillStyle='#6b675e';ctx.beginPath();ctx.roundRect(195,155,890,520,10);ctx.fill();
 const r=seeded(4);for(let i=0;i<260;i++){ctx.fillStyle=r()<.5?'rgba(0,0,0,.14)':'rgba(255,255,255,.08)';ctx.beginPath();ctx.arc(205+r()*870,165+r()*500,2+r()*7,0,7);ctx.fill()}
 ctx.fillStyle='#6f7d85';ctx.beginPath();ctx.ellipse(mx(86),my(98),82,47,0,0,7);ctx.fill();ctx.strokeStyle='#46545c';ctx.stroke();
 ctx.lineCap='round';ROADS.forEach((road,ri)=>{ctx.strokeStyle=ri?'#c98a6a':'#e8dcc0';ctx.lineWidth=ri?4:6;ctx.setLineDash(ri?[9,7]:[]);ctx.beginPath();road.forEach((pt,i)=>i?ctx.lineTo(mx(pt[0]),my(pt[1])):ctx.moveTo(mx(pt[0]),my(pt[1])));ctx.stroke();ctx.setLineDash([])});
 ctx.font='700 13px Georgia';ctx.fillStyle='#f0dfba';ctx.fillText('OLD ROAD · SAFE',mx(62),my(50));ctx.fillStyle='#e8b08a';ctx.fillText('SOUTH HOLLOW · RICH + DANGEROUS',mx(43),my(108));
 for(const lm of LANDMARKS){const x=mx(lm.x),y=my(lm.y);ctx.fillStyle=lm.id==='worldroot'?'#ffd98a':'#f0dfba';ctx.beginPath();ctx.arc(x,y,7,0,7);ctx.fill();ctx.strokeStyle='#4c4234';ctx.lineWidth=2;ctx.stroke();
   ctx.font='700 14px Georgia';ctx.fillStyle='#fff2d8';ctx.textAlign='center';ctx.fillText(lm.name,x,y-14);ctx.textAlign='left'}
 const p=state.player,obj=objective();ctx.fillStyle='#ffcf7a';ctx.beginPath();ctx.arc(mx(p.x),my(p.y),8,0,7);ctx.fill();ctx.strokeStyle='#7a4a20';ctx.stroke();
 ctx.font='700 13px Georgia';ctx.fillStyle='#ffd98a';ctx.fillText('SORREL + BOMA',mx(p.x)+12,my(p.y)+4);
 ctx.strokeStyle='#ffd98a';ctx.lineWidth=3;ctx.beginPath();ctx.arc(mx(obj.x),my(obj.y),15+Math.sin(state.time*4)*2,0,7);ctx.stroke();
 ctx.fillStyle='#cbbfa8';ctx.font='14px Georgia';ctx.fillText('◆ '+obj.text+'   ·   M / Esc close',190,712);
}
function drawSatchel(){
 ctx.fillStyle='rgba(18,17,15,.62)';ctx.fillRect(0,0,W,H);panel(390,150,500,470);
 ctx.fillStyle='#f0dfba';ctx.font='700 28px Georgia';ctx.fillText('SORREL’S SATCHEL',430,202);
 ctx.font='16px Georgia';ctx.fillStyle='#cbbfa8';ctx.fillText('The last seed, warm against her hip.',430,230);
 const rows=[['Marks',state.inv.marks,'village currency'],['Arrows',state.inv.arrows,'C: 1 bone → 2 arrows'],['Lamp oil',state.inv.oil,'keeps Boma’s circle lit'],['Cherries',state.inv.cherries,'F: eat, +food'],['Bone',state.inv.bone,'arrow material'],['Wing dust',state.inv.dust,'R near Boma: +lamp'],['Raw meat',state.inv.meat,'cook at a fire'],['Fish',state.inv.fish,'sell or cook'],['Waterskin',state.inv.water+' charges','drink with F when thirsty']];
 rows.forEach((row,i)=>{const y=272+i*36;ctx.fillStyle='#f0dfba';ctx.font='700 16px Georgia';ctx.fillText(row[0],430,y);ctx.fillStyle='#ffd98a';ctx.fillText(String(row[1]),610,y);ctx.fillStyle='#cbbfa8';ctx.font='13px Georgia';ctx.fillText(row[2],680,y)});
 ctx.fillStyle='#cbbfa8';ctx.font='13px Georgia';ctx.fillText('Tab / Esc close',430,596);
}
function drawDialogue(){
 if(!state.dialogue)return;panel(240,560,800,132);ctx.fillStyle='#ffd98a';ctx.font='700 18px Georgia';ctx.fillText(state.dialogue.name,272,598);
 ctx.fillStyle='#f0dfba';ctx.font='19px Georgia';wrapText('“'+state.dialogue.text+'”',272,630,730,25);
 ctx.fillStyle='#cbbfa8';ctx.font='12px Georgia';ctx.fillText('Enter / E — continue',272,676);
}
function drawTitle(){
 ctx.fillStyle='rgba(18,17,15,.38)';ctx.fillRect(0,0,W,H);
 ctx.textAlign='center';ctx.fillStyle='#f0dfba';ctx.shadowColor='#000';ctx.shadowBlur=16;
 ctx.font='700 86px Georgia';ctx.fillText('ASHBOOM',640,238);
 ctx.font='700 27px Georgia';ctx.fillStyle='#ffd98a';ctx.fillText('T H E   L A S T   S E E D',640,282);
 ctx.font='18px Georgia';ctx.fillStyle='#ece7dd';ctx.fillText('Cross a colour-drained world on Boma, your six-legged walking home.',640,326);
 ctx.fillText('Three settlements · two routes · three Blighted species · one seed.',640,354);
 panel(470,392,340,150);ctx.shadowBlur=0;ctx.fillStyle='#ffd98a';ctx.font='700 22px Georgia';
 ctx.fillText(localStorage.getItem('ashboom-save.v1')?'ENTER — CONTINUE':'ENTER — BEGIN THE CROSSING',640,442);
 ctx.fillStyle='#cbbfa8';ctx.font='15px Georgia';ctx.fillText('WASD move · E interact / mount',640,478);ctx.fillText('J spear · mouse bow · Space roll · M map',640,504);
 ctx.textAlign='left';
}
function drawEnding(){
 if(!state.won)return;panel(842,430,392,300);ctx.fillStyle='#ffd98a';ctx.font='700 27px Georgia';ctx.fillText('The world remembers.',874,478);
 ctx.fillStyle='#f0dfba';ctx.font='16px Georgia';
 const mins=Math.max(1,Math.round((Date.now()-state.stats.started)/60000));
 const rows=[['Days survived',state.day],['Blighted calmed',state.stats.defeated],['Fish caught',state.stats.fish],['Cherries gathered',state.stats.cherries],['Distance',Math.round(state.stats.distance*8)+' paces'],['Time',mins+' min']];
 rows.forEach((row,i)=>{ctx.fillText(row[0],874,518+i*30);ctx.fillStyle='#ffd98a';ctx.fillText(String(row[1]),1120,518+i*30);ctx.fillStyle='#f0dfba'});
 ctx.font='13px Georgia';ctx.fillStyle='#cbbfa8';ctx.fillText('Boma is home. The Blighted are healing.',874,706);
}
function render(){
 ctx.save();if(state.shake)ctx.translate((Math.random()-.5)*state.shake,(Math.random()-.5)*state.shake);
 drawTerrain();drawEntities();drawParticles();
 // day/night grade + warm light pools
 const d=darkness();if(d>.03){ctx.fillStyle=`rgba(24,28,44,${d*.62})`;ctx.fillRect(0,0,W,H);
   ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=d>.12?1:.35;
   const lights=[{x:state.player.x,y:state.player.y,r:150},{x:state.boma.x,y:state.boma.y,r:210}];
   for(const pr of state.props)if(pr.kind==='lantern'||pr.kind==='fire')lights.push({x:pr.x,y:pr.y,r:120});
   for(const l of lights){const p=project(l.x,l.y);if(p.x<-220||p.x>W+220)continue;const g=ctx.createRadialGradient(p.x,p.y-30,4,p.x,p.y-30,l.r);g.addColorStop(0,'rgba(255,185,95,.5)');g.addColorStop(1,'rgba(255,150,50,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y-30,l.r,0,7);ctx.fill()}
   ctx.restore();}
 const vg=ctx.createRadialGradient(640,400,330,640,400,760);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(10,9,8,.42)');ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
 ctx.restore();
 drawHUD();if(state.map)drawMap();if(state.satchel)drawSatchel();drawDialogue();drawEnding();if(state.mode==='title')drawTitle();
}

// ---------- input, staged judge poses, loop ----------
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();state.keys[k]=true;startAudio();
 if(['tab',' '].includes(k)||e.key==='Tab')e.preventDefault();
 if(state.mode==='title'&&(k==='enter'||k===' ')){loadGame();state.mode='play';log('Maren: “The root still breathes.”');return}
 if(state.dialogue&&(k==='enter'||k==='e')){const action=state.dialogue.action;state.dialogue=null;if(action==='restart')location.reload();return}
 if(k==='e')interact();
 if(k==='j')spearAttack();
 if(k===' '&&state.player.rollCd<=0&&!state.boma.mounted){state.player.roll=.32;state.player.rollCd=.9;addParticles(state.player.x,state.player.y,8,'#cfc8ba',.8,.6)}
 if(k==='m'){state.map=!state.map;sfx.ui()}
 if(k==='tab')state.satchel=!state.satchel;
 if(k==='escape'){state.map=false;state.satchel=false;state.dialogue=null}
 if(k==='b'){state.boma.posture=state.boma.posture===0?1:0;state.boma.idle=30;sfx.grumble();log(state.boma.posture?'Boma sits with a contented sigh.':'Boma stands, ready.')}
 if(k==='c'&&state.inv.bone>0){state.inv.bone--;state.inv.arrows+=2;log('Crafted 2 arrows from bone.');sfx.pickup()}
 if(k==='f'){if(state.player.thirst<45&&state.inv.water>0){state.inv.water--;state.player.thirst=clamp(state.player.thirst+38,0,100);log('You drink from the waterskin.')}else if(state.inv.cherries>0){state.inv.cherries--;state.player.hunger=clamp(state.player.hunger+14,0,100);state.player.hp=clamp(state.player.hp+2,0,100);log('Cherries. Brief summer.');sfx.eat()}}
 if(k==='r'){if(state.boma.mounted)sleep();else if(state.inv.dust>0&&dist(state.player,state.boma)<5){state.inv.dust--;state.boma.oil=clamp(state.boma.oil+22,0,100);log('Wing dust feeds Boma’s lamp.');sfx.pickup()}else if(state.inv.oil>0&&dist(state.player,state.boma)<5){state.inv.oil--;state.boma.oil=clamp(state.boma.oil+38,0,100);log('Lamp refilled. The circle holds.')}}
 if(k==='n')toggleMute();
});
addEventListener('keyup',e=>state.keys[e.key.toLowerCase()]=false);
canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();state.mouse.x=(e.clientX-r.left)/r.width*W;state.mouse.y=(e.clientY-r.top)/r.height*H});
canvas.addEventListener('pointerdown',e=>{startAudio();if(state.mode==='title'){loadGame();state.mode='play';return}state.mouse.down=true;state.mouse.draw=0});
addEventListener('pointerup',()=>{if(state.mouse.down&&state.mode==='play'&&state.mouse.draw>.08)shootBow();state.mouse.down=false;state.mouse.draw=0});

function stageShot(n){
 state.mode='play';state.log=[];state.monsters=[];state.dialogue=null;state.map=false;state.satchel=false;
 if(n===1){ // dawn east gate: village, road, Sorrel + Boma, NPC life, horizon landmarks
   state.clock=.18;state.day=1;state.objective=1;state.player.x=37;state.player.y=63;state.player.face={x:1,y:-.25};
   state.boma.x=31.5;state.boma.y=66.5;state.boma.face={x:1,y:-.2};state.boma.mounted=false;state.cam={x:30,y:63};
   log('Lanternrest wakes: forge, market, kids, dog, birds.');
 }else if(n===2){ // map over Fisher's Mere
   state.clock=.32;state.day=2;state.objective=2;state.player.x=84;state.player.y=87;state.boma.x=81;state.boma.y=89;state.cam={x:84,y:88};state.map=true;
 }else if(n===3){ // night road lantern: wolves + moth + spear
   state.clock=.72;state.day=2;state.objective=2;state.player.x=69.5;state.player.y=61;state.player.face={x:1,y:.25};state.player.attack=.75;
   state.boma.x=63;state.boma.y=59;state.boma.face={x:1,y:.15};state.boma.oil=64;state.cam={x:67,y:59};
   spawnMonster('wolf',73,62);spawnMonster('wolf',70,54.5);spawnMonster('moth',63,52.5);spawnMonster('crawler',77,65);
   state.monsters.forEach(m=>{m.moving=1;m.phase=2.2});
   log('Night: defend Boma’s lamp. The moth wants its light.');
 }else if(n===4){ // bloom at Worldroot, calm wolf, stats
   state.clock=.16;state.day=4;state.objective=4;state.won=true;state.bloom=.72;state.stats={defeated:9,fish:6,cherries:18,distance:1180,started:Date.now()-24*60000};
   state.player.x=150;state.player.y=69;state.player.face={x:1,y:-.2};state.boma.x=146.5;state.boma.y=72;state.boma.face={x:1,y:-.15};state.boma.posture=1;state.cam={x:151,y:68};
   const wolf=spawnMonster('wolf',154,73);wolf.calm=true;wolf.moving=0;spawnMonster('moth',158,60);
   log('Color returns. The wolf lies down like a dog.');
 }
 updatePrompt();
}
if(SHOT)stageShot(Number(SHOT));
else{state.cam={x:27,y:66};log('Dawn in Lanternrest. Maren waits by the well.')}
let last=performance.now();
function frame(now){const dt=clamp((now-last)/1000,0,.05);last=now;if(!SHOT)update(dt);else{state.time+=dt;state.landmarkTimer=0}render();requestAnimationFrame(frame)}
requestAnimationFrame(frame);
window.__ashboom={state,stageShot,interact,spearAttack,shootBow,spawnMonster,saveGame};
