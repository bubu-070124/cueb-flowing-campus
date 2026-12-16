(()=>{
 const c=document.getElementById('ambient'),ctx=c.getContext('2d');if(!ctx)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let w=0,h=0,dpr=1;const stars=Array.from({length:100},(_,i)=>({x:Math.random(),y:Math.random(),r:.35+Math.random()*1.6,s:.12+Math.random()*.46,o:.16+Math.random()*.6,phase:Math.random()*6.28}));
 function resize(){dpr=Math.min(devicePixelRatio||1,1.6);w=innerWidth;h=innerHeight;c.width=w*dpr;c.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)}
 function frame(ms){const t=ms*.00026;ctx.clearRect(0,0,w,h);
 const bloom=ctx.createRadialGradient(w*.68,h*.42,5,w*.68,h*.42,w*.64);bloom.addColorStop(0,'#bc594a20');bloom.addColorStop(.55,'#861c3420');bloom.addColorStop(1,'#38122100');ctx.fillStyle=bloom;ctx.fillRect(0,0,w,h);
 ctx.globalCompositeOperation='lighter';
 for(let j=0;j<9;j++){ctx.beginPath();for(let i=0;i<=100;i++){const x=w*i/100,y=h*(.54+.15*Math.sin(i*.052+t*.5+j*.08)+.08*Math.sin(i*.095-t*.65+j*.13))+(j-4)*h*.016; if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.strokeStyle=j%3===0?'#d9ad6a35':'#ae385025';ctx.lineWidth=j%3===0?1.1:.65;ctx.stroke()}
 for(const p of stars){const x=((p.x+t*p.s*.07)%1)*w,y=(p.y+.025*Math.sin(t+p.phase))*h,alpha=p.o*(.65+.35*Math.sin(t*2+p.phase));ctx.fillStyle='rgba(248,204,138,'+alpha.toFixed(3)+')';ctx.beginPath();ctx.arc(x,y,p.r,0,6.283);ctx.fill()}
 ctx.globalCompositeOperation='source-over';if(!reduced)requestAnimationFrame(frame)}
 resize();addEventListener('resize',()=>{resize();if(reduced)frame(0)});requestAnimationFrame(frame);
 const intro=document.getElementById('intro');let done=false;
 function finish(){if(done)return;done=true;intro.classList.add('gone');intro.setAttribute('aria-hidden','true');intro.inert=true}
 document.getElementById('intro-skip').addEventListener('click',finish);intro.addEventListener('keydown',e=>{if(e.key==='Escape')finish()});if(reduced)finish();else setTimeout(finish,3800)
})();
