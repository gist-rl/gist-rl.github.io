// The gallery only decodes silent low-resolution loops in the viewport.
// A requested clip opens its original frame rate and full picture.
(() => {
  'use strict';
  const viewer=one('#clip-viewer'),full=one('#clip-full');
  const film=one('#motion-film');
  const mobile=matchMedia('(max-width: 800px), (pointer: coarse)');
  const previews=[],onScreen=new Set();
  let settleTimer;
  let current,group;
  // The local Python preview serves whole files without byte ranges.
  // A Blob gives its native controls a seekable source, including loop resets.
  const local=location.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const requests=new WeakMap();
  // Start only on arrival. A quick jump to a later section should not fetch the movie.
  let inView=false, userPaused=false, resumeTimer;
  function isExpanded(){
    return document.fullscreenElement===film || film.webkitDisplayingFullscreen ||
           document.pictureInPictureElement===film;
  }
  function syncFilm(){
    clearTimeout(resumeTimer);
    if(isExpanded())return;
    if(!inView || document.hidden || one('dialog[open]')){
      film.pause();
      return;
    }
    if(!film.paused || userPaused || motion.matches)return;
    resumeTimer=setTimeout(()=>{
      if(!film.paused || userPaused || isExpanded())return;
      film.muted=true;
      // Native controls stay available if autoplay is blocked.
      film.play().catch(()=>{});
    },150);
  }
  film.addEventListener('play',()=>{userPaused=false});
  film.addEventListener('pause',()=>{
    if(!film.ended && inView && !document.hidden && !one('dialog[open]'))userPaused=true;
  });
  new IntersectionObserver(entries=>{
    const entry=entries[entries.length-1];
    const visible=entry.isIntersecting && entry.intersectionRatio >= (inView ? .2 : .55);
    if(visible===inView)return;
    inView=visible;
    syncFilm();
  },{threshold:[0,.2,.55]}).observe(film);
  document.addEventListener('visibilitychange',syncFilm);
  document.addEventListener('fullscreenchange',syncFilm);
  film.addEventListener('webkitendfullscreen',syncFilm);
  film.addEventListener('leavepictureinpicture',syncFilm);
  motion.addEventListener('change',()=>{
    if(motion.matches)film.pause();
    else syncFilm();
  });
  for(const dialog of all('dialog')){
    new MutationObserver(syncFilm).observe(dialog,{attributes:true,attributeFilter:['open']});
  }
  function release(video){
    requests.get(video)?.abort();
    requests.delete(video);
    if(video.src.startsWith('blob:'))URL.revokeObjectURL(video.src);
    video.removeAttribute('src');
    video.load();
  }
  async function load(video,url){
    if(video.hasAttribute('src')||requests.has(video))release(video);
    const controller=new AbortController();
    requests.set(video,controller);
    let source=url;
    if(local){
      try{
        const response=await fetch(url,{signal:controller.signal});
        if(response.ok){
          const data=await response.blob();
          if(controller.signal.aborted)return;
          source=URL.createObjectURL(data);
        }
      }catch(error){
        if(controller.signal.aborted)return;
      }
    }
    if(controller.signal.aborted)return;
    requests.delete(video);
    video.src=source;
    if(video===full||(onScreen.has(video)&&canPreview()))video.play().catch(()=>{});
  }

  function canPreview(){
    return !settleTimer&&!document.hidden&&!motion.matches&&!one('dialog[open]');
  }
  function syncWall(){
    if(settleTimer)return;
    const playing=canPreview();
    for(const video of previews){
      if(!playing||!onScreen.has(video)){
        if(!video.paused)video.pause();
        if(mobile.matches&&!onScreen.has(video)&&(video.hasAttribute('src')||requests.has(video)))release(video);
        continue;
      }
      if(requests.has(video))continue;
      if(!video.hasAttribute('src'))load(video,video.dataset.loop);
      else if(video.paused)video.play().catch(()=>{});
    }
  }
  function deferPreviews(){
    if(!mobile.matches)return;
    // Keep the current frames in place during a swipe. Avoid changing
    // sources or starting new decoders as rows cross the viewport edge.
    if(!settleTimer)onScreen.forEach(video=>video.pause());
    clearTimeout(settleTimer);
    settleTimer=setTimeout(()=>{
      settleTimer=undefined;
      syncWall();
    },120);
  }
  const watch=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting,intersectionRatio} of entries){
      if(isIntersecting&&intersectionRatio>=.05)onScreen.add(target);
      else onScreen.delete(target);
    }
    syncWall();
  },{threshold:[0,.05]});
  window.addEventListener('scroll',deferPreviews,{passive:true});
  window.addEventListener('resize',deferPreviews);
  mobile.addEventListener('change',syncWall);
  motion.addEventListener('change',syncWall);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)full.pause();
    syncWall();
  });
  all('dialog').forEach(d=>new MutationObserver(syncWall).observe(d,{attributes:true,attributeFilter:['open']}));

  function openAt(index){
    const clips=clipCatalog[group];
    current=(index+clips.length)%clips.length;
    const item=clips[current];
    const name=one('#'+group+'-title').textContent;
    const source='assets/clips/'+group+'/'+item.id;
    const policy=group==='dexhand'&&item.id==='05'?' · BC + DAgger':'';
    one('#clip-group').textContent=name+' · '+(current+1)+' / '+clips.length+policy;
    one('#clip-title').textContent=item.name;
    full.setAttribute('aria-label',name+' · '+item.name);
    full.poster=source+'.webp';
    full.dataset.source=source+'.mp4';
    one('#clip-prev').hidden=one('#clip-next').hidden=clips.length<2;
    if(!viewer.open)viewer.showModal();
    load(full,full.dataset.source);
  }

  for(const [key,clips] of Object.entries(clipCatalog)){
    const section=one('#'+key),grid=section.querySelector('.reel-grid');
    const label=section.querySelector('h2').textContent;
    for(const [index,item] of clips.entries()){
      const src='assets/clips/'+key+'/'+item.id;
      const button=document.createElement('button');
      button.type='button';
      button.className='clip-tile';
      button.setAttribute('aria-label','Play '+label+' · '+item.name);
      button.setAttribute('aria-haspopup','dialog');
      button.setAttribute('aria-controls','clip-viewer');
      const video=document.createElement('video');
      video.muted=true;
      video.defaultMuted=true;
      previews.push(video);
      video.loop=true;
      video.playsInline=true;
      video.disablePictureInPicture=true;
      video.tabIndex=-1;
      video.preload='none';
      video.poster=src+'.webp';
      video.dataset.loop=src+'-loop.mp4';
      video.setAttribute('aria-hidden','true');
      const caption=document.createElement('span');
      caption.textContent=item.name;
      button.append(video,caption);
      button.onclick=()=>{group=key;openAt(index)};
      grid.append(button);
      watch.observe(video);
    }
  }
  one('#clip-prev').onclick=()=>openAt(current-1);
  one('#clip-next').onclick=()=>openAt(current+1);
  viewer.addEventListener('keydown',e=>{
    if(e.target===full||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      openAt(current+(e.key==='ArrowLeft'?-1:1));
    }
  });
  viewer.addEventListener('click',e=>{
    if(e.target!==viewer)return;
    const r=viewer.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close();
  });
  viewer.addEventListener('close',()=>{
    full.pause();
    release(full);
    syncWall();
  });
})();
