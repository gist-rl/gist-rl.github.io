// Tables 1–2. Only the three measured arm task pools are connected.
(() => {
  'use strict';
  const chart=one('#result-chart'), tabs=one('.result-tabs');
  const methods=study.methods;
  const percent=v=>Number.isFinite(v)?v.toFixed(1)+'%':'';
  const ink='#1d1d1f',secondary='#595b62';
  const clamp=(low,value,high)=>Math.max(low,Math.min(value,high));
  const label=(x,y,text,size,color=secondary,align='middle',weight=500)=>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${align}">${text}</text>`;
  const line=(x,y,end,stroke='#e4e6e9')=>`<path stroke="${stroke}" d="M${x} ${y}H${end}"/>`;
  let positions=[],selected=-1;

  function columns(data,w,h){
    const horizontal=w<480||(w<580&&h>218);
    const size=horizontal?clamp(13,w*.042,18):clamp(13,w*.019,20);
    const slot=(horizontal?h:w)/methods.length;
    const thick=horizontal?Math.min(slot*.49,28):Math.min(slot*.57,100);
    const base=h-size-15;
    const left=size*5.1;
    const extent=horizontal?w-left-size*3.97:base-size*1.65;
    let svg=horizontal?'':line(0,base,w,'#ced1d6');
    methods.forEach(({key,label:name,color},i)=>{
      const value=data.rows[key],primary=key==='GIST';
      const length=extent*value/80,center=slot*(i+.5);
      const x=horizontal?left:center-thick/2,y=horizontal?center-thick/2:base-length;
      const mark=primary?color:ink;
      svg+=`<g data-method="${key}">`;
      svg+=horizontal?label(0,center+size*.34,name,size,mark,'start',primary?630:500):
        label(center,h-2,name,size,mark,'middle',primary?630:500);
      if(Number.isFinite(value)){
        svg+=`<rect class="column" style="--delay:${i*40}ms" x="${x}" y="${y}"
          width="${horizontal?length:thick}" height="${horizontal?thick:length}"
          rx="${Math.min(thick*.12,6)}" fill="${color}"/>`;
        svg+=`<g class="mean" style="--delay:${270+i*40}ms">`;
        svg+=horizontal?label(left+length+8,center+size*.33,percent(value),size,mark,'start',590):
          label(center,y-size*.52,percent(value),size*1.14,mark,'middle',605);
        svg+='</g>';
      }
      svg+='</g>';
    });
    return `<g class="${horizontal?'sideways':'upright'}">${svg}</g>`;
  }

  function scaling(data,w,h){
    const narrow=w<560,small=h<247;
    const size=clamp(12,Math.min(w*.034,h*.067),18);
    const axis=clamp(11,size*.9,16);
    const top=size*.8,base=h-34-axis*.82;
    const y=v=>base-(base-top)*v/60;
    const left=axis*2.8,right=w-size*(narrow?9.55:10.3);
    const [low,,high]=data.counts;
    positions=data.counts.map(n=>left+(right-left)*Math.log(n/low)/Math.log(high/low));
    const ticks=[0,20,40,60];
    let svg=ticks.map(v=>label(0,y(v)+axis*.34,v+'%',axis,secondary,'start')+
      line(left,y(v),right,v?'#e7e8eb':'#c9ccd1')).join('');
    svg+=`<path class="pool-guide" stroke="#a1b3c6" stroke-dasharray="3 5" d="M0 ${top}V${base}" opacity="0"/>`;
    svg+='<g class="trace">';
    const ends=[];
    for(const {key,color,dash,label:name} of methods){
      const values=data.rows[key],primary=key==='GIST';
      const points=values.map((v,i)=>[positions[i],y(v)]);
      const stroke=(narrow||small?1.9:2.45)*(primary?1.68:1);
      const d=points.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ');
      svg+=`<g data-method="${key}"><path d="${d}" fill="none" stroke="${color}"
        stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"
        stroke-dasharray="${dash||'none'}"/>`;
      points.forEach(([x,y],i)=>{
        svg+=`<circle class="dot-${i}" cx="${x}" cy="${y}" r="${stroke*.93+1.58}" stroke-width="1.35" stroke="white" fill="${color}"/>`;
      });
      svg+='</g>';
      ends.push({name,color,primary,mean:percent(values[2]),cy:points[2][1]});
    }
    svg+='</g>';
    // Keep adjacent labels separated, including the two near-zero means.
    let floor=base+size*.24;
    for(const item of ends.sort((a,b)=>b.cy-a.cy)){
      const center=Math.min(item.cy,floor);
      floor=center-size*(small?1.34:1.58);
      const start=right+size*(narrow?1.18:1.94);
      const textColor=item.primary?item.color:ink;
      svg+='<g class="curve-label">';
      svg+=`<path d="M${right+4} ${item.cy}L${start-4} ${center}" stroke="${item.color}" fill="none" opacity=".7"/>`;
      svg+=label(start,center+size*.34,item.name,size,textColor,'start',item.primary?630:500);
      svg+=label(w-1,center+size*.34,item.mean,size,textColor,'end',600);
      svg+='</g>';
    }
    return svg;
  }

  function showPool(i){
    if(!positions.length||selected===i)return;
    selected=i;
    const tip=one('.curve-tip');
    setGroup('#result-chart',i);
    const guide=one('.pool-guide');
    guide.setAttribute('opacity',i===-1?'0':'1');
    guide.setAttribute('transform','translate('+(positions[i]||0)+' 0)');
    if(i===-1){tip.hidden=true;return}
    const data=study.domains[domain];
    tip.innerHTML='<b>'+data.pools[i]+' training tasks</b>'+methods
      .map(m=>({...m,value:data.rows[m.key][i]}))
      .sort((a,b)=>b.value-a.value)
      .map(m=>`<div style="--key:${m.color}">${m.label}<span>${percent(m.value)}</span></div>`).join('');
    tip.hidden=false;
    const x=positions[i],w=chart.clientWidth,width=tip.offsetWidth;
    tip.style.left=clamp(0,i===0?x+14:x-width-14,w-width)+'px';
  }
  function paint(){
    const data=study.domains[domain],w=chart.clientWidth,h=chart.clientHeight;
    if(!w||!h)return;
    positions=[];selected=-1;
    const values=methods.map(m=>{
      const entry=data.rows[m.key];
      return m.key+' '+(data.pools?entry.map((v,i)=>data.pools[i]+' '+percent(v)).join(', '):percent(entry));
    });
    const description=[data.robot,data.metric,data.seeds+' seeds',data.pools?'Log scale for training pool size':'',...values].filter(Boolean).join('. ');
    chart.classList.toggle('scaling',!!data.pools);
    const plot=data.pools?scaling(data,w,h):columns(data,w,h);
    chart.innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${description}">${plot}</svg>`;
    if(data.pools){
      data.pools.forEach((pool,i)=>{
        const b=document.createElement('button');
        b.className='pool-label';
        b.textContent=pool;
        b.style.left=positions[i]+'px';
        b.style.fontSize=clamp(12,w*.024,16)+'px';
        b.setAttribute('aria-pressed','false');
        b.setAttribute('aria-label','Show means for '+pool+' training tasks');
        b.onclick=()=>showPool(i);
        chart.append(b);
      });
      chart.insertAdjacentHTML('beforeend','<div class="curve-tip" role="status" hidden></div>');
    }
  }
  function nearest(e){
    const x=e.clientX-chart.getBoundingClientRect().left;
    return positions.reduce((best,v,i)=>Math.abs(x-v)<Math.abs(x-positions[best])?i:best,0);
  }
  chart.onpointermove=e=>{
    if(!positions.length||e.pointerType!=='mouse'||!e.target.closest('svg'))return;
    const i=nearest(e),x=e.clientX-chart.getBoundingClientRect().left;
    showPool(Math.abs(x-positions[i])<Math.min(chart.clientWidth*.08,55)?i:-1);
  };
  chart.onclick=e=>{
    if(positions.length&&e.target.closest('svg'))showPool(nearest(e));
  };
  chart.onpointerleave=e=>{if(e.pointerType==='mouse')showPool(-1)};
  chart.onfocusout=()=>showPool(-1);
  document.addEventListener('pointerdown',e=>{if(!chart.contains(e.target))showPool(-1)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')showPool(-1)});

  function select(){
    const data=study.domains[domain];
    setGroup('.result-tabs',domain);
    tabs.style.setProperty('--active',domain*100+'%');
    const tasks=data.pools?'tasks (log scale)':'training tasks';
    one('#result-caption').innerHTML=data.metric+'<span><strong>'+data.training+'</strong> '+tasks+' · '+data.updates+' updates</span>';
    paint();
  }
  all('.result-tabs button').forEach((button,i)=>button.onclick=()=>{
    if(i!==domain)renderDomain(i);
  });
  chart.addEventListener('domainchange',select);
  new ResizeObserver(paint).observe(chart);
  new IntersectionObserver(([entry])=>{
    if(entry.intersectionRatio>.2)chart.classList.add('is-visible');
    if(!entry.isIntersecting){chart.classList.remove('is-visible');showPool(-1)}
  },{threshold:[0,.25]}).observe(chart);
  select();
})();
