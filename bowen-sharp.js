(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  const opener=byId('real-sharp'), dialog=byId('bowen-sharp'), stage=byId('real-stage');
  if (!opener || !dialog || typeof dialog.showModal !== 'function') return;
  const image=byId('bowen-image'), slider=byId('bowen-range'), status=byId('bowen-status'), tiltButton=byId('bowen-tilt');
  const video=byId('real-video'), play=byId('real-play');
  const middle=32, last=64, cache=new Map(), loading=new Map(), unavailable=new Set();
  let target=middle, current=-1, pointers=null, tiltActive=false, tiltSession=0, neutral=null, gyroTimer=0, running=0, showPass=0, resume=false;
  const desktop=matchMedia('(hover: hover) and (pointer: fine)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const url=n=>'./assets/bowen-sharp/'+String(n).padStart(2,'0')+'.webp';
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const say=str=>{status.textContent=str};
  function prefetch(n){
    if(cache.has(n) || loading.has(n) || unavailable.has(n)) return;
    const img=new Image();
    loading.set(n,img);
    const finish=(ok)=>{
      loading.delete(n);
      if(ok) cache.set(n,img); else unavailable.add(n);
      if(!dialog.open)return;
      if(n===middle && !ok && !cache.size) say('三维视角加载失败，可以返回原视频。');
      if(n===middle && ok && !tiltActive) say('可直接拖动，也可以用下方滑条。');
      if(ok || n!==middle) paint();
      pump();
    };
    img.onload=()=>{if(typeof img.decode==='function')img.decode().then(()=>finish(true),()=>finish(true));else finish(true)};
    img.onerror=()=>finish(false);
    img.src=url(n);
  }
  function pump(){
    if(!dialog.open)return;
    const candidates=[middle, Math.round(target), ...Array.from({length:16},(_,i)=>[middle-(i+1)*2,middle+(i+1)*2]).flat(), ...Array.from({length:last+1},(_,i)=>i)];
    for(const n of candidates) {
      if(loading.size>=4) break;
      prefetch(n);
    }
  }
  function paint(){
    if(running || !dialog.open)return;
    running=requestAnimationFrame(()=>{
      running=0;
      if(!dialog.open || !cache.size)return;
      let best=cache.has(current)?current:cache.keys().next().value;
      for(const n of cache.keys()) if(Math.abs(target-n)<Math.abs(target-best))best=n;
      if(current!==best){current=best;image.src=cache.get(best).src;image.dataset.view=String(best)}
    });
  }
  function choose(n){
    target=clamp(n,0,last);slider.value=String(Math.round(target));
    slider.setAttribute('aria-valuetext',Math.abs(target-middle)<1?'正面':(target<middle?'向左 ':'向右 ')+Math.round(Math.abs(target-middle)*100/middle)+'%');
    paint();pump();
  }
  function orient(e){
    if(!dialog.open || !tiltActive || document.hidden || e.gamma===null || !Number.isFinite(e.gamma))return;
    if(neutral===null){neutral=e.gamma;clearTimeout(gyroTimer);say('以当前姿势为正面，左右轻倾手机。');}
    const desired=middle+middle*clamp((e.gamma-neutral)/13,-1,1);
    choose(target+(desired-target)*.38);
  }
  function stopTilt(){
    tiltSession++;tiltActive=false;neutral=null;clearTimeout(gyroTimer);
    window.removeEventListener('deviceorientation',orient);
    tiltButton.textContent='开启手机感应';tiltButton.disabled=false;tiltButton.setAttribute('aria-pressed','false');
  }
  tiltButton.addEventListener('click',async()=>{
    if(tiltActive){stopTilt();say('手机感应已关闭，可继续拖动。');return}
    const session=++tiltSession;
    tiltButton.disabled=true;
    try{
      if(!window.isSecureContext || !window.DeviceOrientationEvent)throw Error();
      if(typeof DeviceOrientationEvent.requestPermission==='function' && await DeviceOrientationEvent.requestPermission()!=='granted')throw Error();
      if(session!==tiltSession || !dialog.open)return;
      tiltActive=true;neutral=null;window.addEventListener('deviceorientation',orient);
      tiltButton.textContent='关闭手机感应';tiltButton.setAttribute('aria-pressed','true');
      say('等待读取手机的方向传感器…');
      gyroTimer=setTimeout(()=>{if(neutral===null){stopTilt();say('没有读到手机方向，仍可左右拖动。')}},2000);
    }catch(_){if(session===tiltSession && dialog.open){stopTilt();say('手机感应不可用，仍可左右拖动。')}}
    finally{if(session===tiltSession)tiltButton.disabled=false}
  });
  slider.addEventListener('input',()=>choose(Number(slider.value)));
  byId('bowen-reset').onclick=()=>{neutral=null;choose(middle)};
  byId('bowen-close').onclick=()=>dialog.close();
  image.addEventListener('pointerdown',e=>{
    if(pointers || !e.isPrimary)return;
    pointers={x:e.clientX,value:target,id:e.pointerId};image.setPointerCapture(e.pointerId);
  });
  image.addEventListener('pointermove',e=>{
    const box=image.getBoundingClientRect();
    if(pointers?.id===e.pointerId)choose(pointers.value+(e.clientX-pointers.x)*last/box.width);
    else if(e.pointerType==='mouse' && desktop.matches && !reduced.matches && !tiltActive)choose((e.clientX-box.left)*last/box.width);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])image.addEventListener(type,e=>{if(pointers?.id===e.pointerId)pointers=null});
  opener.addEventListener('click',()=>{
    if(dialog.open || stage.inert)return;
    unavailable.clear();resume=!video.paused && !video.ended;video.pause();
    say(cache.has(middle)?'可直接拖动，也可以用下方滑条。':'正在读取博学楼的三维视角…');
    showPass++;dialog.showModal();choose(middle);
  });
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.stopPropagation();e.preventDefault();dialog.close()}
    else if(e.key.startsWith('Arrow'))e.stopPropagation();
  });
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    stopTilt();pointers=null;cancelAnimationFrame(running);running=0;
    if(!stage.inert){
      opener.focus({preventScroll:true});
      if(resume){const pass=showPass;video.play().then(()=>{if(showPass===pass && !video.paused)play.textContent='暂停';},()=>{if(showPass===pass)play.textContent='播放';});}
    }
    resume=false;
  });
})();
