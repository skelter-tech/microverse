'use strict';
const $=s=>document.getElementById(s),canvas=$('view'),c=canvas.getContext('2d'),PI=Math.PI,T=PI*2,{sin,cos,abs,floor,min,max,round}=Math;
const ink='#160f32',mint='#66ffda',gold='#ffdc5e',pink='#ff70a1',ice='#cbffff',rim='#442d63';
const clamp=(x,l,h)=>max(l,min(h,x)),lerp=(a,b,p)=>a+(b-a)*p,smooth=x=>x*x*(3-2*x),wrap=(n,m)=>((n%m)+m)%m;
const low=matchMedia('(prefers-reduced-motion: reduce)').matches;
const plate=['aurora','relogio','cosmos','pilha'].map(n=>{let i=new Image();i.src=n+'.webp';return i});
let width,height,unit,W,H,dpr;
const ground=575,extent=3230;
function resize(){
 width=innerWidth;height=innerHeight;dpr=min(2,devicePixelRatio,Math.sqrt(2100000/(width*height)));
 canvas.width=round(width*dpr);canvas.height=round(height*dpr);
 H=width/height<.91?892:760;unit=height/H;W=width/unit;
}
resize();addEventListener('resize',resize);
let sceneStart=0,time=0,old=0,scene='home',cam=0,focused=false,ambient=0,world=0,task=0,phase=0,lock=0;
let hero={x:300,y:0,vx:0,vy:0,dir:1,stride:0},input={},aim=null,found=[],bonus=[],packed=[],choice=-1,done=[],meter=0,tune=[],sing=0,lastSave=0,heard=false;
let audio,muted=true,volume,hold=0,auto=false;
const key='mv:greve:2';
function read(){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function save(){
 if(scene!=='city'||task>8)return;
 try{localStorage.setItem(key,JSON.stringify({world,task,x:hero.x,found,bonus,packed,done,lock}))}catch{}
}
function sound(freq=300,duration=.24,amp=.08,end=freq,kind='sine',delay=0){
 if(muted||!audio)return;
 const osc=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;
 osc.type=kind;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+duration);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amp,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 osc.connect(g).connect(volume);osc.start(t);osc.stop(t+duration+.03)
}
function soundToggle(){
 try{
 if(!audio){audio=new AudioContext();volume=audio.createGain();volume.connect(audio.destination)}
 audio.resume();muted=!muted;volume.gain.value=muted?0:.8;
 $('sound').title=muted?'Ativar som':'Desativar som';$('sound').setAttribute('aria-label',$('sound').title);
 $('waves').setAttribute('d',muted?'m16 9 6 6m0-6-6 6':'M15 8q4 4 0 8M18 5q7 7 0 14');
 sound(440,.4,.12,660)
 }catch{$('sound').hidden=true}
}
function fx(a){[0,1,2].forEach(i=>sound(a*[1,1.25,1.5][i],.27,.075,a*[1,1.25,1.5][i],'triangle',i*.08))}
function circle(x,y,r,fill,stroke=ink,l=3,ry=r){
 c.beginPath();c.ellipse(x,y,r,ry,0,0,T);finish(fill,stroke,l)
}
function finish(f,s,l){if(f){c.fillStyle=f;c.fill()}if(s&&l){c.lineWidth=l;c.strokeStyle=s;c.stroke()}}
function rect(x,y,w,h,r,f,s=ink,l=3){c.beginPath();c.roundRect(x,y,w,h,r);finish(f,s,l)}
function line(list,s=ink,l=3,f=null){c.beginPath();for(let i=0;i<list.length;i+=2)i?c.lineTo(list[i],list[i+1]):c.moveTo(...list.slice(0,2));if(f)c.closePath();finish(f,s,l)}
function txt(t,x,y,size,color='white',stroke=ink,n=4,font='Bangers'){
 c.font=size+'px '+font+',sans-serif';c.textAlign='center';c.textBaseline='middle';
 if(n){c.lineWidth=n;c.strokeStyle=stroke;c.strokeText(t,x,y)}c.fillStyle=color;c.fillText(t,x,y)
}
function at(x,y,scale=1,angle=0){c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale)}
function halo(x,y,r,color){
 let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function disc(x,y,r,f){circle(x,y,r,f,null)}
const stars=Array.from({length:145},(_,i)=>[Math.random(),Math.random(),.4+Math.random()*1.55,i*33.356]);
let sparks=[],clock=0,drag=0;
function clockWave(x){
 if(!world||task!==5)return;
 const k=sequence[packed.length];
 if(k===undefined)return;
 drag=3.6;
 burst(x,-150,bellColor[k],30);
 sound(615,.65,.08,112);
}
function offsetNpc(pos){
 let d=hero.x-pos;
 return pos+(d>0?-1:1)*max(0,65-abs(d))
}
function burst(x,y,color=mint,n=18){for(let j=0;j<n;j++)sparks.push({x,y,u:(Math.random()-.5)*295,v:Math.random()*-250,t:.45+Math.random()*.45,color})}
function starfield(){
 for(let [x,y,r,b] of stars){c.globalAlpha=.5+.4*sin(time*1.7+b);let sx=wrap(x*width+(low?0:time*r*1.4),width),sy=y*height;
 disc(sx,sy,r*.66,ice);
 if(r>1.82){line([sx-4,sy,sx+4,sy],ice,.8);line([sx,sy-5,sx,sy+5],ice,.8)}
 }c.globalAlpha=1
}
function fitted(img,sw,sh){if(!img.naturalWidth)return;let k=max(sw/img.width,sh/img.height),w=img.width*k,h=img.height*k;c.drawImage(img,(sw-w)/2,(sh-h)/2,w,h)}
function voyage(){
 const z=clamp(phase/3.8,0,1),p=smooth(z),im=plate[world===0&&task===0?3:world===1?0:1];
 fitted(plate[2],width,height);
 if(z<.49&&task===0){
 let d=(width/height<.9?min(width*.84,height*.45):min(width*.53,height*.84))*(1+p*12);let sx=lerp(width*(width/height<.9?.5:.73),width/2,min(1,p*8));
 if(im.naturalWidth){c.globalAlpha=clamp(1.8-z*3.8,0,1);c.drawImage(im,sx-d/2,lerp(height*(width/height<.9?.26:.5),height/2,min(1,p*8))-d/2,d,d);c.globalAlpha=1}
 }
 at(width/2,height/2,1,p*1.2);let big=Math.hypot(width,height);
 for(let [x,y,r,b] of stars){let q=wrap(x+time*(.15+.46*p),1)**3*big*.65,v=.6+y*.4;line([cos(b)*q*v,sin(b)*q*v,cos(b)*q,sin(b)*q],r>1.2?mint:'#afa9ff',r*.8)}
 c.restore();
 if(z>.43){let q=smooth((z-.43)/.57),r=q*q*big*.63;
 halo(width/2,height/2,r+65,'#4effdc');at(width/2,height/2);circle(0,0,r,ink,mint,5);c.clip();
 c.scale(.26+.74*q,.26+.74*q);c.translate(-width/2,-height/2);fitted(plate[world],width,height);c.restore()}
 if(z>.19&&z<.92){c.globalAlpha=clamp(min((z-.19)*8,(.92-z)*10),0,1);
 txt(world?'Minutéria':task?'De volta a Voltagem':'Vila Voltagem',width/2,height*.47,min(width/10,height*.13),gold,ink,7);
 txt(world?'Onde se fabricam os minutos':task?'Hora de acertar os ponteiros':'Interior de uma pilha AA',width/2,height*.47+min(width/10,height*.13),min(20,width/23),'white',ink,5,'Nunito');c.globalAlpha=1}
}
function street(){
 let img=plate[world],h=H*(world?1.02:1.04),w=max(W+80,img.naturalWidth?h*img.width/img.height:H*2.4);
 if(img.naturalWidth)c.drawImage(img,-(w-W)*clamp((cam+W/2)/extent,0,1),0,w,h);
 else{c.fillStyle=world?'#216285':'#a463a9';c.fillRect(0,0,W,H)}
 if(world){
 for(let j=0;j<5;j++)gear(wrap(870*j-cam*.26,W+680)-340,80+40*sin(j*10),110+j*13,clock*.09*(j%2?1:-1),.36)
 }else{
 for(let i=0;i<6;i++){
 let sign=i%2===0?-1:1;
 at(wrap(623*i+time*(60+i*7)*sign-cam*.36,W+440)-220,135+42*i+sin(time*1.5+i)*8,.48+i*.043);c.scale(sign,1);
 line([-34,1,-122,1],'#83ffff80',3);circle(0,-8,22,'#64d9de',ink,3,14);rect(-46,-5,88,14,6,i%2?'#d06d96':gold);circle(32,1,4,'#fff8cf',ink,1);rect(-42,8,64,5,2,mint,ink,2);c.restore()
 }}
 for(let j=0;j<44;j++){
 let x=wrap(j*173+time*13-cam*.7,W+50)-25,y=wrap(j*233-clock*(12+j%9),H);
 disc(x,y,1.2+j%3*.5,j%2?'#ffe8a6aa':'#88fceabc')
 }
 at(-cam,ground);
 const start=floor((cam-240)/100)*100,last=cam+W+240;
 for(let x=start;x<last;x+=100){
 if(x%500===0){at(x,-23);rect(-8,-143,16,152,5,'#54466f');rect(-17,-160,34,37,9,world?'#ef6998':'#9d6b81');rect(-12,-157,24,24,6,world?mint:gold);halo(0,-146,53,world?'#57ffde8b':'#ffdc5e94');c.restore()}
 rect(x,-64,102,9,2,'#997d99',ink,2);rect(x,-58,9,56,2,'#675178',ink,2);
 rect(x,-15,102,38,2,world?'#6266a6':'#b0768b');rect(x,11,102,H-ground+11,0,world?'#221c49':'#2a2045',ink,1);
 line([x,-11,x+96,-11],world?'#baa4ff':'#ffc196',4);rect(x,21,99,38,4,world?'#524277':'#64415e',ink,3);
 rect(x+12,32,72,8,3,x%300===0?gold:world?'#7affde':'#c2868d',ink,2);
 rect(x,65,100,13,1,'#101024',ink,1);line([x,68,x+100,68],'#936782',3);
 for(let i=0;i<3;i++)line([x+14+i*24,97,x+i*24+25,118],'#453151',8)
 if(x%400===0){rect(x-15,57,40,73,10,'#483953');circle(x+4,79,10,'#746081');line([x,78,x+9,80],ink,2)}
 }
 for(let i=0;i<8;i++){let x=98+i*432;if(x<cam-150||x>cam+W+150)continue;
 at(x,-16,.83);
 if(world){for(let j=0;j<3;j++){at(38*j,0,.8+.19*sin(j+2*i),.13*sin(i+j));rect(-7,-55,14,58,6,'#92aaa9');circle(0,-58,31,j%2?'#eb66bf':'#9170e0',ink,3,19);disc(-8,-66,5,'#ffddd5');disc(10,-57,4,'#ffbbf4');c.restore()}}
 else{rect(-35,-54,74,57,5,'#876782');rect(-25,-45,54,35,4,'#46385b');for(let k=0;k<3;k++)line([-16,-36+k*8,20,-36+k*8],'#c08a94',3);rect(-26,-68,8,14,2,'#645073');rect(4,-77,11,23,2,'#645073')}
 c.restore()}
 c.restore()
}

function gear(x,y,r,a,op=1){
 at(x,y,r/100,a);c.globalAlpha=op;
 for(let j=0;j<12;j++){c.rotate(T/12);rect(-11,-109,22,26,3,'#aa6a67',ink,4);line([0,-77,0,0],'#9c696a',10)}
 circle(0,0,80,null,ink,29);circle(0,0,80,null,'#c57f64',21);circle(0,0,80,null,'#edb069',4);circle(0,0,22,'#ce8f68',ink,4);circle(0,0,11,ink,ink);c.restore()
}
function shade(x,y,r){circle(x,y,r,'#13082c82',null,0,r*.22)}
function pilot(){
 let {x,y,vx,dir,stride}=hero,step=abs(vx)>8&&y<1?sin(stride):0;
 shade(x,1,32-y*.06);at(x,-y-3-abs(step)*4,1.04);c.scale(dir,1);
 for(let m of [-1,1]){
 let dx=m*10+step*12*m,dy=-8-max(0,m*step)*9-(y>0?8:0);
 line([m*9,-23,dx,dy],ink,12);rect(dx-8,dy-5,20,12,5,'#564466',ink,3)
 }
 if(input.fly&&y<269){for(let j=0;j<2;j++)line([-28,-25,-23,-1+sin(time*54)*11,-14,-25],mint,3,ice)}
 rect(-31,-55,18,37,6,'#557395',ink,4);rect(-30,-47,14,13,4,mint,ink,2);
 rect(-17,-56,35,40,11,'#f49836',ink,4);rect(-16,-32,33,9,3,ink,ink,1);rect(-3,-32,10,9,2,'#a9b5cc',ink,2);
 at(-11,-48,1,.35-step*.73);rect(-8,0,17,22,7,gold);circle(0,21,9,'#453551');c.restore();
 at(0,-71+sin(time*3)*1.7,1,.035*step);
 line([-19,-14,-27,-33],ink,4);circle(-27,-33,5,pink);
 rect(-31,-26,64,51,20,'#ffb13d',ink,5);
 rect(-26,-23,53,34,15,'#ffe990',null,0);rect(-33,-6,12,21,5,'#ee7744');
 rect(-17,-17,52,34,14,'#19385d',ink,4);
 rect(-7,-13,34,6,3,'#397593',null,0);
 for(let m of [1,19])rect(m-2,-5,6,wrap(time,4)<.14?3:13,3,mint,null,0);
 rect(-31,-2,7,9,2,mint,ink,1);
 c.restore();c.restore()
}
function alien(x,y,k,scale=1,walking=0){
 let pal=['#f99bce','#92e491','#a791fa','#57ddc1','#ffa577','#ffe88b'][k%6],z=sin(time*3+k),eye=wrap(time+k,3.4)<.1;
 shade(x,y,27*scale);at(x,y-6,scale);let step=walking?sin(clock*6+k):0;
 for(let i of [-1,1]){let d=i*12+step*6*i;line([i*9,-28,d,-6],ink,6);circle(d,-max(0,i*step*6),9,'#604866',ink,3,5)}
 c.translate(0,z*2);let tall=k%3;
 for(let m of [-1,1]){
 line([m*15,-50,m*27,-35+z*2],ink,7);circle(m*27,-35+z*2,5,pal,ink,2);
 if(k%2){line([m*9,-66,m*17,-89+z*3],ink,4);circle(m*17,-89+z*3,6,pal)}
 }
 rect(-24,-76+tall*6,48,65-tall*6,19,pal,ink,4);rect(-21,-30,42,15,6,k%2?'#6a55ad':'#d95f61',ink,2);
 if(k===0){rect(-28,-84,56,18,9,'#ffdc64');rect(-31,-71,63,8,4,'#f89357');line([-8,-82,-8,-71],ink,2)}
 for(let j of tall===1?[0]:[-10,10]){
 let rad=tall===1?15:10;circle(j,-56+tall*5,rad,'#fffbe5',ink,2,eye?2:rad*1.12);
 if(!eye)disc(j+clamp((hero.x-x)/50,-4,4),-56+tall*5,rad*.46,ink)
 }
 line([-6,-38+tall*5,-1,-36+tall*5,6,-38+tall*5],ink,2.4);c.restore()
}
const fuses=[[900,74],[1280,193],[1690,115]],bellX=[970,1540,2090],bellWord=['Lua','Sol','Estrela'],bellColor=[mint,gold,pink],sequence=[1,0,2],hz=[330,440,555];
const stops=[850,1660,2470],verbs=['Adiantar','Dar folga','Dividir'],prices=['Acordar a tempo · sem folga','Todos de folga · você se atrasa','Meio turno · requer 3 cafés'];
const secret=[[0,394,185],[0,2630,232],[1,1325,229]],scans=[[0,177,'O correio','Extraviamos sua encomenda. Por sorte, era ontem.'],[0,1980,'Fiscal de sonecas','A cada “só mais cinco minutos”, alguém aqui faz hora extra.'],[1,2440,'Guarda do relógio','Aqui o salário é por segundo. A inflação é por milésimo.'],[1,257,'Velha Lua','Os três cafés dão energia para dividir o turno entre os dois mundos.']];
function mark(x,y,label,color=gold,sz=22){
 at(x,y+sin(time*3+x)*4);
 c.font=sz+'px Bangers';let w=c.measureText(label).width+31;
 rect(-w/2,-34,w,35,10,ink,color,2);line([-6,2,0,9,6,2],color,1,color);txt(label,0,-15,sz,color,ink,0);
 c.restore()
}
function cabinet(x,n,lit){
 at(x,-10);shade(0,8,107);
 for(let k of [-1,1]){
 line([k*45,-54,k*78,-36,k*78,-138,k*42,-178],ink,22);
 line([k*45,-54,k*78,-36,k*78,-138,k*42,-178],'#a66e72',13);
 for(let i=0;i<4;i++)rect(k*78-10,-60-21*i,20,8,2,'#826080')
 }
 rect(-66,-210,132,213,19,'#533e6d',ink,5);rect(-59,-205,118,134,18,'#ed9150',ink,4);
 rect(-44,-178,88,88,17,ink);circle(0,-137,32,lit?'#268682':'#422950',ink,3);
 if(lit)halo(0,-135,94,'#73ffdc80');
 if(n===-1){
 for(let j=0;j<3;j++)circle((j-1)*31,-42,9,lock>j?mint:ink);
 line([8,-164,-18,-131,-3,-131,-8,-107,18,-143,3,-143],ink,3,lit?mint:gold)
 }else{
 txt(['+','Z','½'][n],0,-132,40,lit?mint:gold,ink,2,'Nunito');
 line([0,-20,17,-63],ink,12);line([0,-20,17,-63],'#9cbaba',6);circle(17,-63,13,lit?mint:pink)
 }
 rect(-75,-218,150,33,7,ink,'#9c7992');txt(n===-1?'SUBESTAÇÃO':verbs[n],0,-199,24,gold,ink,0);c.restore()
}
function doorway(x){
 at(x,-7);let lit=task===3||task===6;
 shade(0,7,140);gear(0,-133,152,time*(lit?.25:.025));
 circle(0,-132,119,ink,'#251737',12);circle(0,-132,110,lit?'#0e3663':'#37284b','#9b77a2',6);
 if(lit){
 halo(0,-132,180,'#67ffdfbf');
 at(0,-132,1,-time*1.4);
 for(let j=0;j<10;j++){c.rotate(.63);c.beginPath();c.arc(0,0,14+9*j,.5,4.9);finish(null,j%2?ice:mint,j%2?2:5)}
 c.restore()
 }else{txt('Z Z Z',0,-132,37,'#a581a1')}
 for(let i=0;i<12;i++){at(0,-132,1,PI/6*i);circle(0,121,7,lit?gold:'#7a668a');c.restore()}
 rect(-145,-20,290,22,7,'#59456e');c.restore()
}
function station(x,k){
 at(x,-10);let lit=packed.includes(k),col=bellColor[k];
 rect(-66,-17,132,23,7,'#786292');rect(-15,-129,30,125,7,'#c0866a');circle(0,-70,19,lit?mint:ink);
 at(0,-163+sin(time*2+k)*8,1,.08*sin(time*2+k));if(lit||k===sequence[packed.length])halo(0,0,119,col+'c0');
 circle(0,0,61,'#523761',ink,6);circle(0,0,53,lit?col:'#2a163d',col,4);
 if(k===0){disc(0,0,29,col);disc(12,-8,26,'#2a163d')}
 if(k===1){circle(0,0,20,gold);for(let i=0;i<9;i++){c.rotate(T/9);line([0,29,0,36],gold,4)}}
 if(k===2){let v=[];for(let i=0;i<10;i++){let a=i*T/10-PI/2,r=i%2?15:36;v.push(cos(a)*r,sin(a)*r)}line(v,ink,3,pink)}
 c.restore();txt(bellWord[k],0,-44,24,col);c.restore()
}
function fuse(x,y,k){
 at(x,-y+sin(time*3+k)*7,1,.18*sin(time*4));halo(0,0,58,'#ffdc5ebf');
 rect(-12,-23,24,46,6,'#264669',ink,3);rect(-7,-18,14,36,3,mint,ink,1);
 rect(-15,-23,30,10,4,gold);rect(-15,13,30,10,4,gold);line([2,-10,-4,1,3,0,-1,10],ink,3);c.restore()
}
function coffee(x,y){
 at(x,-y+sin(time*2+x)*6);halo(0,0,39,'#ff84adaa');circle(13,-1,9,ink,pink,3);rect(-15,-15,30,34,6,'#ffcee3');rect(-15,-7,30,20,1,pink,ink,2);rect(-18,-19,36,8,4,ice);txt('C',0,4,15,ink,ink,0);c.restore()
}
function pin(){
 if(task===0)return 595;
 if(task===1){let remain=fuses.filter((_,j)=>!found.includes(j));return remain.length?remain.reduce((a,b)=>abs(a[0]-hero.x)<abs(b[0]-hero.x)?a:b)[0]:2180}
 if(task===2)return 2180;if(task===3||task===6)return 2940;if(task===4)return 565;
 if(task===5)return bellX[sequence[packed.length]];
 return stops.reduce((a,b)=>abs(a-hero.x)<abs(b-hero.x)?a:b)
}
function drawScene(){
 street();at(-cam,ground);
 for(let k=0;k<10;k++){
 let x=wrap(k*443+clock*(k%2?42:-33),extent);
 if(x>cam-60&&x<cam+W+60 ){c.globalAlpha=.80;alien(x,-17,k+1,.56+(k%3)*.09,1);c.globalAlpha=1}
 }
 scans.forEach(([p,x,name],j)=>{if(world===p){let sx=offsetNpc(x);alien(sx,-5,j+2,1.05);if(abs(hero.x-x)<220)mark(sx,-121,'...',ice)}});
 if(!world){
 alien(offsetNpc(595),-3,0,1.21);mark(offsetNpc(595),-135,task===0?'!  Nara':'Nara',task===0?gold:ice);
 if(task<7){
 cabinet(2180,-1,task>=3);
 if(task===1)fuses.forEach(([x,y],k)=>{if(!found.includes(k))fuse(x,y,k)});
 if(task===2){
 at(clamp(2180,cam+130,cam+W-130),-290);rect(-125,-26,250,52,14,ink,ice,3);rect(-32,-19,64,38,7,mint,null,0);rect(sin(meter)*109-5,-23,10,46,3,gold,ink,3);c.restore()
 }
 }else stops.forEach((x,k)=>{cabinet(x,k,choice===k);mark(x,-262,verbs[k],k===2&&bonus.length<3?ice:gold)});
 }else{
 alien(offsetNpc(565),-3,5,1.47);mark(offsetNpc(565),-147,task===4?'!  Tito':'Tito',task===4?gold:mint);
 bellX.forEach(station);
 }
 if(task!==7){doorway(2940);mark(2940,-317,world?'Voltagem':'Minutéria',task===3||task===6?gold:ice)}
 secret.forEach(([w,x,y],k)=>{if(w===world&&!bonus.includes(k))coffee(x,y)});
 if(task===7&&bonus.length<3){coffee(2920,132);mark(2920,-182,'Café grátis',pink)}
 for(let s of sparks)disc(s.x,s.y,max(1,s.t*6),s.color);
 pilot();c.restore();
 let side=pin()-cam;
 if(side<26||side>W-26){
 let left=side<26;
 at(left?32:W-32,ground-151+sin(time*3)*7);if(left)c.scale(-1,1);
 circle(0,0,23,'#190e33e0',gold,2);line([-5,-9,6,0,-5,9],gold,5);c.restore()
 }
 if(drag>0){
 c.fillStyle='rgba(105,232,255,'+min(.16,drag*.1)+')';c.fillRect(0,0,W,H);
 for(let j=0;j<9;j++){let y=wrap(175*j+time*352,H);line([0,y,W,y-39],'#a7eeff45',2)}
 }
 if(task===7){
 let ri=stops.findIndex(x=>abs(x-hero.x)<125);
 if(ri>=0)mark(clamp(hero.x-cam,min(154,W/2),max(W-154,W/2)),ground-169,prices[ri],ice,18)
 }
}
let showLine=0;
function say(s,t,sec=5){$('speaker').textContent=s;$('speech').textContent=t;$('line').hidden=false;showLine=sec}
function muteLine(){showLine=0;$('line').hidden=true}
function near(x,r=108){return abs(hero.x-x)<r&&hero.y<112}
function action(){
 if(!world&&near(595))return ['Nara','Conversar'];
 if(world&&near(565))return ['Tito','Conversar'];
 if(task===2&&near(2180,150))return ['charge','Travar no verde'];
 if(near(2940,135)&&task!==7)return ['gate',task===3?'Entrar no relógio':task===6?'Voltar à cidade':'Examinar'];
 if(world&&task===5){let k=bellX.findIndex(x=>near(x,125));if(k>=0)return ['bell','Tocar '+bellWord[k],k]}
 if(task===7){let k=stops.findIndex(x=>near(x,125));if(k>=0)return ['lever',verbs[k],k]}
 let npc=scans.find(([w,x])=>world===w&&near(x));if(npc)return ['talk','Conversar',npc];
 if(!world&&task!==7&&near(2180))return ['power','Examinar'];
 return null
}
function change(n){task=n;updateHUD();save()}
function updateHUD(){
 $('place').textContent=world?'Minutéria':'Vila Voltagem';
 $('mission').textContent=['Procure Nara, a mecânica','Pegue os fusíveis · '+found.length+'/3','Trave o ponteiro no verde · '+lock+'/3','Entre no relógio à direita','Encontre Tito, o vigia','Toque os sinos · '+packed.length+'/3','Volte pelo relógio à direita','Puxe uma alavanca na cidade'][task];
 $('tracker').textContent='Café '+bonus.length+'/3';
}
function interact(){
 if(scene!=='city'||focused)return;
 let a=action();if(!a)return;
 let [kind,label,k]=a;aim=null;
 sound(320,.15,.06,600);
 if(kind==='Nara'){
 if(!task){change(1);say('Nara','Seu despertador parou. Os minutos entraram em greve! Pegue três fusíveis. Segure o foguete para voar.',7)}
 else say('Nara',task===7?'A primeira alavanca adianta o relógio. A segunda dá folga. A terceira divide a carga.':'A fábrica fica à direita. Eu iria junto, mas hoje é meu ontem de folga.');
 }else if(kind==='power')say('Subestação',task===3?'Carga completa. O relógio está aberto.':'Sem fusíveis. A garantia expirou amanhã.');
 else if(kind==='talk')say(k[2],k[3]);
 else if(kind==='charge'){
 if(abs(sin(meter))<.30){lock++;burst(2180,-178,gold);fx(300+lock*90);meter=PI*.51;updateHUD();
 if(lock===3){change(3);say('Nara','Abriu! Entre no relógio. Se vir meu intervalo de almoço, mande lembranças.')}save()}
 else{sound(148,.28,.12,72);say('','Quase! Toque quando a agulha passar pelo verde.',1.7)}
 }else if(kind==='gate'){
 if(task===3||task===6){travel(task===3?1:0,task===3?4:7)}
 else say('Relógio',world?'Três sinos guardam a saída.':'Sem energia. Parece que até o tempo bate ponto.')
 }else if(kind==='Tito'){
 if(task===4){change(5);sing=1;say('Tito','Cada soneca sua nos custa cinco minutos de vida. Toque o fim do turno. Sol, Lua, Estrela. Nessa ordem!',7)}
 else say('Tito',task===6?'A saída está aberta. Agora depende de você.':'Primeiro o Sol. Depois a Lua. Por último, a Estrela.')
 }else if(kind==='bell'){
 sound(hz[k],1,.22,hz[k]);burst(bellX[k],-165,bellColor[k]);
 if(k===sequence[packed.length]){
 clockWave(bellX[k]);packed.push(k);updateHUD();save();
 if(packed.length===3){change(6);fx(550);say('Tito','Fim de expediente! Volte à cidade e decida quem vai pagar pelas suas sonecas.',6)}
 else say('Tito',packed.length===1?'Viu o tempo andar para trás? Agora a Lua, à esquerda.':'Falta a Estrela, à direita.',3.6)
 }else{say('Tito','Ouviu? O próximo é '+bellWord[sequence[packed.length]]+'.',2.8);sound(98,.27,.12,55,'triangle')}
 }else if(kind==='lever'){
 if(k===2&&bonus.length<3){say('Cafeteira','Falta café. Vá até a xícara à direita e salte uma vez por dose.');return}
 choice=k;finishStory(k)
 }
}
function collect(){
 if(task===1)fuses.forEach(([x,y],j)=>{
 if(!found.includes(j)&&abs(x-hero.x)<50&&abs(y-hero.y-57)<64){
 found.push(j);burst(x,-y,gold);fx(330+j*85);updateHUD();save();
 if(found.length===3){change(2);say('Nara','Vá à subestação. Trave a agulha na faixa verde três vezes.',4)}
 else if(found.length===1)say('','Segure o foguete e uma seta para pegar altura.',3.7)
 }});
 secret.forEach(([w,x,y],k)=>{
 if(!bonus.includes(k)&&world===w&&abs(x-hero.x)<46&&abs(y-hero.y-55)<59)getCoffee(k,x,y)
 });
 if(task===7&&bonus.length<3&&abs(hero.x-2920)<51&&hero.y>50&&!heard){getCoffee([0,1,2].find(k=>!bonus.includes(k)),2920,132);heard=true}
 if(hero.y<1)heard=false
}
function getCoffee(k,x,y){bonus.push(k);burst(x,-y,pink);fx(620);updateHUD();save();say('Café interdimensional',bonus.length===3?'Três doses! Agora dá para dividir a carga.':'Guarde três doses para abrir o final alternativo.',3.5)}
function controls(){
 let a=action();$('use').hidden=!a;
 if(a&&$('use').textContent!==a[1])$('use').textContent=a[1]
}
function resetKeys(){input={};aim=null;document.querySelectorAll('.down').forEach(el=>el.classList.remove('down'))}
function update(dt){
 if(showLine>0){showLine-=dt;if(showLine<=0)muteLine()}
 drag=max(0,drag-dt);clock+=dt*(drag>0?-1.55:1);
 let dx=(input.right?1:0)-(input.left?1:0);
 if(dx)aim=null;
 if(aim!==null){
 if(abs(aim-hero.x)>10)dx=Math.sign(aim-hero.x);
 else{aim=null;hero.vx=0;if(auto&&hero.y<100&&action()&&action()[0]!=='lever'&&action()[0]!=='charge')interact()}
 }
 if(dx)hero.dir=dx;hero.vx=lerp(hero.vx,dx*315,min(1,dt*14));
 hero.x=clamp(hero.x+hero.vx*dt,62,extent-62);hero.stride+=abs(hero.vx)*dt/24;
 let was=hero.y;
 hero.vy=clamp(hero.vy+dt*(input.fly?1510:-1550),-590,410);
 hero.y=clamp(hero.y+dt*hero.vy,0,268);
 if(!hero.y||hero.y===268)hero.vy=0;
 if(was>1&&hero.y===0){sound(108,.14,.06,54);burst(hero.x,3,'#fba46e',4)}
 if(input.fly&&time>hold){sound(124,.16,.026,80,'triangle');hold=time+.10}
 cam=lerp(cam,hero.x-W/2,min(1,dt*7));
 meter+=dt*(1.71+lock*.33);
 if(task===5&&sing>0){sing-=dt;if(sing<=0){sequence.forEach((v,i)=>sound(hz[v],.82,.13,hz[v],'sine',i*.46))}}
 sparks=sparks.filter(s=>{s.t-=dt;s.x+=s.u*dt;s.y+=s.v*dt;s.v+=630*dt;return s.t>0});
 collect();controls();
 if(time>lastSave+2){save();lastSave=time}
 if(time>ambient){ambient=time+3+Math.random()*3;sound(world?195:83,2,.025,world?260:68);if(Math.random()<.75)sound(world?510:320,1.4,.018,world?497:103,'sine',.3)}
}
function visible(next){
 scene=next;sceneStart=performance.now();$('cover').hidden=scene!=='home';$('playUI').hidden=scene!=='city';$('ending').hidden=scene!=='end';$('skip').hidden=scene!=='travel';$('pause').hidden=scene!=='city';$('tools').hidden=scene==='end'||scene==='travel'||scene==='outro';resetKeys();muteLine()
}
function travel(n,next){
 world=n;task=next;phase=0;visible('travel');sound(80,1.9,.115,950,'triangle');sound(705,2,.04,40,'sine',1.24)
}
function land(x=316,fromSave=false){
 if(scene==='city')return;
 visible('city');hero.x=x;hero.vx=0;hero.vy=0;hero.y=fromSave?0:233;hero.dir=1;cam=hero.x-W/2;sparks=[];
 burst(x,-105);fx(330);updateHUD();save();
 if(fromSave)say('','Partida retomada.',1.6);
 else if(!task)say('',(pin()-cam>W-26?'Toque na seta dourada ou caminhe até Nara. Chegue perto para conversar.':'Toque em Nara ou caminhe até ela para conversar.'),5);
 else if(task===4)say('','Dentro do relógio, até o silêncio faz tique-taque.',4);
 else if(task===7)say('Nara','Há três alavancas à direita. Escolha entre adiantar o tempo, dar folga ou dividir o turno.',6)
}
const finals=[
 ['Pontual demais','Você acorda às 7h em ponto. Em Voltagem, a terça-feira dura onze segundos. Nara usa dez deles para pedir demissão.','O sindicato acaba de colocar você no modo soneca.'],
 ['Hoje é feriado','A cidade desliga as máquinas e vê o primeiro pôr do sol em séculos. Você chega atrasado. Pela primeira vez, tem uma desculpa de 8 bilhões de testemunhas.','Seu despertador agora só funciona com hora marcada.'],
 ['Café para dois mundos','Os habitantes usam o calor do seu café para manter o relógio em dia. Você acorda na hora certa. Eles ganham a tarde livre.','Na manhã seguinte, uma xícara minúscula aparece ao lado da sua.']
];
function finishStory(k){
 if(!done.includes(k))done.push(k);save();visible('outro');phase=0;burst(hero.x,-146,gold,66);fx([320,260,521][k]);
 $('tag').textContent='Final '+(k+1)+' de 3 · '+done.length+' descoberto'+(done.length===1?'':'s');
 $('fin').textContent=finals[k][0];$('epilogue').textContent=finals[k][1];$('receipt').textContent=finals[k][2]
}
function outro(){
 let p=clamp(phase/3.8,0,1);at(W/2,ground-162,1+p*.45);c.translate(-W/2,-ground+162);
 drawScene();c.restore();
 if(choice===1){c.fillStyle='rgba(11,6,57,'+p*.65+')';c.fillRect(0,0,W,H)}
 if(choice===0){c.fillStyle='rgba(237,59,68,'+p*.27+')';c.fillRect(0,0,W,H)}
 if(p>.12){
 let zoom=smooth(min(1,(p-.12)*3));
 at(W/2,H*.38,zoom*min(1,W/500));
 rect(-177,-83,354,166,23,'#ffae5f',ink,9);rect(-153,-60,306,120,12,ink,ink,4);
 txt(choice===1?'13:47':'07:00',0,0,78,choice===0?pink:mint,ink,2,'Nunito');
 line([-105,-85,-117,-105,-145,-105],ink,9);line([105,-85,117,-105,145,-105],ink,9);
 if(choice===2){coffee(125,-108);coffee(-125,-108)}
 if(choice===0){line([-190,-40,-208,-65,-192,-67,-214,-92],gold,8);line([190,-40,208,-65,192,-67,214,-92],gold,8)}
 if(choice===1)txt('Z z z',85,-116,52,ice);
 c.restore();
 }
 if(p===1)visible('end')
}
function begin(fresh=false){
 const record=read();choice=-1;drag=0;found=[];packed=[];lock=0;bonus=[];done=record?.done||[];heard=false;meter=.55;
 if(!fresh&&record&&record.task>=0&&record.task<=7){
 ({world,task,found,bonus,packed,lock}=record);
 land(record.x,true)
 }else{travel(0,0)}
}
function menu(){
 save();visible('home');
 const resume=read();$('start').querySelector('span').textContent=resume?'Continuar viagem':'Entrar na pilha';$('restart').hidden=!resume
}
function pause(guide=false,reset=false){
 if(focused||!['home','city'].includes(scene))return;
 resetKeys();save();focused=true;
 $('title').textContent=reset?'Recomeçar?':guide?'Como jogar':'Um minuto...';
 $('info').textContent=reset?'Você volta à entrada da pilha. Os finais já descobertos continuam registrados.':
 'Ande pelas setas ou toque no cenário. Segure o foguete para voar. Combine voo e direção para pegar os objetos no alto.\n\nAproxime-se dos habitantes e das máquinas para interagir. Procure as três doses de café.\n\nNo teclado, use A/D ou ←/→, espaço para voar, E para agir e Esc para pausar.';
 $('close').textContent=reset?'Recomeçar':guide?'Entendi':'Continuar';$('home').hidden=guide;$('home').textContent=reset?'Cancelar':'Voltar ao início';
 $('close').onclick=()=>{$('modal').close();if(reset)begin(true)};
 $('home').onclick=()=>{$('modal').close();if(!reset)menu()};
 $('modal').showModal()
}
$('modal').onclose=()=>{focused=false;old=performance.now()};
$('guide').onclick=()=>pause(true);$('pause').onclick=()=>pause();
$('start').onclick=$('cell').onclick=()=>begin();$('restart').onclick=()=>pause(false,true);
$('skip').onclick=()=>land();$('use').onclick=interact;$('sound').onclick=soundToggle;
$('again').onclick=()=>{choice=-1;land(hero.x,true);say('','As três alavancas estão disponíveis para uma nova tentativa.',3)};
$('home2').onclick=menu;
if(!document.fullscreenEnabled)$('full').hidden=true;
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').hidden=true}};
document.addEventListener('fullscreenchange',()=>{resize();$('full').title=document.fullscreenElement?'Sair da tela cheia':'Tela cheia';$('full').setAttribute('aria-label',$('full').title)});
for(let name of ['left','right','fly']){
 let el=$(name);
 el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);input[name]=true;el.classList.add('down')};
 el.onpointerup=el.onlostpointercapture=el.onpointercancel=()=>{input[name]=false;el.classList.remove('down')}
}
canvas.onpointerdown=e=>{
 if(scene!=='city'||focused)return;
 let x=e.clientX/unit+cam;
 let side=pin()-cam;
 if((side<26||side>W-26)&&abs(e.clientY/unit-(ground-151))<57&&abs(e.clientX/unit-(side<26?32:W-32))<59){
 aim=pin()+(task===1?0:side<26?74:-74);auto=false;return
 }
 if(task===2&&near(2180,150)&&abs(e.clientY/unit-(ground-290))<60){interact();return}
 for(let pos of (world?[565,257,2440]:[595,177,1980])){
 if(abs(x-offsetNpc(pos))<38&&abs(e.clientY/unit-(ground-66))<98){aim=pos+(hero.x>pos?73:-73);auto=true;return}
 }
 if(abs(x-hero.x)<44&&action()){interact();return}
 aim=clamp(x,62,extent-62);auto=true;
 burst(aim,-10,mint,5)
};
const keys={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'fly',ArrowUp:'fly',KeyW:'fly'};
addEventListener('keydown',e=>{
 if(focused)return;
 if(scene==='travel'&&['Escape','Enter','Space'].includes(e.code)){e.preventDefault();land();return}
 if(scene!=='city')return;
 if(e.code==='Escape'){pause();return}
 if(keys[e.code]){e.preventDefault();input[keys[e.code]]=true}
 if((e.code==='KeyE'||e.code==='Enter')&&!e.repeat&&!(e.code==='Enter'&&document.activeElement?.tagName==='BUTTON')){e.preventDefault();interact()}
});
addEventListener('keyup',e=>{if(keys[e.code])input[keys[e.code]]=false});
addEventListener('blur',resetKeys);document.addEventListener('visibilitychange',()=>{if(document.hidden){save();resetKeys();if(audio)audio.suspend()}else{old=performance.now();if(audio&&!muted)audio.resume()}});
addEventListener('pagehide',save);
function draw(now){
 let dt=clamp((now-old)/1000||0,0,.18);old=now;
 if(!focused){
 time+=dt;c.setTransform(dpr,0,0,dpr,0,0);c.lineCap=c.lineJoin='round';c.clearRect(0,0,width,height);
 if(scene==='home')starfield();
 else if(scene==='travel'){
 phase=(performance.now()-sceneStart)*.001*(low?6:1);if(phase>=3.8){land();c.scale(unit,unit);drawScene()}else voyage()
 }else{
 c.scale(unit,unit);
 if(scene==='city'){let n=max(1,Math.ceil(dt*40));for(let i=0;i<n;i++)update(dt/n);drawScene()}
 else if(scene==='outro'){phase=(performance.now()-sceneStart)*.001*(low?2.8:1);outro()}
 else drawScene()
 }
 }
 requestAnimationFrame(draw)
}
menu();requestAnimationFrame(draw)
