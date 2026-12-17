(function(){
const videos={'video-memory':'campus-memory.mp4','video-learning-building':'campus-memory-2.mp4','video-red-building':'campus-memory-3.mp4','video-campus-walk':'campus-memory-4.mp4','video-teaching-building':'campus-memory-5.mp4'};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function makeGL(canvas){
 let gl;try{gl=canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:false})}catch(_){return null}if(!gl)return null;
 const shader=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){gl.deleteShader(sh);throw Error('shader')}return sh};
 try{
 const p=gl.createProgram();
 gl.attachShader(p,shader(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 v;void main(){v=(a+1.0)*.5;gl_Position=vec4(a,0.,1.);}'));
 gl.attachShader(p,shader(gl.FRAGMENT_SHADER,`precision mediump float;
 varying vec2 v;uniform sampler2D tex;uniform vec2 motion;uniform float zoom;
 void main(){vec2 uv=vec2(v.x,1.-v.y);
 // Smooth perspective proxy: lower/central image regions shift more than the distant horizon.
 // This is a restrained photographic parallax, not reconstructed metric geometry.
 float depth=.26+.55*smoothstep(.12,.95,uv.y)+.12*(1.-abs(uv.x-.5)*2.);
 vec2 q=(uv-.5)/zoom+.5+motion*(depth-.22)*.020;
 gl_FragColor=texture2D(tex,clamp(q,vec2(.002),vec2(.998)));}
 `));
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))return null;gl.useProgram(p);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const a=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 for(const [param,value] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,param,value);
 const mot=gl.getUniformLocation(p,'motion'),zo=gl.getUniformLocation(p,'zoom');
 return{load(img){try{gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);return gl.getError()===gl.NO_ERROR}catch(_){return false}},
 draw(x,y,z){if(gl.isContextLost())return false;const ratio=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}gl.uniform2f(mot,x,y);gl.uniform1f(zo,z);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return true}};
 }catch(_){return null}
}
function create(stage){
 const $=id=>document.getElementById(id),view=$('real-window'),surface=$('real-surface'),media=$('real-media'),video=$('real-video'),canvas=$('real-gl'),atmos=$('real-atmosphere'),mode=$('real-mode'),play=$('real-play');
 let renderer=null,usingGL=false,active=false,item=null,onClose=()=>{},onArt=()=>{},focus=null,run=0,x=0,y=0,tx=0,ty=0,z=1,tz=1,ratio=1.33,drag=false,lastX=0,lastY=0,pointers=new Map(),pinch=0,pinchZoom=1,token=0,isVideo=false;
 function resize(){const b=view.getBoundingClientRect();if(!b.width||!b.height)return;const w=Math.min(b.width,b.height*ratio);surface.style.width=w+'px';surface.style.height=w/ratio+'px'}
 function reset(){tx=ty=x=y=0;tz=z=1;pinch=0}
 function showReady(){if(!active)return;resize();stage.classList.add('ready')}
 function loadPhoto(entry,id){let fallback=false;const src='assets/optimized/'+entry.src.split('/').pop();
 media.onload=()=>{if(id!==token||!active)return;ratio=media.naturalWidth/media.naturalHeight;resize();renderer=renderer||makeGL(canvas);usingGL=!!renderer&&renderer.load(media);canvas.style.display=usingGL?'block':'none';media.style.opacity=usingGL?'0':'1';showReady()};
 media.onerror=()=>{if(id!==token||!active)return;if(!fallback&&entry.src){fallback=true;media.src=entry.src;return}$('real-loading').textContent='照片加载失败，可返回重试或打开艺术模式'};
 media.src=src;
 }
 function open(entry,card,close,art){item=entry;focus=card||document.activeElement;onClose=close;onArt=art;active=true;const id=++token;reset();ratio=entry.ratio||1.33;isVideo=!!entry.video;usingGL=false;
 const canArt=!!entry.memoryPath;const sharp=$('real-sharp');if(sharp)sharp.hidden=entry.id!=='video-learning-building'||typeof $('bowen-sharp')?.showModal!=='function';stage.classList.remove('ready');stage.classList.add('active');stage.setAttribute('aria-hidden','false');stage.inert=false;
 $('real-title').textContent=entry.title;$('real-note').textContent=entry.note;$('real-loading').textContent='正在唤醒这一帧记忆…';$('real-hint').textContent=isVideo?'原始实拍视频 · 拖动与缩放':'拖动或移动鼠标 · 感受视差空间';
 atmos.style.backgroundImage='url("'+entry.src+'")';mode.hidden=!canArt;mode.textContent=entry.diorama?'3D 微缩':'粒子艺术';play.hidden=!isVideo;play.textContent='暂停';
 media.style.display=isVideo?'none':'block';media.style.opacity='1';canvas.style.display='none';video.style.display=isVideo?'block':'none';
 video.pause();video.removeAttribute('src');video.load();
 if(isVideo){video.poster=entry.src;video.onloadedmetadata=()=>{if(id!==token||!active)return;ratio=video.videoWidth/video.videoHeight;showReady()};video.onerror=()=>{if(id!==token||!active)return;isVideo=false;video.style.display='none';play.hidden=true;media.style.display='block';media.onload=()=>{if(id===token&&active){ratio=media.naturalWidth/media.naturalHeight;showReady()}};media.src=entry.src;$('real-hint').textContent='视频暂未加载 · 显示实拍封面'};video.src='assets/'+videos[entry.id];video.play().catch(()=>{if(id===token)play.textContent='播放'})}
 else loadPhoto(entry,id);
 resize();$('real-close').focus();cancelAnimationFrame(run);run=requestAnimationFrame(tick);
 }
 function stop(){++token;active=false;cancelAnimationFrame(run);video.pause();video.onloadedmetadata=null;video.onerror=null;video.removeAttribute('src');video.load();stage.classList.remove('active','ready');stage.setAttribute('aria-hidden','true');stage.inert=true;drag=false;pointers.clear()}
 function close(){if(!active)return;stop();onClose();focus?.focus({preventScroll:true})}
 function tick(){if(!active)return;x+=(tx-x)*.12;y+=(ty-y)*.12;z+=(tz-z)*.13;if(reduced){x=y=0}
 if(usingGL){const base=1+Math.hypot(x,y)*.04;if(!renderer.draw(x,y,z*base)){usingGL=false;canvas.style.display='none';media.style.opacity='1'}}
 if(!usingGL){const el=isVideo?video:media;el.style.transform='translate('+(-x*8)+'px,'+(-y*8)+'px) scale('+(z+Math.hypot(x,y)*.025)+')'}
 surface.style.transform='rotateY('+(x*1.9)+'deg) rotateX('+(-y*1.9)+'deg)';run=requestAnimationFrame(tick)}
 function pointer(e){const b=view.getBoundingClientRect();return [clamp((e.clientX-b.left-b.width/2)/(b.width/2),-1,1),clamp((e.clientY-b.top-b.height/2)/(b.height/2),-1,1)]}
 view.addEventListener('pointerdown',e=>{if(!active)return;pointers.set(e.pointerId,[e.clientX,e.clientY]);view.setPointerCapture(e.pointerId);drag=true;lastX=e.clientX;lastY=e.clientY;if(pointers.size===2){let a=[...pointers.values()];pinch=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);pinchZoom=tz}});
 view.addEventListener('pointermove',e=>{if(!active||reduced)return;if(pointers.has(e.pointerId))pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2&&pinch){let a=[...pointers.values()];tz=clamp(pinchZoom*Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])/pinch,1,2.1);return}if(drag){tx=clamp(tx+(e.clientX-lastX)/150,-1,1);ty=clamp(ty+(e.clientY-lastY)/150,-1,1);lastX=e.clientX;lastY=e.clientY}else if(e.pointerType==='mouse'){[tx,ty]=pointer(e)}});
 const release=e=>{pointers.delete(e.pointerId);pinch=0;drag=pointers.size>0;if(drag){const a=[...pointers.values()][0];lastX=a[0];lastY=a[1]}};view.addEventListener('pointerup',release);view.addEventListener('pointercancel',release);view.addEventListener('pointerleave',()=>{if(!drag)tx=ty=0});
 view.addEventListener('wheel',e=>{if(!active)return;e.preventDefault();tz=clamp(tz-e.deltaY*.001,1,2.1)},{passive:false});
 $('real-reset').onclick=reset;$('real-zoom').onclick=()=>{tz=tz>=1.95?1:Math.min(2.1,tz+.25)};play.onclick=()=>{if(video.paused){video.play().then(()=>play.textContent='暂停').catch(()=>play.textContent='播放')}else{video.pause();play.textContent='播放'}};
 $('real-close').onclick=close;mode.onclick=()=>{if(active&&item.memoryPath){const selected=item,card=focus;stop();onArt(selected,card)}};
 addEventListener('resize',()=>{if(active)resize()});addEventListener('keydown',e=>{if(!active)return;if(e.key==='Escape')close();else if(e.key==='ArrowLeft')tx=clamp(tx-.18,-1,1);else if(e.key==='ArrowRight')tx=clamp(tx+.18,-1,1);else if(e.key==='ArrowUp')ty=clamp(ty-.18,-1,1);else if(e.key==='ArrowDown')ty=clamp(ty+.18,-1,1)});
 return{open,close};
}
window.ImmersiveMemory={create};
})();
