(()=>{
 const intro=document.getElementById('intro'), video=document.getElementById('intro-video');
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let done=false, fallbackTimer, loadTimer, filmTimer, mode='waiting';
 function clearTimers(){clearTimeout(fallbackTimer);clearTimeout(loadTimer);clearTimeout(filmTimer)}
 function releaseVideo(){video.pause();video.replaceChildren();video.removeAttribute('src');video.load()}
 function finish(){
  if(done)return;
  done=true;clearTimers();
  intro.classList.add('gone');intro.setAttribute('aria-hidden','true');intro.inert=true;
  video.pause();setTimeout(releaseVideo,680);
 }
 function fallback(){
  if(done||mode==='fallback')return;
  const interrupted=mode==='film';
  mode='fallback';clearTimeout(loadTimer);
  if(interrupted){finish();return}
  releaseVideo();
 }
 document.getElementById('intro-skip').addEventListener('click',finish);
 document.addEventListener('keydown',e=>{if(!done&&e.key==='Escape')finish()});
 motion.addEventListener?.('change',e=>{if(e.matches)finish()});
 if(motion.matches){finish();return}
 fallbackTimer=setTimeout(finish,3800);
 const network=navigator.connection;
 if(network?.saveData||/(^|-)2g$/.test(network?.effectiveType||''))return;
 loadTimer=setTimeout(fallback,1400);
 video.addEventListener('playing',()=>{
  if(done||mode!=='waiting')return;
  mode='film';clearTimers();intro.classList.add('is-film');
  filmTimer=setTimeout(finish,4700);
 });
 video.addEventListener('ended',finish);
 video.addEventListener('error',fallback);
 video.muted=true;
 video.preload='auto';
 video.append(document.getElementById('intro-sources').content.cloneNode(true));
 video.play().catch(fallback);
})();
(()=>{
 const c=document.getElementById('ambient'),ctx=c.getContext('2d');if(!ctx)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let w=0,h=0,dpr=1,suspended=false,frameId=0;const stars=Array.from({length:100},(_,i)=>({x:Math.random(),y:Math.random(),r:.35+Math.random()*1.6,s:.12+Math.random()*.46,o:.16+Math.random()*.6,phase:Math.random()*6.28}));
 function resize(){dpr=Math.min(devicePixelRatio||1,1.6);w=innerWidth;h=innerHeight;c.width=w*dpr;c.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)}
 function frame(ms){frameId=0;if(suspended)return;const t=ms*.00026;ctx.clearRect(0,0,w,h);
 const bloom=ctx.createRadialGradient(w*.68,h*.42,5,w*.68,h*.42,w*.64);bloom.addColorStop(0,'#bc594a20');bloom.addColorStop(.55,'#861c3420');bloom.addColorStop(1,'#38122100');ctx.fillStyle=bloom;ctx.fillRect(0,0,w,h);
 ctx.globalCompositeOperation='lighter';
 for(let j=0;j<9;j++){ctx.beginPath();for(let i=0;i<=100;i++){const x=w*i/100,y=h*(.54+.15*Math.sin(i*.052+t*.5+j*.08)+.08*Math.sin(i*.095-t*.65+j*.13))+(j-4)*h*.016; if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.strokeStyle=j%3===0?'#d9ad6a35':'#ae385025';ctx.lineWidth=j%3===0?1.1:.65;ctx.stroke()}
 for(const p of stars){const x=((p.x+t*p.s*.07)%1)*w,y=(p.y+.025*Math.sin(t+p.phase))*h,alpha=p.o*(.65+.35*Math.sin(t*2+p.phase));ctx.fillStyle='rgba(248,204,138,'+alpha.toFixed(3)+')';ctx.beginPath();ctx.arc(x,y,p.r,0,6.283);ctx.fill()}
 ctx.globalCompositeOperation='source-over';if(!reduced)frameId=requestAnimationFrame(frame)}
 resize();addEventListener('resize',()=>{resize();if(reduced)frame(0)});window.addEventListener('campus:viewer',e=>{suspended=e.detail===true;if(suspended&&frameId){cancelAnimationFrame(frameId);frameId=0;}else if(!suspended&&!frameId)frameId=requestAnimationFrame(frame);});frameId=requestAnimationFrame(frame);
})();
