'use strict';
const el=id=>document.getElementById(id), tau=2*Math.PI;
function path(parent,d,color,width){const p=document.createElementNS('http://www.w3.org/2000/svg','path');for(const [k,v] of Object.entries({d,fill:'none',stroke:color,'stroke-width':width,'stroke-linecap':'round'}))p.setAttribute(k,v);parent.append(p);return p}
const aorta='M192 353 C187 304 150 251 164 191 C180 121 232 66 294 67 C347 64 389 96 402 145 C424 213 399 261 439 356';
const branches=[
 'M198 111 C211 91 209 63 193 34 L175 12 Q181 7 188 9 L207 26 L210 4 Q217 0 222 4 L223 31 C231 52 243 69 250 78 Z',
 'M264 78 C275 59 275 39 271 14 Q278 10 285 12 C290 37 292 56 296 70 Z',
 'M313 73 C330 53 339 34 349 15 Q357 13 363 20 C354 45 348 67 350 84 Z'];
for(const d of branches){const b=path(el('vessel'),d,'#87bbc8',1.6);b.setAttribute('fill','url(#branchShade)')}
path(el('vessel'),aorta,'#9ac1cc',81);path(el('vessel'),aorta,'#395f74',78);
for(let w=74;w>=6;w-=4){const light=Math.round(47+(74-w)*.44);path(el('vessel'),aorta,'rgb('+Math.round(light*.53)+','+light+','+Math.round(light*1.23)+')',w)}
const axis=path(el('vessel'),aorta,'#48677b',1);axis.setAttribute('stroke-opacity','0');
const length=axis.getTotalLength(), table=Array.from({length:1201},(_,i)=>axis.getPointAtLength(length*i/1200));
function point(s,r){const k=Math.max(1,Math.min(1199,Math.round(s*1200))),p=table[k],a=table[k-1],b=table[k+1],dx=b.x-a.x,dy=b.y-a.y,h=Math.hypot(dx,dy);return [p.x-dy*r/h,p.y+dx*r/h]}
// Nested contours sample the same signed axial velocity used by the tracers.
const contourLevels=[{cut:.02,color:'#e79441'},{cut:-.14,color:'#fdab49'},{cut:-.32,color:'#ff7145'},{cut:-.52,color:'#f54245'}];
const contours=contourLevels.map(({color})=>path(el('region'),'',color,.6));
function updateRegion(t,u){
 contourLevels.forEach(({cut,color},index)=>{
  const outer=[],inner=[];
  for(let i=0;i<=106;i++){
   const s=.25+i*.004;
   // The envelope persists through the cycle; instantaneous severity modulates its depth.
   const mean=.37+.52*u, peak=1.09*bump(s,.47,.092);
   const phaseWeight=.79+.21*bump(t,.52,.15);
   const depth=30*(1-Math.cbrt((mean-cut)/(peak*phaseWeight)));
   if(depth<=0)continue;
   outer.push(point(s,34));inner.push(point(s,34-depth*1.7));
  }
  contours[index].setAttribute('d',outer.length>1?'M'+outer.concat(inner.reverse()).join(' L')+' Z':'');
  contours[index].setAttribute('fill',color)
 })
}
const dots=Array.from({length:108},(_,i)=>({s:(i*.618034)%1,r:((i*37)%59)-29,p:path(el('trails'),'','#9ae9df',1.4+(i%3)*.4)}));
const arrows=Array.from({length:19},(_,i)=>({s:.31+i*.018,p:path(el('wall'),'','#ffd083',2.6),ref:path(el('wall'),'','#fff',1)}));
let live=0,phase=0,replay=null,paused=false,compare=false,prev=null,elapsed=0,history=[];
const flow=el('flow'),level=()=>Number(flow.value)/100;
function update(){const u=level();el('activity').textContent=u===0?'Standing':u<.35?'Easy walking':u<.65?'Walking':u<.8?'Brisk walking':'Running';el('ratio').textContent='Flow '+(1+1.15*u).toFixed(2)+'× rest';el('bpm').textContent=Math.round(68+55*u)}
const presets=[...document.querySelectorAll('[data-level]')];
function refresh(){update();flow.setAttribute('aria-valuetext',el('activity').textContent);presets.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.level===flow.value)))}
presets.forEach(b=>b.onclick=()=>{flow.value=b.dataset.level;refresh()});
flow.oninput=refresh;refresh();
function mode(){el('pause').textContent=paused?'Resume':'Pause';el('status').textContent=paused?'Paused':replay!==null?'Slow beat replay':'Live flow'}
el('pause').onclick=()=>{paused=!paused;mode()};el('replay').onclick=()=>{paused=false;replay=0;mode()};
el('compare').onclick=()=>{compare=!compare;el('compare').setAttribute('aria-pressed',compare);el('compare').textContent=compare?'Hide resting outline':'Compare with rest'};
function bump(x,c,w){return Math.exp(-((x-c)**2)/(2*w*w))}
function speed(s,r,t,u){return .37+.99*bump(t,.22,.105)+.52*u-1.09*bump(t,.52,.15)*bump(s,.47,.092)*Math.max(0,r/30)**3}
function ecg(t){return 5*bump(t,.07,.025)-6*bump(t,.16,.012)+25*bump(t,.19,.011)-9*bump(t,.219,.013)+7*bump(t,.405,.054)}
function tick(now){const dt=prev===null?0:Math.min(.05,(now-prev)/1000);prev=now;const u=level(),hz=(68+55*u)/60;
if(!paused){elapsed+=dt;live=(live+dt*hz)%1;if(replay!==null){replay+=dt/4;if(replay>=1){replay=null;mode()}}phase=replay??live;
const step=replay!==null?dt/(4*hz):dt;
for(const dot of dots){dot.s=(1+dot.s+step*.23*speed(dot.s,dot.r,phase,u)*(1-.53*(dot.r/30)**2))%1}
history.push([elapsed,ecg(live)]);while(history.length&&history[0][0]<elapsed-3)history.shift()}
updateRegion(phase,u);
for(const {p,s,r} of dots){const v=speed(s,r,phase,u);p.setAttribute('d','M'+point(s,r)+' L'+point(s-.012*v,r));p.setAttribute('opacity',.45+.45*(1-Math.abs(r)/30))}
for(const {s,p,ref} of arrows){const v=speed(s,30,phase,u),sign=Math.sign(v)||1,tip=s+sign*(.004+.006*Math.min(1,Math.abs(v)));p.setAttribute('stroke',v<0?'#ffc16c':'#7ae1d3');p.setAttribute('d','M'+point(s,30)+' L'+point(tip,30)+' L'+point(tip-.003*sign,28)+' M'+point(tip,30)+' L'+point(tip-.003*sign,32));ref.setAttribute('d',compare&&speed(s,30,phase,0)<0?'M'+point(s-.006,38)+' L'+point(s+.006,38):'')}
el('trace').setAttribute('d',history.map(([time,y],i)=>(i?'L':'M')+((time-elapsed+3)*260/3).toFixed(1)+' '+(38-y).toFixed(1)).join(' '));
el('heart').style.transform='scale('+(1+.26*bump(live,.27,.06))+')';
el("figure").setAttribute("transform",u>=.8?"translate(0 "+(-4*Math.abs(Math.sin(elapsed*9)))+") rotate(7 108 53)":"");
const stride=Math.sin(elapsed*(5+4*u))*Math.min(1,u*5),hip=108;
el('limbs').setAttribute('d',[-1,1].map(k=>'M110 33l'+(k*(5+stride*7))+' 12l'+(k*(2+stride*7))+' 7 M'+hip+' 53l'+(k*(4+stride*11))+' 17l'+(k*(2+stride*8))+' 15').join(' '));
requestAnimationFrame(tick)}
for(let i=0;i<=180;i++){const t=-3+i/60;history.push([t,ecg((t*68/60%1+1)%1)])}requestAnimationFrame(tick);
