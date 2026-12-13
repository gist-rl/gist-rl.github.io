// Illustrative rollouts in a synthetic task space. The spatial kernel below
// visualizes transfer between similar tasks, not the fitted GIST model.
(() => {
  'use strict';
  const canvas=one('#map');
  const {sin,cos,sqrt,PI}=Math;
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  const ease=x=>x<=0?0:x>=1?1:x*x*x*(10+x*(6*x-15));
  const mix=(a,b,t)=>a+(b-a)*t;
  const cycle=12, settled=9.4;
  const columns=200, rows=100, n=columns*rows;
  const points=[],sources=[],vertices=new Float32Array(n*6);
  const weight=new Float32Array(n),total=new Float32Array(n),remaining=new Float32Array(n);
  let render=createParticleRenderer(canvas);
  let w,h,dpi,visible=false,request=0,last=0,time=motion.matches?settled:0;

  // Reuse the final blue positions from Problem. The first three observations
  // are separated so their neighborhoods can be seen growing independently.
  const first=[74,13,49,2,18,54,35];
  const batches=[[.54,3],[1.9,4],[3.08,5],[4.08,6],[4.9,8],[5.57,10],
    [6.14,14],[6.61,16],[7.02,20],[7.36,21],[7.65,20]];
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const u=(i-99.5)/columns,v=(j-49.5)/rows;
    const goal=.5+.29*sin(8*u+3.5*v+.3)+.151*cos(3.55*u-5.7*v+.92)+.025*cos(12*u-4*v);
    const p={u,v,goal,start:Infinity,capacity:0,major:!(i%2||j%2)};
    // Keep the unobserved grid airy even where perspective compresses
    // rows into lines. The outer edges dissolve into the page.
    const edge=smooth((.5-Math.abs(u))/.12)*smooth((.5-Math.abs(v))/.22);
    p.haze=(.12+.88*edge)*(.26+.15*(v+.5))*(j%2 ? .16 : 1);
    points.push(p);
    const rank=feedbackRank(i,j);
    if(rank>=0&&rank<127){
      const order=first.indexOf(rank);
      p.order=order<0?rank+first.length:order;
      sources.push(p);
    }
  }
  sources.sort((a,b)=>a.order-b.order);
  let index=0;
  for(const [start,size] of batches){
    for(let i=0;i<size;i++)sources[index++].start=start+.25*i/size;
  }

  // Precompute local influence and propagation delay once. Each new
  // observation rises first. Its predictions spread outward a moment later.
  const radius=.212;
  for(const source of sources){
    const keys=[],strengths=[],arrivals=[];
    for(let k=0;k<n;k++){
      const p=points[k],du=p.u-source.u,dv=(p.v-source.v)*.55;
      const r=sqrt(du*du+dv*dv)/radius;
      if(r>=1)continue;
      const strength=(1-r*r)**3;
      keys.push(k);strengths.push(strength);
      arrivals.push(source.start+.034+.46*smooth(r));
      p.capacity+=strength;
    }
    source.keys=new Uint16Array(keys);
    source.strengths=new Float32Array(strengths);
    source.arrivals=new Float32Array(arrivals);
  }
  let complete=false;
  function accumulate(){
    if(complete&&time>=settled)return;
    complete=time>=settled;
    weight.fill(0);total.fill(0);remaining.fill(1);
    for(const {start,goal,keys,strengths,arrivals} of sources){
      if(time<start)break;
      for(let i=0;i<keys.length;i++){
        const k=keys[i];
        const influence=strengths[i]*ease((time-arrivals[i])/.97);
        remaining[k]*=1-influence;
        weight[k]+=influence;
        total[k]+=influence*goal;
      }
    }
  }

  function draw(){
    if(!w||!h)return;
    accumulate();
    const portrait=w<1.5*h;
    const width=Math.min(.89*w,h*(portrait?1.56:2.68));
    const height=Math.min(.82*h,width*(portrait ? .91 : .47));
    const scale=Math.min(1.36,Math.max(.71,width/932))*dpi;
    const angle=-.21-.125*sin(2*PI*time/cycle+.15);
    const ca=cos(angle),sa=sin(angle);
    const merge=ease((time-7.7)/1.56);
    const lift=ease(time/5.7);
    const reveal=.60+.40*ease(time/1.52)*ease((cycle-time)/1.5);
    let count=0;
    for(let k=0;k<n;k++){
      const p=points[k];
      if(width<580&&!p.major)continue;
      const {u,v,goal,start,capacity}=p;
      const depth=v+.5;
      const across=u*ca-.55*v*sa;
      const along=u*sa+.55*v*ca;
      const age=time-start;
      const observed=ease(age/.69);
      const mass=weight[k];
      // Combine overlapping neighborhoods without snapping the first
      // prediction to full height as soon as the sample arrives.
      const support=1-remaining[k];
      const local=mass?total[k]/mass:0;
      const accuracy=smooth((mass/capacity-.06)/.9);
      // Sparse evidence produces broad, imperfect local estimates. More
      // support corrects both high and low estimates, leaving a small residual.
      const coarse=.94*local+.024;
      const estimate=mix(support*coarse,goal,.96*accuracy);
      const reset=1-ease((time-9.83-.36*(u+.5))/1.8);
      // The marker and the surrounding surface share the same rise.
      const z=mix(estimate,goal*support,observed)*reset;
      const projection=1/(1-.32*along-.05*z);
      const x=width*.92*across*projection;
      const y=height*((.72*along-.59*z)*projection+.135+.104*lift*reset);

      // Ink for unknowns, sky blue for predictions, deep blue for direct
      // observations. Both their size and their color agree at convergence.
      const direct=observed*(1-merge);
      const pulse=direct*(1-ease((age-.36)/1.06));
      const blue=Math.max(observed,smooth(1.6*support));
      const tint=blue*reset*(2-reset);
      const tone=mix(mix(.02,.68,accuracy),1,direct);
      const opacity=mix(p.haze*reveal,mix(.68,.96,Math.max(direct,accuracy)),blue*reset*reset);
      const diameter=1.44+.32*blue*reset+3.64*direct+3.7*pulse;
      vertices[count++]=2*x/w;
      vertices[count++]=-2*y/h;
      vertices[count++]=scale*projection*diameter;
      vertices[count++]=opacity;
      vertices[count++]=tint;
      vertices[count++]=mix(depth,tone,tint);
    }
    render(vertices,count);
  }

  function tick(now){
    const dt=last?Math.min(.1,(now-last)/1000):0;
    last=now;
    time=(time+dt)%cycle;
    draw();
    request=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(request);
    last=0;
    if(visible&&!motion.matches&&!document.hidden&&!one('dialog[open]'))request=requestAnimationFrame(tick);
  }
  new ResizeObserver(()=>{
    w=canvas.clientWidth;h=canvas.clientHeight;
    dpi=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);
    draw();
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.intersectionRatio>=.28;
    if(!entry.isIntersecting&&!motion.matches&&time!==0){
      time=0;draw();
    }
    sync();
  },{threshold:[0,.28]}).observe(canvas);
  all('dialog').forEach(d=>new MutationObserver(sync).observe(d,{attributes:true,attributeFilter:['open']}));
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',()=>{
    time=motion.matches?settled:0;
    draw();sync();
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(request)});
  canvas.addEventListener('webglcontextrestored',()=>{render=createParticleRenderer(canvas);draw();sync()});
})();
