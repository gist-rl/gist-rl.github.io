// Offline checks of probability estimates. All values are simulation means.
(() => {
  'use strict';
  const plot=one('#audit-plot'),tabs=one('.audit-tabs'),details=one('#audit-details');
  const {shared,counts,replay}=study.evidence;
  const methods=study.methods.filter(({key})=>key in shadowReplay);
  const modes=['shadow','counts','replay'];
  const fixed=v=>v.toFixed(4);
  const bestBaseline=Math.min(...methods.filter(m=>m.key!=='GIST').map(m=>shadowReplay[m.key].error));
  const reduction=Math.round(100*(1-shadowReplay.GIST.error/bestBaseline));
  const reductions=counts.map(row=>Math.round(100*(1-row.gist/row.sgs)));
  const summaries=[
    `On quadruped tasks, GIST cut squared error by <strong>${reduction}%</strong> vs. GSGS.`,
    `Using the same counts, GIST cut squared error by <strong>${Math.min(...reductions)}–${Math.max(...reductions)}%</strong> vs. SGS.`,
    'In replay, GIST beat all three full-data baselines with <strong>10% of the feedback.</strong>'
  ];
  let mode=0;

  // Each row is a population-weighted distribution of signed residuals.
  // Only horizontal position measures error. Vertical spread separates dots.
  function drawClouds(){
    all('#audit-plot canvas').forEach((canvas,i)=>{
      const {key,color}=methods[i],bins=shadowReplay[key].bins;
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if(!width||!height)return;
      const dpi=Math.min(2,devicePixelRatio||1);
      canvas.width=Math.round(width*dpi);
      canvas.height=Math.round(height*dpi);
      const ctx=canvas.getContext('2d');
      ctx.scale(dpi,dpi);
      ctx.fillStyle=color;
      const dots=Math.min(2600,Math.max(850,Math.round(width*3)));
      const radius=Math.min(1.66,Math.max(1.02,width*.0021));
      let seed=7431;
      function rand(){seed=seed*16807%2147483647;return seed/2147483647}
      let sum=0,placed=0;
      for(let bin=0;bin<bins.length;bin++){
        sum+=bins[bin];
        const count=Math.round(dots*sum/10000)-placed;
        if(!count)continue;
        let density=0;
        for(let j=bin-6;j<=bin+6;j++)density+=bins[j]||0;
        const spread=height*.47*Math.pow(density/10000,.17);
        const x=radius+(width-2*radius)*bin/(bins.length-1);
        for(let j=0;j<count;j++){
          const y=height/2+spread*(2*rand()-1);
          ctx.globalAlpha=.43+.40*rand();
          ctx.beginPath();ctx.arc(x,y,radius*(.65+.55*rand()),0,2*Math.PI);ctx.fill();
        }
        placed+=count;
      }
    });
  }

  const row=(i,name,body,score,accent=false)=>`
    <div class="audit-row${accent?' focal':''}" style="--delay:${i*70}ms">
      <span class="audit-name">${name}</span>${body}<strong class="audit-score">${score}</strong>
    </div>`;
  function shadow(){
    return `<div class="audit-labels"><span>Method</span><span>Prediction error</span><span>Squared error ↓</span></div>
      ${methods.map(({key,label},i)=>row(i,label,
        '<div class="error-cloud"><canvas aria-hidden="true"></canvas></div>',
        fixed(shadowReplay[key].error),key==='GIST')).join('')}
      <div class="error-scale"><span>Too low</span><span>Exact</span><span>Too high</span></div>`;
  }

  function paired(){
    return `<div class="audit-labels"><span>Task pool</span>
      <span class="count-key"><b>GIST</b><span>Squared error ↓</span><b>SGS</b></span>
      <span aria-label="GIST rollout AUROC on locked tasks, higher is better"><span class="auc-label">GIST </span>AUROC ↑</span></div>
      ${counts.map(({robot,pool,sgs,gist,auc},i)=>row(i,`${robot} <small>${pool}</small>`,
        `<div class="pair-track">
          <div class="pair" style="left:${100*gist/.32}%;right:${100*(1-sgs/.32)}%">
            <span class="gist-end"><span>${fixed(gist)}</span></span>
            <span class="sgs-end"><span>${fixed(sgs)}</span></span>
          </div>
        </div>`,auc.toFixed(3))).join('')}`;
  }

  function retained(){
    // A fixed permutation keeps exactly ten widely spaced marks in blue.
    const grid=Array.from({length:100},(_,i)=>`<i class="${(i*37)%100<10?'kept':'masked'}" style="--order:${i*43%100}"></i>`).join('');
    return `<div class="audit-labels"><span>Method</span><span>Feedback kept</span>
      <span>Mean squared error ↓</span></div>
      ${methods.map(({key,label,color},i)=>{
        const focus=key==='GIST',error=replay[key][focus?2:0];
        return row(i,label,`<div class="mask"><div class="mask-grid" aria-hidden="true">${grid}</div>
          <b>${focus?10:100}%</b></div>
          <div class="replay-rail" aria-hidden="true"><div style="width:${error/.08*100}%;background:${color}"></div></div>`,
          fixed(error),focus);
      }).join('')}`;
  }

  function table(headings,rows){
    return '<table><thead><tr>'+headings.map(h=>'<th scope="col">'+h+'</th>').join('')+
      '</tr></thead><tbody>'+rows.map(([name,...cells])=>'<tr><th scope="row">'+name+
      '</th>'+cells.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }

  function info(){
    const titles=['One history, four estimates','Counts without timestamps','Replaying less feedback'];
    one('#audit-heading').textContent=titles[mode];
    const body=one('#audit-info');
    body.dataset.view=modes[mode];
    if(mode===0){
      const quad=['Quadruped 104K',...methods.map(({key})=>fixed(shadowReplay[key].error))];
      const other=shared.map(d=>[d.pool,...methods.map(({key})=>fixed(d[key]))]);
      body.innerHTML=`<p>Each method saw the same quadruped training history. We compared its predictions with the success rate from 16 attempts per task under a frozen policy.</p>
        <p>The center line marks a perfect match. The scale runs from −100 to +100 percentage points. Here is the squared error for all five task pools.</p>
        ${table(['Pool',...methods.map(m=>m.label)],[quad,...other])}
        <p class="note">Table 12 · Three seeds. The quadruped plot summarizes 1,024 tasks at each of three checkpoints per seed. Dots show the weighted distribution in half-point bins. The other pools use the final checkpoint. Scores correct for rollout noise. GSGS is Grid-SGS.</p>`;
    }else if(mode===1){
      body.innerHTML=`<p>GIST received task descriptions and the success and attempt counts recorded by SGS. It had no timestamps or extra attempts.</p>
        <p>AUROC measures how well GIST ranks successful rollouts above failures on tasks that SGS scored zero. SGS ties them all at 0.500 AUROC.</p>
        ${table(['Pool','SGS','GIST','AUROC'],counts.map(d=>[d.robot+' '+d.pool,fixed(d.sgs),fixed(d.gist),d.auc.toFixed(3)]))}
        <p class="note">Table 13 · Mean over three seeds. Squared error covers the full pool. For ranking, quadruped tasks failed early and went at least 4,000 updates without a retry. Other pools use all zero-scored tasks. For Arm 4M, all three seeds use the 6,000-update checkpoint.</p>`;
    }else{
      body.innerHTML=`<p>We randomly masked recorded quadruped outcomes during offline replay. The robot’s training budget stayed fixed.</p>
        <p>Each dot represents 1% of the record. The chart compares GIST at 10% with three baselines at 100%. Here are the mean squared errors at every retention level.</p>
        ${table(['Method','100%','25%','10%'],methods.map(({label,key})=>[label,...replay[key].map(fixed)]))}
        <p class="note">Table 20 · Three checkpoints and three seeds. Two random masks at 10% and 25%. This metric uses rollout means without the noise correction in Shadow eval.</p>`;
    }
  }

  function select(index){
    mode=index;
    setGroup('.audit-tabs',mode);
    tabs.style.setProperty('--active',mode*100+'%');
    one('#audit-caption').innerHTML=summaries[mode];
    plot.dataset.view=modes[mode];
    plot.innerHTML=[shadow,paired,retained][mode]();
    if(mode===0)drawClouds();
  }
  all('.audit-tabs button').forEach((button,i)=>button.onclick=()=>{if(i!==mode)select(i)});
  one('#audit-about').onclick=()=>{info();details.showModal();details.scrollTop=0};
  details.addEventListener('click',e=>{
    if(e.target!==details)return;
    const r=details.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)details.close();
  });
  new IntersectionObserver(([entry])=>{
    plot.classList.toggle('in-view',entry.intersectionRatio>.18);
  },{threshold:[0,.2]}).observe(plot);
  new ResizeObserver(drawClouds).observe(plot);
  select(Math.max(0,modes.indexOf(new URLSearchParams(location.search).get('audit'))));
})();
