// Seven light plots. Render only the active scene and its predecessor during a cut.
(() => {
 const host=document.getElementById("setting");
 if(!host)return;
 const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d");
 if(!ctx)return;
 canvas.className="atmosphere"; host.append(canvas);
 const reduce=matchMedia("(prefers-reduced-motion: reduce)");
 let seed=44781;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const dots=Array.from({length:540},()=>Array.from({length:6},rand));
 const {sin,cos,PI,pow}=Math, turn=2*PI;
 const ice="120,206,255",sun="255,181,98",jade="60,227,203",sky="57,108,240",lilac="175,137,251";
 const rgb=(c,a)=>"rgba("+c+","+a+")";
 const textures=new Map();
 function halo(x,y,r,c,a,ry=r,lens=false){
   const id=c+lens;
   if(!textures.has(id)){
     const tile=document.createElement("canvas");tile.width=tile.height=176;
     const g=tile.getContext("2d"),l=g.createRadialGradient(88,88,0,88,88,88);
     const stops=lens?[[0,.4],[.73,.56],[.82,.84],[.94,.25],[1,0]]:[[0,1],[.12,.65],[.38,.23],[.7,.048],[1,0]];
     for(const [d,k] of stops)l.addColorStop(d,rgb(c,k));
     g.fillStyle=l;g.fillRect(0,0,176,176);textures.set(id,tile);
   }
   ctx.globalAlpha=Math.min(1,Math.max(0,a));ctx.drawImage(textures.get(id),x-r,y-ry,2*r,2*ry);
 }
 function beam(x,y,angle,w,len,c,a) {
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=a;
   const g=ctx.createLinearGradient(0,0,0,len);g.addColorStop(0,rgb(c,.92));g.addColorStop(.37,rgb(c,.31));g.addColorStop(1,rgb(c,0));
   ctx.fillStyle=g;
   for(let i=0;i<9;i++){
     const r=w*(.44+.17*i);
     ctx.beginPath();ctx.moveTo(-2,0);ctx.lineTo(-r,len);ctx.lineTo(r,len);ctx.lineTo(2,0);ctx.fill();
   }
   ctx.restore();
 }
 function lamp(x,y,r,c,a){
   halo(x,y,6*r,c,.56*a);halo(x,y,r,c,a,r*.8,true);halo(x,y,r*.7,"255,253,234",a);
 }
 // Defocused venue lights and the shallow arc of a distant balcony.
 function floor(t,side,level,c,amp){
   for(let i=0;i<260;i++){
     const [a,b,k,d,e,f]=dots[i];
     const x=side+(a-.5)*990+Math.sin(t*.33+f*8)*d*14;
     const y=level+(b-.5)*(.13+d)*180-(x-side)**2*.00027+10*sin(t*.28+e*9);
     const r=1.4+pow(k,3)*34;
     const power=amp*(.14+.65*e)*(.7+.3*sin(t*(.32+d)+a*109));
     halo(x,y,r,f>.56?c:sun,power,r,true);
     if(i%17===0)lamp(x,y,3,c,power);
   }
 }
 function fibres(t,mirror,c,d,amp,mode){
   ctx.save();
   if(mirror){ctx.translate(1600,0);ctx.scale(-1,1)}
   const grad=ctx.createLinearGradient(0,0,1600,0);
   for(const [f,col,a] of [[0,c,.12],[.35,c,.36],[.66,d,.91],[.8,c,.97],[1,d,.92]])grad.addColorStop(f,rgb(col,a));
   ctx.strokeStyle=grad;
   const phase=t*.44;
   for(let i=0;i<64;i++){
     const k=i/63;
     ctx.globalAlpha=amp*(.24+.7*pow(cos(k*11+phase),4));
     ctx.lineWidth=i%11===0?1.65:.74;
     const u=sin(phase+2.1*k),v=cos(.7*phase+1.8*k);
     ctx.beginPath();
     if(mode===0){
       ctx.moveTo(-70,917+80*k);
       ctx.bezierCurveTo(430,595+u*129,780,1190-k*460,1160,460+v*146+k*162);
       ctx.bezierCurveTo(1340,200+u*190,1530,190+425*k+u*110,1730,255+k*339);
     }else{
       ctx.moveTo(-100,570+300*k+v*90);
       ctx.bezierCurveTo(380,1240-180*k,610,621+113*u,1020,809+87*k+u*75);
       ctx.bezierCurveTo(1280,903+u*155,1440,520+v*300,1700,810-205*k);
     }
     ctx.stroke()
   }
   ctx.restore()
 }
 // Three softly folded edges. Their origin follows the object or the chart margin.
 const lighting = {
   opening:[1560,480,800,790,0], dial:[328,553,405,405,.42],
   vault:[1070,1490,1260,725,-.16], trace:[250,-675,1080,915,.08],
   fork:[400,495,790,440,.26], show:[460,610,510,540,-.6],
   encore:[1420,140,635,718,-.8]
 };
 function daylight(key,t,fade){
   const [x,y,w,h,angle]=lighting[key]||lighting.opening;
   const cool=document.documentElement.dataset.palette==="silver";
   const shade=cool?"69,97,134":"99,85,58";
   const chart=key==="vault"||key==="trace";
   ctx.save();
   ctx.globalCompositeOperation="source-over";
   ctx.globalAlpha=fade*(chart?.56:1);
   ctx.translate(x+36*sin(t*.34),y+31*cos(t*.32));
   ctx.rotate(angle+.055*sin(t*.41));
   ctx.scale(w,h);
   const fill=(g)=>{ctx.fillStyle=g;ctx.fillRect(-6,-6,12,12)};
   const nx=key==="opening"?-.46:.05;
   const pool=ctx.createRadialGradient(nx,.21,0,nx,.21,1.2);
   pool.addColorStop(0,rgb(shade,.17));pool.addColorStop(1,rgb(shade,0));fill(pool);
   for(let i=0;i<3;i++){
     const r=1-i*(.083+.009*sin(.52*t));
     const band=ctx.createRadialGradient(0,0,r-.145,0,0,r+.1);
     band.addColorStop(0,rgb(shade,0));
     band.addColorStop(.586,rgb(shade,.052-i*.012));
     band.addColorStop(.594,"rgba(255,255,255,.32)");
     band.addColorStop(1,"rgba(255,255,255,0)");fill(band)
   }
   const sweep=ctx.createLinearGradient(-1.2+sin(t*.49)*.43,0,.68+sin(t*.49)*.43,.68);
   sweep.addColorStop(0,"rgba(255,255,255,0)");
   sweep.addColorStop(.6,"rgba(255,255,255,.5)");
   sweep.addColorStop(1,"rgba(255,255,255,0)");fill(sweep);
   ctx.restore()
 }
 function draw(plot,t,fade) {
   if(document.documentElement.dataset.theme==="light") return daylight(plot,t,fade);
   if(fade<=0)return;
   const chart=plot==="vault"||plot==="trace";
   ctx.globalCompositeOperation="lighter";
   let col=ice;
   if(plot==="opening"){
     halo(1190,480,630,jade,.27*fade);halo(1500,170,520,sun,.31*fade);
     for(let i=0;i<5;i++)beam(1660,-110,.55+.1*i+.17*sin(t*.43+i*.34),94,1320,i===1?sun:ice,.019*fade);
     floor(t,1350,645,ice,.68*fade);fibres(t,false,ice,sun,.48*fade,0);
   }else if(plot==="dial"){
     col=sun;
     halo(274,620,650,sun,.26*fade);halo(40,440,432,jade,.18*fade);
     ctx.save();ctx.translate(380,573);ctx.rotate(.082*t);
     for(let i=0;i<12;i++){
       const rad=290+i*12+sin(i*37)*4;
       ctx.beginPath();ctx.arc(0,0,rad,i*3.1,i*3.1+3.8+.8*sin(t*.37+i));
       ctx.globalAlpha=.18*fade;ctx.strokeStyle=rgb(i%3?sun:ice,.84);ctx.lineWidth=i%5===0?3:1;ctx.stroke()
     }
     ctx.fillStyle=rgb(sun,.84);ctx.globalAlpha=.44*fade;
     for(let j=0;j<160;j++){ctx.rotate(turn/160);ctx.fillRect(331,0,j%5?9:23,j%5?1:2)}
     ctx.restore();floor(t,-210,560,sun,.49*fade)
   }else if(plot==="vault"){
     col=lilac;
     halo(1490,690,490,lilac,.17*fade);
     for(let i=0;i<6;i++)beam(1560-i*77,-20,-.13+.12*sin(t*.31+i),62,630,i%2?lilac:sky,.012*fade)
     fibres(t,false,lilac,ice,.21*fade,1)
   }else if(plot==="show"){
     col=jade;
     halo(330,540,690,sky,.31*fade);halo(20,650,500,sun,.29*fade);
     for(let i=0;i<9;i++){
       const x=178+54*i,y=562+14*cos(i*.54);
       const color=i%3?ice:sun;
       beam(x,y,PI+(i-4)*.19+.29*sin(t*.58+i*.48),57,760,color,.041*fade);
       lamp(x,y,6,color,.8*fade)
     }
     floor(t,344,790,jade,.61*fade);
     for(let i=0;i<212;i++){
       const [a,b,c,d,e]=dots[i]; const x=a*950-205,y=762+170*b+sin(t*.62+c*5)*6;
       const r=6+14*d;
       ctx.fillStyle='#030611';ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.9*fade;
       ctx.beginPath();ctx.arc(x,y,r,0,turn);ctx.fill();ctx.beginPath();ctx.ellipse(x,y+3*r,r*2,2.5*r,0,0,turn);ctx.fill();
       ctx.globalCompositeOperation='lighter';
       if(e>.79)lamp(x+24,y-13,2+c*4,e>.9?ice:sun,.7*fade)
     }
   }else if(plot==="fork"){
     halo(360,490,570,jade,.23*fade);
     for(const direction of [-1,1]){
       const color=direction===1?sun:ice;
       halo(790,485+direction*245,390,color,.19*fade);
       for(let i=0;i<23;i++){
         const offset=3*i, y=490+direction*(224+offset);
         const pulse=560+(t*97+i*6)%1620;
         const light=ctx.createLinearGradient(pulse-495,0,pulse+130,0);
         light.addColorStop(0,rgb(color,.07));light.addColorStop(.8,rgb(color,.55));light.addColorStop(1,rgb(color,.07));
         ctx.strokeStyle=light;ctx.lineWidth=i%7===0?2:.85;ctx.globalAlpha=.62*fade;
         ctx.beginPath();ctx.moveTo(301,485);
         ctx.bezierCurveTo(605,490,500,y,835,y);
         ctx.bezierCurveTo(1150,y,1430,y-45*direction,1650,y-90*direction);
         ctx.stroke()
       }
     }
   }else if(plot==="trace"){
     col=jade;
     halo(1335,150,480,jade,.16*fade);halo(150,922,430,ice,.25*fade);
     for(let i=0;i<54;i++){
       const [a,b,k,d]=dots[i];
       const x=((a+t*.019*(1+k))%1)*1800-100,y=(b>.5?992:238)-x*.148+96*d;
       const g=ctx.createLinearGradient(x-235,y,x,y);g.addColorStop(0,rgb(jade,0));g.addColorStop(1,rgb(i%4?jade:ice,.47));
       ctx.globalAlpha=fade*.39;ctx.strokeStyle=g;ctx.lineWidth=.8+1.7*k;
       ctx.beginPath();ctx.moveTo(x-235,y+35);ctx.lineTo(x,y);ctx.stroke()
     }
   }else{
     col=sun;
     halo(1305,455,690,sun,.41*fade);halo(1240,643,430,jade,.28*fade);
     floor(t,1505,389,sun,.58*fade);
     fibres(t,false,sun,jade,.39*fade,1);
     for(let i=0;i<5;i++)beam(1320+i*80,880,PI-.19-.13*i+.18*sin(t*.33+i*.2),112,1160,sun,.014*fade)
   }
   for(let i=0;i<300;i++){
     const [a,b,k,d,e,f]=dots[i];
     const y=1000*((b+1-(t*(.002+.011*d))%1)%1);
     const x=a*1600+22*cos(.47*t+b*17);
     const r=.45+pow(k,6)*2.3;
     ctx.globalAlpha=(.12+.32*sin(f*30+t*.64)**2)*fade*(chart?.41:1);
     ctx.fillStyle=rgb(e>.5?col:sun,.96);ctx.beginPath();ctx.arc(x,y,r,0,turn);ctx.fill()
   }
 }
 const order=['opening','dial','vault','show','trace','encore','fork'];
 let plot,old,since=0,now=0,last=0,raf=0,paused=false;
 const button=document.getElementById('motion');
 function paint(){
   const mix=reduce.matches||paused?1:Math.min(1,(now-since)/1.16);
   ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,1600,1000);
   if(old&&mix<1)draw(old,now,1-mix);
   draw(plot,now,old?mix:1)
 }
 function tick(stamp){
   if(stamp-last>40){
     const step=Math.min(90,stamp-last);last=stamp;now+=step/1000;paint()
   }
   raf=requestAnimationFrame(tick)
 }
 function sync(){
   cancelAnimationFrame(raf);raf=0;
   const stop=paused||reduce.matches;
   if(stop)old=null;
   host.dataset.still=String(stop);
   if(button){button.disabled=reduce.matches;button.setAttribute("aria-pressed",String(stop));button.title=stop?"배경 움직임 켜기":"배경 움직임 멈추기";button.setAttribute("aria-label",button.title)}
   if(!document.hidden&&plot){paint();if(!stop)raf=requestAnimationFrame(tick)}
 }
 function size(){
   canvas.width=Math.min(1600,Math.max(820,Math.floor(innerWidth*1.1)));canvas.height=Math.round(canvas.width*.625);
   ctx.setTransform(canvas.width/1600,0,0,canvas.height/1000,0,0);paint()
 }
 window.setBackdrop=(n,name,direct=false)=>{
   const next=order.includes(name)?name:order[n%order.length];
   if(direct||next!==plot){old=direct?null:plot;plot=next;since=now;host.dataset.plot=plot;sync()}
 };
 if(button)button.addEventListener('click',()=>{paused=!paused;sync()});
 window.addEventListener("palettechange",sync);
 document.addEventListener('visibilitychange',sync);reduce.addEventListener('change',sync);
 window.addEventListener('resize',size);size()
})();
// Open the source render without replacing the presentation.
(() => {
 const items=document.querySelectorAll("[data-zoom]");
 if(!items.length)return;
 const d=document.createElement("dialog");
 d.id="detail";d.setAttribute("aria-label","오브제 확대");
 d.innerHTML='<img draggable="false" alt=""><span>그림을 누르면 더 크게 볼 수 있습니다</span><button type="button" autofocus>닫기</button>';
 document.body.append(d);
 const image=d.querySelector("img"), tip=d.querySelector("span");
 function focus(e){
   d.style.setProperty("--ox",100*e.clientX/innerWidth+"%");
   d.style.setProperty("--oy",100*e.clientY/innerHeight+"%")
 }
 function label(){tip.textContent=d.classList.contains("large")?"마우스나 손가락으로 이동 · 눌러서 축소":"그림을 누르면 더 크게 볼 수 있습니다"}
 image.onpointermove=focus;image.onclick=e=>{focus(e);d.classList.toggle("large");label()};
 d.querySelector('button').onclick=()=>d.close();
 d.onkeydown=e=>e.stopPropagation();
 for(const el of items){
   el.tabIndex=0;el.setAttribute("role","button");el.title="크게 보기";
   const open=()=>{const target=el.querySelector("img:not([hidden]):not(.paper)") || document.querySelector("#stage [data-model]:not([hidden]) img:not([hidden])");if(!target)return;
     image.src=target.src;image.alt=el.getAttribute("aria-label")||target.alt;
     d.classList.remove("large");label();d.showModal()};
   el.onclick=open;el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();open()}}
 }
})();
