'use strict';
if(new URLSearchParams(location.search).get('embedded')==='1'){
 const style=document.createElement('style');style.textContent='header,.scene-nav,label.file{display:none!important}main{padding-top:14px}@media(max-width:680px){h1{font-size:24px;margin-top:4px}.photo{max-width:min(100%,calc(49vh * var(--photo-ratio) + 24px))!important}.photo figcaption{font-size:15px}.controls{margin:8px 0}#state{min-height:32px;margin:4px 0}}';
 document.head.append(style);
}

const $=s=>document.getElementById(s), canvas=$('canvas'),surface=$('surface'),original=$('original'),state=$('state'),stats=$('stats');
const config=window.CAMPUS_SCENE||{nx:5,ny:3,count:1179648,prefix:'bowen-splat-'};
const NX=config.nx,NY=config.ny;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
let viewTicket=0, pendingView='', worker=null,gl=null,program=null,tex=null,indices=null,count=0,scene=null,ready=false,compare=false,fallbackMode=false,raf=0,tx=0,ty=0,x=0,y=0,baseline=null,gyro=false,drag=null,stale=0;
const msg=s=>state.textContent=s;
function metadata(buffer){
 const header=new TextDecoder().decode(buffer.slice(0,16384)),end=header.indexOf('end_header\n');
 if(end<0||!header.startsWith('ply\n')||!header.includes('format binary_little_endian 1.0'))throw Error('仅支持 SHARP 导出的二进制 little-endian PLY。');
 const elements=[];let e;
 const bytes={float:4,double:8,int:4,uint:4,short:2,ushort:2,uchar:1,char:1};
 for(const l of header.slice(0,end).split('\n')){
  const a=l.trim().split(/\s+/);
  if(a[0]==='element'){e={name:a[1],count:Number(a[2]),size:0,props:[]};elements.push(e);}
  if(a[0]==='property'&&e){if(!bytes[a[1]])throw Error('不支持的 PLY 属性');e.props.push(a[2]);e.size+=bytes[a[1]];}
 }
 const v=elements[0];if(!v||v.name!=='vertex'||!Number.isInteger(v.count)||v.count<1||v.count>2500000)throw Error('顶点数超出支持范围');
 for(const key of ['x','y','z','scale_0','scale_1','scale_2','rot_0','rot_1','rot_2','rot_3','opacity','f_dc_0','f_dc_1','f_dc_2'])if(!v.props.includes(key))throw Error('该文件不是三维高斯模型：缺少 '+key);
 let offset=end+11;const view=new DataView(buffer);let f,w,h,near;
 for(const el of elements){if(offset+el.size*el.count>buffer.byteLength)throw Error('模型文件不完整');
  if(el.name==='intrinsic'&&el.count===9)f=view.getFloat32(offset,true);
  if(el.name==='image_size'&&el.count===2){w=view.getUint32(offset,true);h=view.getUint32(offset+4,true);}
  if(el.name==='disparity'&&el.count===2){near=1/view.getFloat32(offset+4,true);}
  offset+=el.size*el.count;
 }
 if(!(f>0&&w>0&&h>0&&Number.isFinite(f)))throw Error('缺少 SHARP 相机内参。');
 return {f,w,h,count:v.count,range:clamp((Number.isFinite(near)&&near>0?near:2)*.09,.025,.7)};
}
function setupGL(allowSlow=false){
 if(gl)return;
 const context=canvas.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:!allowSlow});
 if(!context)throw Error(allowSlow?'此设备无法开启 WebGL 2':'此设备暂不适合自动启动实时渲染');
 const ext=context.getExtension('WEBGL_debug_renderer_info');
 const renderer=String(context.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:context.RENDERER)||'');
 if(!allowSlow&&/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic|warp renderer/i.test(renderer))throw Error('当前浏览器正在使用软件渲染');
 gl=context;
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
 program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertexShaderSource));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragmentShaderSource));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE_MINUS_DST_ALPHA,gl.ONE,gl.ONE_MINUS_DST_ALPHA,gl.ONE);gl.clearColor(0,0,0,0);
 const b=gl.createBuffer(),a=gl.getAttribLocation(program,'position');gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-2,-2,2,-2,2,2,-2,2]),gl.STATIC_DRAW);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(gl.getUniformLocation(program,'u_texture'),0);
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
 indices=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,indices);const i=gl.getAttribLocation(program,'index');gl.enableVertexAttribArray(i);gl.vertexAttribIPointer(i,1,gl.INT,false,0,0);gl.vertexAttribDivisor(i,1);
}
function projection(){const W=canvas.width,H=canvas.height, focal=scene.f*Math.min(W/scene.w,H/scene.h)*1.025;const z=.01,Z=2000;return {focal,m:[2*focal/W,0,0,0,0,-2*focal/H,0,0,0,0,Z/(Z-z),1,0,0,-Z*z/(Z-z),0]};}
function draw(){
 if(!ready||compare)return;
 if(fallbackMode){const i=Math.round((x+1)*(NX-1)/2),j=Math.round((y+1)*(NY-1)/2),src='views/view-'+i+'-'+j+'.webp';if($('fallback').getAttribute('src')!==src&&pendingView!==src){const ticket=++viewTicket;pendingView=src;const img=new Image();img.onload=()=>{if(ticket!==viewTicket)return;pendingView='';if(fallbackMode&&!compare)$('fallback').src=src;};img.onerror=()=>{if(ticket===viewTicket)pendingView='';};img.src=src;}else if($('fallback').getAttribute('src')===src&&pendingView){viewTicket++;pendingView='';}return;}
 const W=Math.max(1,Math.round(surface.clientWidth*Math.min(devicePixelRatio,1.5))),H=Math.max(1,Math.round(surface.clientHeight*Math.min(devicePixelRatio,1.5)));
 if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;gl.viewport(0,0,W,H);}
 const p=projection(),u=n=>gl.getUniformLocation(program,n);
 // OpenCV camera: camera translates in metric space; the image is never scaled or warped.
 const view=[1,0,0,0,0,1,0,0,0,0,1,0,-x*scene.range,-y*scene.range*.65,0,1];
 gl.uniformMatrix4fv(u('projection'),false,p.m);gl.uniformMatrix4fv(u('view'),false,view);gl.uniform2f(u('viewport'),W,H);gl.uniform2f(u('focal'),p.focal,p.focal);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArraysInstanced(gl.TRIANGLE_FAN,0,4,count);
}
function animate(){raf=0;if(!ready||compare)return; x+=(tx-x)*.19;y+=(ty-y)*.19;draw();if(Math.abs(tx-x)+Math.abs(ty-y)>.002)raf=requestAnimationFrame(animate);}
function requestDraw(){if(!raf)raf=requestAnimationFrame(animate);}
function target(a,b){tx=clamp(a,-1,1);ty=clamp(b,-1,1);requestDraw();}
function reset(){baseline=null;tx=ty=x=y=0;requestDraw();}
function updateControls(){for(const id of ['gyro','reset','compare'])$(id).disabled=!ready;}
function stopGyro(){gyro=false;baseline=null;window.removeEventListener('deviceorientation',orient);$('gyro').textContent='开启手机陀螺仪';}
function fail(err){ready=false;$('fallback').style.display='none';stopGyro();canvas.style.display='none';original.style.display='block';updateControls();msg('当前仅显示原图：'+(err.message||err));}
async function load(buffer,packedMeta=null){
 const ticket=++stale; if(!packedMeta){ready=false;compare=false;fallbackMode=false;$('fallback').style.display='none';updateControls();stopGyro();canvas.style.display='none';original.style.display='block';}if(worker)worker.terminate();
 try{scene=packedMeta||metadata(buffer);setupGL();msg('正在解析 '+scene.count.toLocaleString()+' 个真实三维高斯…');count=0;let url=URL.createObjectURL(new Blob(['(',createWorker.toString(),')(self)'],{type:'text/javascript'}));worker=new Worker(url);URL.revokeObjectURL(url);
 worker.onerror=e=>{if(ticket===stale){if(packedMeta)showFallback(e.message||'模型解析失败');else fail(e.message||'模型解析失败')};};
 worker.onmessage=({data:d})=>{if(ticket!==stale)return;try{if(d.error)throw Error(d.error);if(d.loaded){worker.postMessage({view:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]});}else if(d.texdata){gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32UI,d.texwidth,d.texheight,0,gl.RGBA_INTEGER,gl.UNSIGNED_INT,d.texdata);if(gl.getError()!==gl.NO_ERROR)throw Error('GPU 纹理分配失败');}else if(d.depthIndex){gl.bindBuffer(gl.ARRAY_BUFFER,indices);gl.bufferData(gl.ARRAY_BUFFER,d.depthIndex,gl.DYNAMIC_DRAW);count=d.vertexCount;ready=count>0;fallbackMode=false;viewTicket++;pendingView='';$('fallback').style.display='none';canvas.style.display=compare?'none':'block';original.style.display=compare?'block':'none';requestDraw();updateControls();msg('真实 3DGS 模型已加载');stats.textContent=count.toLocaleString()+' 个高斯 · 相机内参 '+scene.w+'×'+scene.h+' · 渲染器 WebGL 2';}}catch(err){if(packedMeta)showFallback(err.message);else fail(err);}};
 if(packedMeta){worker.postMessage({buffer,vertexCount:scene.count},[buffer]);worker.postMessage({view:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]});}else worker.postMessage({ply:buffer},[buffer]);
 }catch(err){if(packedMeta)showFallback(err.message);else fail(err);}
}
$('file').onchange=async e=>{const f=e.target.files[0];if(f)try{await load(await f.arrayBuffer());}catch(err){fail(err);}};
function orient(e){if(!gyro||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;if(!baseline){baseline=[e.beta,e.gamma];return;}let a=e.gamma-baseline[1],b=e.beta-baseline[0];const angle=(screen.orientation?.angle||window.orientation||0)*Math.PI/180;target((a*Math.cos(angle)+b*Math.sin(angle))/18,(b*Math.cos(angle)-a*Math.sin(angle))/18);}
$('gyro').onclick=async()=>{if(gyro){stopGyro();reset();return;}try{if(!window.DeviceOrientationEvent)throw Error('此设备无方向传感器');if(typeof DeviceOrientationEvent.requestPermission==='function'&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error('未授予方向传感器权限');gyro=true;baseline=null;window.addEventListener('deviceorientation',orient);$('gyro').textContent='关闭陀螺仪';setTimeout(()=>{if(gyro&&!baseline){stopGyro();msg('未收到传感器数据，仍可拖动照片。');}},2200);}catch(err){msg(err.message+'，仍可拖动照片。');}};
surface.addEventListener('pointerdown',e=>{if(!ready||compare)return;drag={x:e.clientX,y:e.clientY,tx,ty};baseline=null;surface.setPointerCapture(e.pointerId);});
surface.addEventListener('pointermove',e=>{if(!ready||compare)return;if(drag){target(drag.tx+(e.clientX-drag.x)/120,drag.ty+(e.clientY-drag.y)/120);}else if(e.pointerType==='mouse'&&!gyro){const b=surface.getBoundingClientRect();target(2*(e.clientX-b.left)/b.width-1,2*(e.clientY-b.top)/b.height-1);}});
for(const k of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(k,()=>drag=null);
surface.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!drag&&!gyro)target(0,0);});
surface.addEventListener('keydown',e=>{if(!ready||compare)return;const d={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,-.2],ArrowDown:[0,.2]}[e.key];if(d){e.preventDefault();target(tx+d[0],ty+d[1]);}});
$('reset').onclick=reset;$('compare').onclick=()=>{compare=!compare;canvas.style.display=compare||fallbackMode?'none':'block';$('fallback').style.display=!compare&&fallbackMode?'block':'none';original.style.display=compare?'block':'none';$('compare').textContent=compare?'返回三维':'查看原图';if(!compare)requestDraw();};
window.addEventListener('resize',()=>{baseline=null;requestDraw();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();showFallback('GPU 上下文丢失');});
function showFallback(reason, loading=false){
 if(!loading&&worker){worker.terminate();worker=null;stale++;}
 if(!fallbackMode){fallbackMode=true;ready=true;canvas.style.display='none';const img=$('fallback'); img.onload=()=>{if(fallbackMode&&!compare){original.style.display='none';img.style.display='block';}};img.src='views/view-'+Math.floor(NX/2)+'-'+Math.floor(NY/2)+'.webp';reset();updateControls();}
 if(loading){msg('可先拖动体验 · 正在加载完整三维');stats.textContent='正在后台读取这张照片的完整三维模型。当前显示同一模型渲染的真实视角。';}
 else {msg('真实 3DGS · 预渲染视角模式');stats.textContent='实时渲染暂不可用（'+reason+'）。当前显示同一 '+config.count.toLocaleString()+' 高斯模型离线计算的 '+(NX*NY)+' 个真实相机视角。';}
}
const fullButton=document.createElement('button');
fullButton.type='button';fullButton.className='secondary';fullButton.hidden=true;fullButton.textContent='加载完整实时 3D';
$('compare').parentElement.append(fullButton);
let startingModel=false;
async function startFull(allowSlow=false){
 if(startingModel)return;
 startingModel=true;fullButton.hidden=true;
 try{
  if(!allowSlow&&(navigator.connection?.saveData||/(^|-)2g$/.test(navigator.connection?.effectiveType||'')))throw Error('已启用省流量模式');
  setupGL(allowSlow);
  showFallback('',true);
 const meta=await (await fetch('scene.json',{priority:'low'})).json();
 const parts=await Promise.all(Array.from({length:meta.parts||4},(_,i)=>i).map(async i=>{const r=await fetch(config.prefix+i+'.bin',{priority:'low'});if(!r.ok)throw Error('模型下载失败');return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());}));
 const data=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let off=0;for(const p of parts){data.set(p,off);off+=p.length;}
 if(meta.encoding==='q20'){
 if(data.length!==meta.count*20)throw Error('模型长度校验不符');const out=new ArrayBuffer(meta.count*32),floats=new Float32Array(out),bytes=new Uint8Array(out),view=new DataView(data.buffer);const lo=meta.lo,st=meta.step;
 for(let i=0;i<meta.count;i++){const a=i*20,b=i*8;const q0=lo[0]+st[0]*view.getUint16(a,true),q1=lo[1]+st[1]*view.getUint16(a+2,true),z=Math.exp(lo[2]+st[2]*view.getUint16(a+4,true));floats[b]=q0*z;floats[b+1]=q1*z;floats[b+2]=z;for(let k=3;k<6;k++)floats[b+k]=Math.exp(lo[k]+st[k]*view.getUint16(a+k*2,true));bytes.set(data.subarray(a+12,a+20),i*32+24);}
 await load(out,meta);
 }else{if(data.length!==meta.count*32)throw Error('模型长度校验不符');await load(data.buffer,meta);}
 }catch(e){showFallback(e.message);fullButton.hidden=false;}
 finally{startingModel=false;}
}
fullButton.onclick=()=>startFull(true);
showFallback('',true);
msg('真实 3DGS · 预渲染视角模式');
stats.textContent='当前显示同一完整模型生成的 '+(NX*NY)+' 个真实相机视角。可立即拖动；如需实时渲染，点击「加载完整实时 3D」。';
fullButton.hidden=false;
