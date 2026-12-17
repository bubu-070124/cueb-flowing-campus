(() => {
  "use strict";
  const scenes = {
    "video-learning-building": "",
    "ginkgo-road": "scenes/ginkgo-road/",
    "stairs-sun": "scenes/stairs-sun/",
    "campus-cat": "scenes/campus-cat/",
    "library": "scenes/library/",
    "classroom-autumn": "scenes/classroom-autumn/",
    "sunset": "scenes/campus-sunset/"
  };
  const has = id => Object.hasOwn(scenes, id);
  const dialog = document.createElement("dialog");
  dialog.className = "campus-sharp-dialog";
  dialog.setAttribute("aria-label", "校园真实三维照片");
  dialog.innerHTML = '<div class="campus-sharp-bar"><b id="campus-sharp-title"></b><div><button type="button" data-mode="original">原照片 / 视频</button><button type="button" data-mode="art">原艺术模式</button><button type="button" data-mode="close" aria-label="返回校园照片墙">关闭</button></div></div><iframe title="校园三维照片" allow="accelerometer; gyroscope" referrerpolicy="same-origin"></iframe>';
  const style=document.createElement("style");
  style.textContent='.campus-sharp-dialog{position:fixed;inset:0;width:100%;max-width:none;height:100%;height:100dvh;max-height:none;border:0;margin:0;padding:0;background:#23191a;color:#f8f1e5;overflow:hidden;z-index:100}.campus-sharp-dialog[open]{display:flex;flex-direction:column}.campus-sharp-bar{flex:0 0 auto;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;background:#211719;border-bottom:1px solid #786052}.campus-sharp-bar b{font-size:15px}.campus-sharp-bar div{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.campus-sharp-bar button{border:1px solid #a58473;border-radius:6px;background:#342321;color:#fff4e7;font:inherit;font-size:13px;padding:8px 10px;cursor:pointer}.campus-sharp-dialog iframe{flex:1;min-height:0;display:block;width:100%;border:none;background:#211719}@media(max-width:550px){.campus-sharp-bar{padding:8px;align-items:flex-start}.campus-sharp-bar b{max-width:31%;font-size:13px}.campus-sharp-bar button{font-size:12px;padding:7px}}';
  document.head.append(style);document.body.append(dialog);
  const frame=dialog.querySelector("iframe");
  let active=null;
  function finish(mode) {
    if (!active) return;
    const a=active;active=null;
    frame.removeAttribute("src");
    if(dialog.open)dialog.close();
    window.dispatchEvent(new CustomEvent('campus:viewer',{detail:false}));
    if(mode==="original")a.original();
    else if(mode==="art")a.art();
    else {a.close();a.card?.focus({preventScroll:true});}
  }
  dialog.addEventListener("click", e=>{const mode=e.target.closest("[data-mode]")?.dataset.mode;if(mode)finish(mode)});
  dialog.addEventListener("cancel",e=>{e.preventDefault();finish("close")});
  dialog.addEventListener("close",()=>{if(!dialog.open&&active)finish("close")});
  function open(entry,card,callbacks) {
    if(!has(entry.id)||typeof dialog.showModal!=="function")return false;
    active={card,...callbacks};
    dialog.querySelector("b").textContent=entry.title+" · 3D 实验";
    frame.src="sharp-preview/"+scenes[entry.id]+"index.html?embedded=1&v=20261217-5";
    dialog.showModal();
    window.dispatchEvent(new CustomEvent('campus:viewer',{detail:true}));
    return true;
  }
  window.CampusSharpGallery={has,open};
})();
