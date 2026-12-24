// Shared 2D skeletal rigs. Every creature is bones + material, never a pasted sprite.
const patternCache=new Map();
export function seeded(seed){let s=seed>>>0||1;return()=>((s=(s*1664525+1013904223)>>>0)/4294967296)}
export function material(ctx,kind,base,dark,light){
 const key=kind+base+dark+light; if(patternCache.has(key))return patternCache.get(key);
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d');const r=seeded([...key].reduce((a,ch)=>a+ch.charCodeAt(0)*37,19));
 g.fillStyle=base;g.fillRect(0,0,96,96);
 if(kind==='fur'||kind==='hair'){
   for(let i=0;i<850;i++){const x=r()*96,y=r()*96,l=5+r()*13,a=.45+r()*.5;g.strokeStyle=r()<.55?dark:light;g.globalAlpha=.16+r()*.34;g.lineWidth=.7+r();g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.sin(a)*3,y+l*.55,x+Math.sin(a)*5,y+l);g.stroke()}
 }else if(kind==='cloth'){
   for(let y=0;y<96;y+=3){g.globalAlpha=.13;g.strokeStyle=y%6?dark:light;g.beginPath();g.moveTo(0,y+r()*1.5);g.lineTo(96,y+r()*1.5);g.stroke()}
   for(let x=0;x<96;x+=3){g.globalAlpha=.09;g.strokeStyle=x%6?light:dark;g.beginPath();g.moveTo(x,0);g.lineTo(x+r()*2,96);g.stroke()}
   for(let i=0;i<45;i++){g.globalAlpha=.18;g.fillStyle=r()<.5?dark:light;g.fillRect(r()*96,r()*96,1+r()*5,1)}
 }else if(kind==='thatch'){
   for(let i=0;i<650;i++){const x=r()*96,y=r()*96,l=9+r()*18;g.strokeStyle=r()<.6?dark:light;g.globalAlpha=.22+r()*.35;g.lineWidth=.8+r();g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*5,y+l);g.stroke()}
 }else if(kind==='stone'){
   for(let i=0;i<90;i++){const x=r()*96,y=r()*96,w=7+r()*18,h=5+r()*10;g.globalAlpha=.28;g.fillStyle=r()<.5?dark:light;g.beginPath();g.ellipse(x,y,w,h,r(),0,7);g.fill();g.globalAlpha=.35;g.strokeStyle=dark;g.stroke()}
 }else if(kind==='wood'){
   for(let y=4;y<96;y+=11){g.globalAlpha=.5;g.strokeStyle=dark;g.lineWidth=1.4;g.beginPath();g.moveTo(0,y);g.bezierCurveTo(28,y+r()*3-1,65,y+r()*3-1,96,y);g.stroke()}
   for(let i=0;i<80;i++){g.globalAlpha=.16;g.strokeStyle=r()<.5?dark:light;const y=r()*96;g.beginPath();g.moveTo(r()*50,y);g.lineTo(45+r()*51,y+(r()-.5)*3);g.stroke()}
 }else if(kind==='shell'){
   for(let i=0;i<55;i++){g.globalAlpha=.24;g.strokeStyle=r()<.65?dark:light;g.lineWidth=.8+r()*1.4;let x=r()*96,y=r()*96;g.beginPath();g.moveTo(x,y);for(let j=0;j<4;j++){x+=(r()-.5)*24;y+=(r()-.5)*18;g.lineTo(x,y)}g.stroke()}
   for(let i=0;i<160;i++){g.globalAlpha=.2;g.fillStyle=r()<.5?dark:light;g.beginPath();g.arc(r()*96,r()*96,.6+r()*2,0,7);g.fill()}
 }else{ // skin / generic grain
   for(let i=0;i<500;i++){g.globalAlpha=.08+r()*.12;g.fillStyle=r()<.5?dark:light;g.fillRect(r()*96,r()*96,1+r()*2,1)}
 }
 g.globalAlpha=1;const p=ctx.createPattern(c,'repeat');patternCache.set(key,p);return p;
}
function limb(ctx,x,y,fx,fy,bend,width,color,dark){
 const mx=(x+fx)/2+bend,my=(y+fy)/2-Math.abs(bend)*.18;
 ctx.lineCap='round';ctx.strokeStyle=dark;ctx.lineWidth=width+2.2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(mx,my);ctx.lineTo(fx,fy);ctx.stroke();
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(mx,my);ctx.lineTo(fx,fy);ctx.stroke();return[mx,my];
}
export function blob(ctx,x,y,rx,ry,fill,stroke='#2c2822',lw=1.4){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,7);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}}
function furEdge(ctx,x,y,rx,ry,color,n=54,seed=7){const r=seeded(seed);ctx.strokeStyle=color;ctx.lineCap='round';for(let i=0;i<n;i++){const a=(i/n)*Math.PI*2+r()*.08,l=3+r()*7;ctx.globalAlpha=.35+r()*.45;ctx.lineWidth=1+r()*1.5;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*rx*.96,y+Math.sin(a)*ry*.96);ctx.lineTo(x+Math.cos(a)*(rx+l),y+Math.sin(a)*(ry+l*.55)+2);ctx.stroke()}ctx.globalAlpha=1}
export function shadow(ctx,x,y,rx,ry,a=.28){ctx.save();ctx.globalAlpha=a;blob(ctx,x,y,rx,ry,'#171612',null);ctx.restore()}

export function drawHumanoid(ctx,o){
 const {x,y,t=0,phase=0,moving=0,flip=1,scale=1,cloak='#5d6658',tunic='#6d6250',skin='#d8a47e',hair='#4a3120',hood=false,beard=false,child=false,tool=null,attack=0,activity='',seed=3}=o;
 const s=scale*(child?.72:1),bob=moving?Math.abs(Math.sin(phase))*2.2*s:Math.sin(t*1.7+seed)*.7*s;
 shadow(ctx,x,y+2,15*s,5*s,.3);
 ctx.save();ctx.translate(x,y-bob);ctx.scale(flip*s,s);
 const breathe=Math.sin(t*1.8+seed)*.8, swing=moving?Math.sin(phase)*9:Math.sin(t*1.3+seed)*1.2;
 // cloak: cloth bone chain with wind follow-through
 const wind=Math.sin(t*2.1+seed)*3+moving*4;
 ctx.beginPath();ctx.moveTo(-7,-43+breathe);ctx.quadraticCurveTo(-20-wind,-28,-17-wind*1.4,-7+Math.sin(t*3+seed)*2);ctx.quadraticCurveTo(-8,-12,-3,-25);ctx.closePath();
 ctx.fillStyle=material(ctx,'cloth',cloak,'#30362f','#98a08d');ctx.fill();ctx.strokeStyle='#2c302a';ctx.lineWidth=1.4;ctx.stroke();
 // legs: hip -> knee -> boot, planted alternation
 for(const side of[-1,1]){
   const ph=phase+(side>0?Math.PI:0),fx=moving?Math.sin(ph)*10:side*5,fy=moving?-Math.max(0,Math.cos(ph))*4:0;
   limb(ctx,side*4,-20,fx,fy,side*3+moving*Math.cos(ph)*2,6.5,side<0?'#4c4438':'#5d5142','#2d2821');
   ctx.fillStyle='#3a2d20';ctx.beginPath();ctx.ellipse(fx+3,fy-1,6,3,0,0,7);ctx.fill();ctx.strokeStyle='#211a13';ctx.stroke();
 }
 // torso with woven cloth, belt, satchel and seed pouch
 ctx.beginPath();ctx.moveTo(-9,-24);ctx.quadraticCurveTo(-11,-43+breathe,-5,-47+breathe);ctx.lineTo(8,-47+breathe);ctx.quadraticCurveTo(12,-35,9,-23);ctx.quadraticCurveTo(0,-19,-9,-24);ctx.closePath();
 ctx.fillStyle=material(ctx,'cloth',tunic,'#3d3529','#a49377');ctx.fill();ctx.strokeStyle='#2d2821';ctx.lineWidth=1.5;ctx.stroke();
 ctx.fillStyle='#4b3521';ctx.fillRect(-9,-27,18,4);ctx.fillStyle='#c9a55c';ctx.fillRect(1,-27,4,4);
 ctx.strokeStyle='#3d2b1b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-7,-46+breathe);ctx.lineTo(8,-27);ctx.stroke();
 blob(ctx,-10,-20,7,8,material(ctx,'cloth','#6b4a2d','#3f2a19','#9a7045'),'#2e2014',1.2);
 if(o.seedGlow){const gr=ctx.createRadialGradient(-10,-21,1,-10,-21,18);gr.addColorStop(0,'rgba(255,218,130,.95)');gr.addColorStop(1,'rgba(255,170,60,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(-10,-21,18,0,7);ctx.fill();blob(ctx,-10,-21,3.2,3.8,'#ffd98a','#8a5a20',.8)}
 // arms; tool arm can thrust, cast, hammer, mend, carry
 let handF=[13,-25+swing*.35],handB=[-12,-25-swing*.35];
 if(tool==='spear')handF=[15+attack*20,-34-attack*4];
 if(activity==='hammer')handF=[15,-38+Math.abs(Math.sin(t*5))*13];
 if(activity==='cast')handF=[17,-35+Math.sin(t*1.4)*5];
 if(activity==='mend'||activity==='arrange')handF=[13,-27+Math.sin(t*4+seed)*3];
 if(activity==='carry'){handF=[11,-24];handB=[-8,-23]}
 limb(ctx,-7,-43+breathe,handB[0],handB[1],-4,5.5,cloak,'#2d302a');
 limb(ctx,7,-43+breathe,handF[0],handF[1],4,5.5,tunic,'#2d2821');
 blob(ctx,handB[0],handB[1],3,3,skin,'#7b5638',.7);blob(ctx,handF[0],handF[1],3,3,skin,'#7b5638',.7);
 if(tool==='spear'){ctx.strokeStyle='#5a4028';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(handF[0]-24,-12-attack*3);ctx.lineTo(handF[0]+28,-48-attack*7);ctx.stroke();ctx.fillStyle='#c8c2b4';ctx.beginPath();ctx.moveTo(handF[0]+28,-48-attack*7);ctx.lineTo(handF[0]+39,-55-attack*8);ctx.lineTo(handF[0]+31,-43-attack*7);ctx.closePath();ctx.fill();ctx.strokeStyle='#555';ctx.stroke()}
 if(tool==='bow'){ctx.strokeStyle='#5a4028';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(17,-35,19,-1.15,1.15);ctx.stroke();ctx.strokeStyle='#ddd6c4';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(24,-52);ctx.lineTo(24,-18);ctx.stroke()}
 if(tool==='staff'||tool==='rod'){ctx.strokeStyle='#5a4028';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(handF[0]+2,-2);ctx.lineTo(handF[0]+7,-58);ctx.stroke();if(tool==='rod'){ctx.strokeStyle='rgba(230,230,210,.75)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(handF[0]+7,-58);ctx.quadraticCurveTo(handF[0]+35,-48,handF[0]+42,-24+Math.sin(t*2)*3);ctx.stroke()}}
 if(tool==='hammer'){ctx.strokeStyle='#5a4028';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(handF[0],handF[1]);ctx.lineTo(handF[0]+10,handF[1]-12);ctx.stroke();ctx.fillStyle='#777';ctx.fillRect(handF[0]+5,handF[1]-18,13,7)}
 if(activity==='carry'){blob(ctx,2,-19,10,7,material(ctx,'wood','#8a6844','#543b24','#b58d5d'),'#3d2b1b',1)}
 // head: skin grain, hair strands, blink, hood or hat
 const hy=-56+breathe,blink=(t+seed)%3.7<.09;
 blob(ctx,1,hy,9,10,material(ctx,'skin',skin,'#a87552','#f0c49c'),'#6e4b32',1.1);
 if(beard){ctx.beginPath();ctx.moveTo(-6,hy+3);ctx.quadraticCurveTo(0,hy+20,8,hy+4);ctx.quadraticCurveTo(2,hy+8,-6,hy+3);ctx.fillStyle=material(ctx,'hair','#8b8578','#555046','#c8c0ae');ctx.fill()}
 if(hood){ctx.beginPath();ctx.moveTo(-10,hy+7);ctx.quadraticCurveTo(-12,hy-13,1,hy-15);ctx.quadraticCurveTo(14,hy-12,11,hy+8);ctx.quadraticCurveTo(5,hy-5,-3,hy-5);ctx.quadraticCurveTo(-8,hy-2,-10,hy+7);ctx.closePath();ctx.fillStyle=material(ctx,'cloth',cloak,'#30362f','#98a08d');ctx.fill();ctx.strokeStyle='#2c302a';ctx.stroke();
   ctx.strokeStyle=hair;for(let i=0;i<7;i++){ctx.beginPath();ctx.moveTo(-4+i*2,hy-8);ctx.quadraticCurveTo(-3+i*2,hy-2,-5+i*2.2,hy+3);ctx.stroke()}
 }else{
   ctx.beginPath();ctx.arc(0,hy-3,9.5,Math.PI,0);ctx.quadraticCurveTo(8,hy+2,3,hy-3);ctx.quadraticCurveTo(-3,hy+1,-9,hy-2);ctx.closePath();ctx.fillStyle=material(ctx,'hair',hair,'#24170e','#7a5638');ctx.fill();
   if(o.bun)blob(ctx,-8,hy-8,4.5,4.5,material(ctx,'hair',hair,'#24170e','#7a5638'),'#24170e',.8);
   if(o.hat){ctx.fillStyle='#6b5638';ctx.beginPath();ctx.ellipse(0,hy-8,14,4,0,0,7);ctx.fill();ctx.fillRect(-7,hy-17,14,10)}
 }
 ctx.strokeStyle='#3a2a1e';ctx.lineWidth=1.3;ctx.beginPath();if(blink){ctx.moveTo(3,hy);ctx.lineTo(7,hy)}else{ctx.arc(5,hy,1.15,0,7)}ctx.stroke();
 ctx.strokeStyle='rgba(90,50,35,.75)';ctx.beginPath();ctx.arc(5,hy+5,2.6,.15,2.5);ctx.stroke();
 ctx.restore();
}

export function drawBoma(ctx,o){
 const {x,y,t=0,phase=0,moving=0,flip=1,scale=1,posture=0,seed=11}=o; // posture 0 stand,1 sit,2 lie
 const s=scale,lower=posture===2?20:posture===1?10:0,bob=moving?Math.sin(phase*2)*2:Math.sin(t*1.15)*1.2;
 shadow(ctx,x,y+5,92*s,24*s,.34);
 ctx.save();ctx.translate(x,y+bob*s);ctx.scale(flip*s,s);
 const fur=material(ctx,'fur','#57504a','#2e2a26','#857b70'),furDark=material(ctx,'fur','#403b36','#211e1b','#655c53');
 // tail with follow-through
 ctx.strokeStyle='#4c4742';ctx.lineWidth=13;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-76,-48+lower);ctx.quadraticCurveTo(-104,-38+lower+Math.sin(t*1.8)*5,-98,-12+Math.sin(t*2.3)*6);ctx.stroke();
 furEdge(ctx,-98,-16,8,15,'#38332f',22,seed+4);
 // six legs, tripod gait: L1 R2 L3 / R1 L2 R3, feet plant then lift
 const hips=[[-58,-38],[-8,-36],[48,-38]];
 for(let row=0;row<2;row++)for(let i=0;i<3;i++){
   const far=row===0,hipx=hips[i][0]+(far?-7:5),hipy=hips[i][1]+lower+(far?-4:3);
   const tripod=(i+(far?1:0))%2===0,cyc=phase+(tripod?0:Math.PI);
   let fx=hipx+(moving?Math.sin(cyc)*17:(i-1)*3),fy=far?-4:2;
   if(moving)fy-=Math.max(0,Math.cos(cyc))*10;
   if(posture===2){fx=hipx+18;fy=0}else if(posture===1&&i===0){fx=hipx+22;fy=1}
   limb(ctx,hipx,hipy,fx,fy,(i-1)*5+(far?-5:6),far?17:21,far?furDark:fur,'#211e1b');
   blob(ctx,fx+5,fy-2,12,6,far?'#4c4742':'#655d55','#2b2723',1.2);
   ctx.strokeStyle='#d8d0bf';ctx.lineWidth=1.6;for(let c=-1;c<2;c++){ctx.beginPath();ctx.moveTo(fx+13,fy-3+c*3);ctx.lineTo(fx+19,fy-2+c*3);ctx.stroke()}
 }
 // shaggy body: layered fur material + ragged silhouette + belly shade
 const by=-58+lower+Math.sin(t*1.15)*1.3;
 blob(ctx,-4,by,84,41,fur,'#241f1c',2.6);furEdge(ctx,-4,by,82,39,'#45403b',86,seed);
 ctx.save();ctx.beginPath();ctx.ellipse(-4,by,80,37,0,0,7);ctx.clip();
 const grad=ctx.createLinearGradient(0,by-42,0,by+42);grad.addColorStop(0,'rgba(255,238,205,.20)');grad.addColorStop(.55,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(0,0,0,.38)');ctx.fillStyle=grad;ctx.fillRect(-90,by-45,180,90);
 ctx.strokeStyle='rgba(35,31,28,.5)';for(let i=0;i<28;i++){const xx=-76+i*5.5;ctx.beginPath();ctx.moveTo(xx,by+18+Math.sin(i)*5);ctx.quadraticCurveTo(xx+3,by+34,xx-2,by+43);ctx.stroke()}
 ctx.restore();
 // near legs redrawn over belly so all six read in a still frame
 for(let i=0;i<3;i++){const hipx=hips[i][0]+5,hipy=by+24,tripod=i%2===0,cyc=phase+(tripod?0:Math.PI);let fx=hipx+(moving?Math.sin(cyc)*17:(i-1)*4),fy=3;if(moving)fy-=Math.max(0,Math.cos(cyc))*10;if(posture===2)fx=hipx+20;limb(ctx,hipx,hipy,fx,fy,(i-1)*6,20,fur,'#211e1b');blob(ctx,fx+6,fy-2,13,6,'#655d55','#211e1b',1.2);ctx.strokeStyle='#e8dcc2';ctx.lineWidth=1.8;for(let c=-1;c<2;c++){ctx.beginPath();ctx.moveTo(fx+15,fy-3+c*3);ctx.lineTo(fx+22,fy-2+c*3);ctx.stroke()}}
 // head, ears, muzzle, blink, kind eye
 const hx=90,hy=by-4+Math.sin(t*.9)*1.5,earFlick=((t+seed)%4.3<.18)?-7:0;
 for(const e of[-1,1]){ctx.save();ctx.translate(hx-12+e*13,hy-25);ctx.rotate(e*.35+earFlick*.02);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(e*7,-24);ctx.lineTo(e*15,2);ctx.closePath();ctx.fillStyle=furDark;ctx.fill();ctx.strokeStyle='#2b2723';ctx.stroke();ctx.beginPath();ctx.moveTo(e*4,-3);ctx.lineTo(e*8,-16);ctx.lineTo(e*11,-2);ctx.fillStyle='#9a7d72';ctx.fill();ctx.restore()}
 blob(ctx,hx,hy,37,32,fur,'#241f1c',2.6);furEdge(ctx,hx,hy,34,30,'#45403b',48,seed+8);
 blob(ctx,hx+22,hy+10,19,14,material(ctx,'fur','#8b8176','#5d554d','#b3a894'),'#403a34',1.4);
 blob(ctx,hx+36,hy+5,7,5,'#3a3030','#211c1c',1);
 ctx.strokeStyle='#3a302c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(hx+22,hy+13,9,.25,2.25);ctx.stroke();
 const blink=(t+seed)%4.1<.1;ctx.strokeStyle='#241d18';ctx.lineWidth=2.4;ctx.beginPath();if(blink){ctx.moveTo(hx+8,hy-6);ctx.lineTo(hx+17,hy-6)}else{ctx.arc(hx+13,hy-6,3.2,0,7);ctx.fillStyle='#2a1c12';ctx.fill();ctx.fillStyle='#ffca7a';ctx.beginPath();ctx.arc(hx+14,hy-7,1,0,7);ctx.fill()}ctx.stroke();
 // walking home: plank deck, posts, patched canopy, bed, stove, baskets, crates, ladder, lantern
 const deckY=by-43,sway=moving?Math.sin(phase*2)*1.6:Math.sin(t*1.15)*.7;
 ctx.save();ctx.translate(0,sway);ctx.rotate(moving?Math.sin(phase*2)*.008:0);
 ctx.beginPath();ctx.moveTo(-72,deckY+8);ctx.lineTo(48,deckY-8);ctx.lineTo(66,deckY+3);ctx.lineTo(-52,deckY+20);ctx.closePath();
 ctx.fillStyle=material(ctx,'wood','#8a6844','#543b24','#b58d5d');ctx.fill();ctx.strokeStyle='#3d2b1b';ctx.lineWidth=2;ctx.stroke();
 ctx.strokeStyle='rgba(61,43,27,.65)';for(let i=0;i<7;i++){ctx.beginPath();ctx.moveTo(-66+i*17,deckY+8-i*2);ctx.lineTo(-48+i*17,deckY+19-i*2);ctx.stroke()}
 // supports and rope harness
 ctx.strokeStyle='#4b3521';ctx.lineWidth=4;for(const px of[-58,-20,20,50]){ctx.beginPath();ctx.moveTo(px,deckY+8);ctx.lineTo(px-5,by+22);ctx.stroke()}
 ctx.strokeStyle='#6b5638';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-58,deckY+12);ctx.lineTo(48,by+25);ctx.moveTo(48,deckY+5);ctx.lineTo(-48,by+28);ctx.stroke();
 // canopy posts + patched cloth with scalloped edge
 ctx.strokeStyle='#5a4028';ctx.lineWidth=4;for(const [px,py] of[[-58,deckY],[-48,deckY-48],[38,deckY-55],[50,deckY-4]]){ctx.beginPath();ctx.moveTo(px,py===deckY||py===deckY-4?py:deckY);ctx.lineTo(px,py);ctx.stroke()}
 ctx.beginPath();ctx.moveTo(-62,deckY-45);ctx.quadraticCurveTo(-5,deckY-72,48,deckY-52);ctx.lineTo(42,deckY-34);for(let i=0;i<6;i++)ctx.quadraticCurveTo(28-i*15,deckY-27+Math.sin(t*3+i)*1.5,14-i*15,deckY-34);ctx.closePath();
 ctx.fillStyle=material(ctx,'cloth','#a89472','#6f5f45','#cbb98f');ctx.fill();ctx.strokeStyle='#4c3d2a';ctx.lineWidth=1.8;ctx.stroke();
 ctx.fillStyle='rgba(122,72,52,.75)';ctx.beginPath();ctx.moveTo(-28,deckY-55);ctx.lineTo(-5,deckY-60);ctx.lineTo(-2,deckY-45);ctx.lineTo(-25,deckY-42);ctx.closePath();ctx.fill();ctx.strokeStyle='#5d4630';ctx.setLineDash([3,3]);ctx.strokeRect(-27,deckY-58,24,15);ctx.setLineDash([]);
 // bed, stove, baskets, crates, jars, rope coil
 blob(ctx,-35,deckY-8,24,9,material(ctx,'cloth','#7d5b4a','#4c352b','#a87d66'),'#3d2b24',1.2);
 ctx.fillStyle='#e4d8bd';ctx.beginPath();ctx.ellipse(-52,deckY-12,10,5,-.2,0,7);ctx.fill();ctx.stroke();
 ctx.fillStyle='#3d3a36';ctx.fillRect(8,deckY-18,17,17);ctx.fillStyle='#171512';ctx.fillRect(12,deckY-13,9,8);ctx.fillStyle='#ff9f3c';ctx.beginPath();ctx.arc(16.5,deckY-9,3+Math.sin(t*9)*.7,0,7);ctx.fill();ctx.strokeStyle='#2b2824';ctx.beginPath();ctx.moveTo(20,deckY-18);ctx.lineTo(24,deckY-38);ctx.stroke();
 for(const [bx,byy,br] of[[-2,deckY-4,11],[34,deckY-8,13],[52,deckY+2,10]]){blob(ctx,bx,byy,br,br*.72,material(ctx,'wood','#9a744a','#654628','#c09a68'),'#4c3520',1.2);ctx.strokeStyle='rgba(76,53,32,.7)';for(let i=-2;i<3;i++){ctx.beginPath();ctx.moveTo(bx-br,byy+i*3);ctx.lineTo(bx+br,byy+i*3);ctx.stroke()}}
 ctx.fillStyle=material(ctx,'wood','#7a5a38','#4c3520','#a37c50');ctx.fillRect(-16,deckY-22,20,15);ctx.strokeStyle='#3d2b1b';ctx.strokeRect(-16,deckY-22,20,15);
 ctx.strokeStyle='#8a744e';ctx.lineWidth=3;ctx.beginPath();ctx.arc(45,deckY-25,8,0,7);ctx.stroke();ctx.beginPath();ctx.arc(45,deckY-25,4.5,0,7);ctx.stroke();
 // ladder on flank
 ctx.strokeStyle='#5a4028';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(28,deckY+8);ctx.lineTo(20,by+38);ctx.moveTo(43,deckY+6);ctx.lineTo(36,by+38);ctx.stroke();ctx.lineWidth=2.4;for(let i=0;i<5;i++){const yy=deckY+15+i*11;ctx.beginPath();ctx.moveTo(27-i*1.6,yy);ctx.lineTo(42-i*1.4,yy-2);ctx.stroke()}
 // hanging lantern, warm heart of the home
 const lx=58,ly=deckY-28+Math.sin(t*2.2)*2;ctx.strokeStyle='#3d2b1b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(50,deckY-48);ctx.lineTo(lx,ly-10);ctx.stroke();
 const glow=ctx.createRadialGradient(lx,ly,2,lx,ly,42);glow.addColorStop(0,'rgba(255,190,90,.75)');glow.addColorStop(1,'rgba(255,150,50,0)');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(lx,ly,42,0,7);ctx.fill();
 ctx.fillStyle='#2e2a24';ctx.fillRect(lx-7,ly-10,14,20);ctx.fillStyle='#ffc266';ctx.fillRect(lx-4.5,ly-6,9,12);ctx.strokeStyle='#171410';ctx.strokeRect(lx-7,ly-10,14,20);
 ctx.restore();ctx.restore();
}

export function drawWolf(ctx,o){
 const{x,y,t=0,phase=0,moving=1,flip=1,scale=1,calm=false,seed=21}=o,s=scale;
 shadow(ctx,x,y+3,42*s,11*s,.32);ctx.save();ctx.translate(x,y);ctx.scale(flip*s,s);
 const fur=material(ctx,'fur','#34343a','#17181d','#5a5b63');
 ctx.strokeStyle='#26262c';ctx.lineWidth=9;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-38,-34);ctx.quadraticCurveTo(-58,-28+Math.sin(t*3+seed)*4,-55,-8);ctx.stroke();
 for(let row=0;row<2;row++)for(let i=0;i<2;i++){const hx=i?24:-25,hy=-27+(row?4:-3),ph=phase+((i+row)%2?Math.PI:0);let fx=hx+(moving?Math.sin(ph)*13:0),fy=row?1:-3;if(moving)fy-=Math.max(0,Math.cos(ph))*7;if(calm&&i===0){fx=hx+18;fy=0}limb(ctx,hx,hy,fx,fy,i?5:-5,row?8:7,fur,'#14151a');blob(ctx,fx+4,fy-1,7,3.5,'#26262c','#111',.8)}
 const by=-40+Math.sin(phase*2)*1.5;blob(ctx,0,by,45,21,fur,'#14151a',1.8);furEdge(ctx,0,by,45,21,'#1d1e24',58,seed);
 // ember ribs showing through ash-dark hide
 ctx.strokeStyle='#e05b3a';ctx.lineWidth=2.2;ctx.shadowColor='#ff6a35';ctx.shadowBlur=7;for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(-18+i*10,by+2,10,-.7,1.15);ctx.stroke()}ctx.shadowBlur=0;
 const hx=43,hy=by-10;for(const e of[-1,1]){ctx.beginPath();ctx.moveTo(hx-10+e*7,hy-12);ctx.lineTo(hx-7+e*10,hy-27);ctx.lineTo(hx+2+e*7,hy-12);ctx.closePath();ctx.fillStyle=fur;ctx.fill();ctx.strokeStyle='#14151a';ctx.stroke()}
 blob(ctx,hx,hy,20,16,fur,'#14151a',1.6);furEdge(ctx,hx,hy,20,16,'#1d1e24',34,seed+2);
 ctx.beginPath();ctx.moveTo(hx+12,hy-2);ctx.lineTo(hx+34,hy+4);ctx.lineTo(hx+13,hy+11);ctx.closePath();ctx.fillStyle='#3d3d44';ctx.fill();ctx.strokeStyle='#14151a';ctx.stroke();
 blob(ctx,hx+32,hy+3,4,3,'#111',null);
 if(!calm){ctx.fillStyle='#f4ead2';for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(hx+17+i*6,hy+8);ctx.lineTo(hx+20+i*6,hy+15);ctx.lineTo(hx+23+i*6,hy+8);ctx.fill()}}
 ctx.fillStyle='#f2e8cf';ctx.shadowColor='#fff2cf';ctx.shadowBlur=6;ctx.beginPath();ctx.arc(hx+7,hy-5,2.4,0,7);ctx.fill();ctx.shadowBlur=0;
 ctx.restore();
}

export function drawCrawler(ctx,o){
 const{x,y,t=0,phase=0,moving=0,flip=1,scale=1,flipped=0,seed=31}=o,s=scale;
 shadow(ctx,x,y+4,58*s,15*s,.36);ctx.save();ctx.translate(x,y);ctx.scale(flip*s,s);if(flipped)ctx.rotate(Math.sin(flipped*Math.PI)*.5);
 const shell=material(ctx,'shell','#8d8174','#554b40','#b8ab98'),bone=material(ctx,'shell','#c9bda6','#8a7c66','#eee2c8');
 for(let row=0;row<2;row++)for(let i=0;i<3;i++){const hx=-34+i*32,hy=-18+(row?5:-4),ph=phase+((i+row)%2?Math.PI:0);let fx=hx+(moving?Math.sin(ph)*11:(i-1)*5),fy=row?2:-3;if(moving)fy-=Math.max(0,Math.cos(ph))*6;limb(ctx,hx,hy,fx,fy,(i-1)*10,row?10:8,bone,'#5d5142');ctx.strokeStyle='#e8dcc2';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(fx,fy);ctx.lineTo(fx+9,fy+2);ctx.stroke()}
 // great cracked dome, plates and ember seams
 ctx.beginPath();ctx.moveTo(-58,-12);ctx.quadraticCurveTo(-48,-58,0,-64);ctx.quadraticCurveTo(52,-58,58,-12);ctx.quadraticCurveTo(0,4,-58,-12);ctx.closePath();ctx.fillStyle=shell;ctx.fill();ctx.strokeStyle='#453c32';ctx.lineWidth=2.2;ctx.stroke();
 ctx.save();ctx.clip();const gr=ctx.createLinearGradient(0,-66,0,0);gr.addColorStop(0,'rgba(255,240,210,.28)');gr.addColorStop(1,'rgba(0,0,0,.35)');ctx.fillStyle=gr;ctx.fillRect(-62,-68,124,72);
 ctx.strokeStyle='rgba(69,60,50,.75)';ctx.lineWidth=2;for(let i=-2;i<3;i++){ctx.beginPath();ctx.moveTo(i*20,-62+Math.abs(i)*7);ctx.quadraticCurveTo(i*25,-34,i*21,-10);ctx.stroke()}
 ctx.strokeStyle='#e05b3a';ctx.shadowColor='#ff6a35';ctx.shadowBlur=8;ctx.lineWidth=2.4;const r=seeded(seed);for(let i=0;i<7;i++){let px=-42+r()*84,py=-55+r()*38;ctx.beginPath();ctx.moveTo(px,py);for(let j=0;j<3;j++){px+=(r()-.5)*22;py+=r()*12;ctx.lineTo(px,py)}ctx.stroke()}ctx.shadowBlur=0;ctx.restore();
 for(let i=0;i<9;i++){const px=-44+i*11;ctx.beginPath();ctx.moveTo(px,-58+Math.abs(i-4)*4);ctx.lineTo(px+4,-72+Math.abs(i-4)*4);ctx.lineTo(px+8,-57+Math.abs(i-4)*4);ctx.closePath();ctx.fillStyle=bone;ctx.fill();ctx.strokeStyle='#6d5f4c';ctx.stroke()}
 // face under shell, stalk eyes, huge claws
 blob(ctx,48,-18,17,13,bone,'#5d5142',1.5);ctx.fillStyle='#ffb35c';ctx.shadowColor='#ff8a3c';ctx.shadowBlur=7;ctx.beginPath();ctx.arc(54,-22,3,0,7);ctx.arc(43,-24,2.4,0,7);ctx.fill();ctx.shadowBlur=0;
 for(const c of[-1,1]){const cx=58,cy=-8+c*10+Math.sin(t*2+c)*2;ctx.beginPath();ctx.moveTo(cx,cy);ctx.quadraticCurveTo(cx+28,cy-16+c*5,cx+34,cy+3);ctx.quadraticCurveTo(cx+18,cy+8,cx+4,cy+10);ctx.closePath();ctx.fillStyle=bone;ctx.fill();ctx.strokeStyle='#5d5142';ctx.lineWidth=1.8;ctx.stroke();ctx.beginPath();ctx.moveTo(cx+20,cy-2);ctx.quadraticCurveTo(cx+34,cy+8,cx+24,cy+15);ctx.stroke()}
 ctx.restore();
}

export function drawMoth(ctx,o){
 const{x,y,t=0,flip=1,scale=1,seed=41}=o,s=scale,flap=Math.sin(t*13+seed)*.55;
 shadow(ctx,x,y+54*s,34*s,9*s,.2);ctx.save();ctx.translate(x,y+Math.sin(t*2.4+seed)*5*s);ctx.scale(flip*s,s);
 const wing=material(ctx,'cloth','#8a7a68','#574a3c','#b7a58c');
 for(const side of[-1,1]){ctx.save();ctx.rotate(side*(.25+flap*.45));ctx.beginPath();ctx.moveTo(0,-8);ctx.quadraticCurveTo(side*48,-48,side*66,-18);ctx.quadraticCurveTo(side*48,8,side*14,8);ctx.quadraticCurveTo(side*38,18,side*42,38);ctx.quadraticCurveTo(side*18,38,0,12);ctx.closePath();ctx.fillStyle=wing;ctx.fill();ctx.strokeStyle='#453a30';ctx.lineWidth=1.8;ctx.stroke();
  ctx.save();ctx.clip();ctx.strokeStyle='rgba(69,58,48,.65)';for(let i=0;i<6;i++){ctx.beginPath();ctx.moveTo(0,-4);ctx.quadraticCurveTo(side*(20+i*7),-24+i*8,side*(58-i*3),-20+i*11);ctx.stroke()}
  for(const [px,py,pr] of[[38,-22,8],[50,-5,5],[28,20,6]]){blob(ctx,side*px,py,pr,pr*.72,'rgba(224,91,58,.55)','rgba(90,50,35,.6)',1)}ctx.restore();ctx.restore()}
 // furry body, legs, antennae, lantern eyes
 blob(ctx,0,4,15,27,material(ctx,'fur','#6d5f50','#40362c','#9a8872'),'#332a22',1.8);furEdge(ctx,0,4,15,27,'#4a3e32',42,seed);
 ctx.strokeStyle='#40362c';ctx.lineWidth=2.4;for(let i=0;i<3;i++)for(const side of[-1,1]){ctx.beginPath();ctx.moveTo(side*8,8+i*8);ctx.lineTo(side*(20+i*3),24+i*7+Math.sin(t*7+i)*2);ctx.stroke()}
 ctx.strokeStyle='#332a22';ctx.lineWidth=2;for(const side of[-1,1]){ctx.beginPath();ctx.moveTo(side*5,-20);ctx.quadraticCurveTo(side*18,-42,side*28,-38+Math.sin(t*3+side)*3);ctx.stroke();for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(side*(10+i*4),-28-i*2);ctx.lineTo(side*(14+i*4),-34-i*2);ctx.stroke()}}
 blob(ctx,0,-18,13,12,material(ctx,'fur','#7d6c58','#4a3e32','#aa9678'),'#332a22',1.5);
 ctx.fillStyle='#ffc266';ctx.shadowColor='#ff9f3c';ctx.shadowBlur=12;ctx.beginPath();ctx.arc(-6,-19,4.2,0,7);ctx.arc(6,-19,4.2,0,7);ctx.fill();ctx.shadowBlur=0;
 ctx.restore();
}
export function drawDog(ctx,o){const{x,y,t=0,phase=0,flip=1,scale=1}=o;shadow(ctx,x,y+2,20*scale,6*scale,.28);ctx.save();ctx.translate(x,y);ctx.scale(flip*scale,scale);const fur=material(ctx,'fur','#a58a68','#6d563c','#c8ae86');ctx.strokeStyle='#7d6446';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-17,-18);ctx.quadraticCurveTo(-27,-28+Math.sin(t*7)*4,-24,-12);ctx.stroke();for(let i=0;i<2;i++)for(let r=0;r<2;r++){const hx=i?11:-11,ph=phase+((i+r)%2?Math.PI:0);limb(ctx,hx,-14,hx+Math.sin(ph)*7,-Math.max(0,Math.cos(ph))*3,2,5,fur,'#5d4932')}blob(ctx,0,-20,20,11,fur,'#5d4932',1.3);furEdge(ctx,0,-20,20,11,'#7d6446',30,55);blob(ctx,19,-27,10,8,fur,'#5d4932',1.2);ctx.beginPath();ctx.moveTo(13,-33);ctx.lineTo(16,-43);ctx.lineTo(21,-33);ctx.fillStyle=fur;ctx.fill();ctx.stroke();blob(ctx,27,-24,5,4,'#b59a76','#5d4932',.8);ctx.fillStyle='#2a2018';ctx.beginPath();ctx.arc(21,-29,1.6,0,7);ctx.fill();ctx.restore()}
