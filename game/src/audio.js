// Fully synthesized WebAudio: wind, hearth, verbs, night drone, bloom.
let ctx=null,master=null,muted=false;
export function startAudio(){if(ctx)return;try{ctx=new(window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=.16;master.connect(ctx.destination);
 const len=ctx.sampleRate*2,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);let last=0;for(let i=0;i<len;i++){const w=Math.random()*2-1;last=(last+.02*w)/1.02;d[i]=last*3}
 const src=ctx.createBufferSource();src.buffer=buf;src.loop=true;const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=420;const g=ctx.createGain();g.gain.value=.05;src.connect(f).connect(g).connect(master);src.start();
 const lfo=ctx.createOscillator(),lg=ctx.createGain();lfo.frequency.value=.07;lg.gain.value=.025;lfo.connect(lg).connect(g.gain);lfo.start();}catch(e){}}
function tone(freq,dur=.18,type='sine',vol=.2,slide=0){if(!ctx||muted)return;const o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime;o.type=type;o.frequency.setValueAtTime(freq,now);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide),now+dur);g.gain.setValueAtTime(vol,now);g.gain.exponentialRampToValueAtTime(.001,now+dur);o.connect(g).connect(master);o.start();o.stop(now+dur)}
function noise(dur=.15,vol=.15,freq=900){if(!ctx||muted)return;const len=ctx.sampleRate*dur,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);const s=ctx.createBufferSource();s.buffer=buf;const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;const g=ctx.createGain();g.gain.value=vol;s.connect(f).connect(g).connect(master);s.start()}
export const sfx={
 spear(){noise(.12,.18,1600);tone(180,.08,'triangle',.08,-90)},bow(){tone(520,.16,'triangle',.12,-260);noise(.08,.08,2400)},
 hit(){tone(95,.18,'sine',.28,-45);noise(.1,.16,500)},hurt(){tone(160,.25,'sawtooth',.12,-70)},
 pickup(){tone(660,.12,'sine',.14);setTimeout(()=>tone(880,.16,'sine',.12),70)},eat(){noise(.18,.12,700)},
 coin(){tone(1180,.1,'square',.06);setTimeout(()=>tone(1560,.14,'square',.05),60)},grumble(){tone(62,.7,'sine',.25,18);tone(93,.55,'triangle',.1,-20)},
 growl(){tone(82,.65,'sawtooth',.13,35);noise(.5,.07,320)},chime(){[523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,.7,'sine',.11),i*130))},
 bloom(){[262,330,392,523,659,784].forEach((f,i)=>setTimeout(()=>tone(f,1.6,'triangle',.13),i*180))},
 ui(){tone(440,.07,'sine',.07)},sleep(){tone(392,.8,'sine',.1,-80)}};
export function toggleMute(){muted=!muted;if(master)master.gain.value=muted?0:.16;return muted}
