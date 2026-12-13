'use strict';
const one = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const setGroup = (group,index) => all(group+' button').forEach((b,i)=>b.setAttribute('aria-pressed', i===index));
const initialRobot=['quadruped','hand','arm'].indexOf(new URLSearchParams(location.search).get('robot'));
let domain=Math.max(0,initialRobot);

all('.portrait').forEach(link=>link.onclick=()=>renderDomain(Number(link.dataset.domain)));

const menu=one('.chapter-toggle'),nav=one('#chapters');
const chapters=all('#chapters a').map(link=>({link,target:one(link.hash)}));
let current;
function trackChapter(){
  const line=Math.max(96,innerHeight*.33);
  const active=chapters.filter(c=>c.target.getBoundingClientRect().top<=line).pop()||chapters[0];
  if(current!==active){
    current=active;
    for(const c of chapters){
      if(c===active)c.link.setAttribute('aria-current','location');
      else c.link.removeAttribute('aria-current');
    }
    menu.querySelector('span').textContent=active.link.textContent;
  }
}
function setMenu(open){menu.setAttribute('aria-expanded',String(open))}
menu.onclick=()=>setMenu(menu.getAttribute('aria-expanded')!=='true');
nav.onclick=()=>setMenu(false);
for(const event of ['click','focusin']){
  document.addEventListener(event,e=>{
    if(!menu.contains(e.target)&&!nav.contains(e.target))setMenu(false);
  });
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){
    setMenu(false);menu.focus();
  }
});
window.addEventListener('scroll',trackChapter,{passive:true});
window.addEventListener('resize',trackChapter);
matchMedia('(max-width:800px)').addEventListener('change',()=>setMenu(false));
new ResizeObserver(trackChapter).observe(one('main'));
trackChapter();

const paper=one('#paper-dialog');
one('.paper-open').onclick=()=>{paper.showModal();paper.scrollTop=0};
all('.exit').forEach(b=>b.onclick=()=>b.closest('dialog').close());
paper.addEventListener('click',e=>{
  if(e.target!==paper) return;
  const r=paper.getBoundingClientRect();
  if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) paper.close();
});
one('#see-comparison').onclick=()=>{paper.close();renderDomain(2)};

function renderDomain(i) {
  domain=i;
  one('#result-chart').dispatchEvent(new Event('domainchange'));
}
