// The surface is illustrative. Readouts come from the three runs in Table 10.
(() => {
  'use strict';
  const canvas=one('#field'), about=one('#signal-about'), info=one('#signal-details');
  const track=one('.signal-track'), selectors=all('.signal-track button');
  const metrics=[one('#task-count'),one('#signal-count')];
  const samples=all('#signal-details tbody tr').map(row=>Array.from(row.cells,cell=>cell.textContent));
  // One dot per 200 configurations. The fraction highlighted in blue
  // is normalized to the mean effective feedback of the first run.
  const highlights=samples.map(([pool,value])=>
    Math.round(Number(pool.replaceAll(',',''))/200*Number(value)/Number(samples[0][1])));
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>(x=clamp(x),x*x*(3-2*x));
  const {sin,cos,PI}=Math;
  const stride=6; // clip x/y, diameter in pixels, opacity, signal, depth
  let vertices,width,height,dpi,cols,rows,seeds,render;

  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight;
    dpi=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpi);canvas.height=Math.round(height*dpi);
    cols=200;rows=100;
    vertices=new Float32Array(cols*rows*stride);
    seeds=new Float32Array(cols*rows);
    let state=3971;
    for(let i=0;i<seeds.length;i++){
      state=state*16807%2147483647;
      seeds[i]=state/2147483647;
    }
    draw();
  }

  // A 20 by 8 lattice becomes 100 by 50, then 200 by 100. These are
  // exactly the ratios of the task pools. A subset keeps its blue color.
  function surface(time,level){
    const t=time*.46;
    const mobile=width<1.5*height;
    const first=smooth(level),last=smooth(level-1);
    const spread=mobile ? .73+.12*first+.15*last : .63+.19*first+.18*last;
    const blue=highlights[0]+(highlights[1]-highlights[0])*first+(highlights[2]-highlights[1])*last;
    const w=Math.min(width*.89,height*(mobile?1.56:2.65));
    const h=Math.min(height*.79,w*(mobile ? .83 : .46));
    const size=dpi*Math.min(1.35,Math.max(.71,w/925));
    const yaw=(-.153+.147*sin(t*.67))*first-.076;
    const wave=.245+.755*first;
    const cy=cos(yaw),sy=sin(yaw);
    let count=0;
    for(let j=0;j<rows;j++){
      const v=(j-49.5)/100;
      const depth=v+.5;
      for(let i=0;i<cols;i++){
        const u=(i-99.5)/200,rand=seeds[j*cols+i];
        const rank=feedbackRank(i,j),anchor=rank>=0;
        const middle=j%2===0&&i%2===0;
        const signal=anchor?smooth(blue-rank):0;
        const delay=.27*Math.hypot(u,v)+.13*rand;
        const birth=anchor?1:smooth((level-(middle?0:1)-delay)/.68);
        if(birth<.001)continue;
        const x=u+.01*cos(v*4+t*.55);
        const a=7.25*x+3.9*v-t+.34;
        const b=3.55*x-6.2*v+t*.78+.75;
        const z=wave*(.143*sin(a)+.064*cos(b)+.018*sin(2*b+a+t));
        const across=x*cy-.55*v*sy;
        const along=x*sy+.55*v*cy;
        const projection=1/(1-.34*along-.075*z);
        const px=across*projection*spread*w*.91;
        const y=(along*.83-z)*projection;
        const py=(y*(1-.29*y*y)-.024)*h;
        const ink=.5+.42*depth+.15*sin(b)-.19*z;
        const strength=birth*(ink+(1-ink)*signal);
        const gray=(2.6-1.02*last)*(.45+.55*birth);
        const d=gray+(8.25-3.25*first-.90*last-gray)*signal;
        vertices[count++]=px*2/width;
        vertices[count++]=-py*2/height;
        vertices[count++]=d*size*projection;
        vertices[count++]=strength;
        vertices[count++]=signal;
        vertices[count++]=depth;
      }
    }
    render(vertices,count);
  }

  // The waves run independently of pool size. Trace a smooth round trip
  // through the three observations, with no hard cut at the last one.
  const duration=8;
  let time=0,phase=motion.matches?duration:0,running=!motion.matches;
  let visible=false,raf=0,last=0,selected=-1,seek=null,drag=null;
  const position=()=>1-cos(PI*phase/duration);
  function draw(){
    if(!width||!height)return;
    const level=position();
    surface(time,level);
    const step=seek?seek.index:Math.round(level);
    if(step!==selected){
      selected=step;
      metrics.forEach((node,i)=>node.textContent=samples[step][i]);
      setGroup('.signal-track',step);
    }
    const strength=seek||!running?1:smooth((.5-Math.abs(level-step))*16);
    about.style.opacity=strength;
    selectors.forEach((button,i)=>button.style.setProperty('--weight',smooth(1-Math.abs(level-i))));

  }
  function tick(now){
    const dt=last?Math.min(.1,(now-last)/1000):0;
    last=now;time+=dt;
    if(seek){
      seek.progress+=dt/seek.duration;
      phase=seek.start+(seek.target-seek.start)*smooth(seek.progress);
      if(seek.progress>=1)seek=null;
    }else phase=(phase+dt)%(duration*2);
    draw();
    if(running||seek)raf=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(raf);last=0;
    if((running||seek)&&visible&&!document.hidden&&!one('dialog[open]'))raf=requestAnimationFrame(tick);
  }
  selectors.forEach((button,index)=>button.onclick=()=>{
    const start=Math.min(phase,2*duration-phase),target=index*duration/2;
    seek=null;
    if(motion.matches||!visible||Math.abs(start-target)<.01)phase=target;
    else seek={start,target,index,progress:0,duration:.55+.1*Math.abs(target-start)};
    draw();sync();
  });
  // Tapping a marker selects a measured run. Drag the rail to preview
  // intermediate densities without introducing interpolated measurements.
  function scrub(e){
    const b=track.getBoundingClientRect();
    const x=clamp((e.clientX-b.left-21)/(b.width-42));
    seek=null;phase=duration*Math.acos(1-2*x)/PI;
    draw();sync();
  }
  track.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return;
    drag={id:e.pointerId,start:e.clientX,sliding:false};
  });
  track.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||!e.buttons)return;
    if(!drag.sliding&&Math.abs(e.clientX-drag.start)<4)return;
    if(!drag.sliding){track.setPointerCapture(e.pointerId);drag.sliding=true;running=false}
    scrub(e);
  });
  track.addEventListener('click',e=>{
    if(drag?.sliding)e.stopPropagation();
    else if(e.target===track)scrub(e);
    drag=null;
  },true);
  track.addEventListener('lostpointercapture',()=>{
    if(drag?.sliding){running=!motion.matches;sync()}
    drag=null;
  });
  about.onclick=()=>info.showModal();
  info.onclick=e=>{
    const b=info.getBoundingClientRect();
    if(e.target===info&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))info.close();
  };
  all('dialog').forEach(d=>new MutationObserver(sync).observe(d,{attributes:true,attributeFilter:['open']}));
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',()=>{
    running=!motion.matches;seek=null;
    if(!running)phase=duration;
    draw();sync();
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf)});
  canvas.addEventListener('webglcontextrestored',()=>{render=createParticleRenderer(canvas);resize();sync()});
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;sync();
  }).observe(canvas);
  render=createParticleRenderer(canvas);
  new ResizeObserver(resize).observe(canvas);
  resize();
})();
