// All translations in metres. Local-to-parent rigid transforms, row-major 3 x 4.
(() => {
'use strict';
const {sin,cos,sqrt,PI,acos,asin,atan2,hypot}=Math;
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
const mix=(a,b,t)=>a+t*(b-a);
const smooth=t=>(t=clamp(t),t*t*(3-2*t));
const quint=t=>(t=clamp(t),t*t*t*(10+t*(6*t-15)));
const ease=(t,a,b)=>quint((t-a)/(b-a));
const between=(a,b)=>mix(a,b,Math.random());
const rad=d=>d*PI/180;
const Rz=a=>[cos(a),-sin(a),0,0,sin(a),cos(a),0,0,0,0,1,0];
const Ry=a=>[cos(a),0,sin(a),0,0,1,0,0,-sin(a),0,cos(a),0];
const Rx=a=>[1,0,0,0,0,cos(a),-sin(a),0,0,sin(a),cos(a),0];
const T=(x=0,y=0,z=0)=>[1,0,0,x,0,1,0,y,0,0,1,z];
const pos=a=>[a[3],a[7],a[11]];
function mul(a,b){
  const c=new Array(12);
  for(let i=0;i<12;i+=4){
    for(let j=0;j<4;j++)c[i+j]=a[i]*b[j]+a[i+1]*b[j+4]+a[i+2]*b[j+8]+(j===3?a[i+3]:0);
  }
  return c;
}
const chain=(a,...items)=>items.reduce(mul,a);
const point=(m,x,y,z)=>[m[0]*x+m[1]*y+m[2]*z+m[3],m[4]*x+m[5]*y+m[6]*z+m[7],m[8]*x+m[9]*y+m[10]*z+m[11]];
const select=xs=>xs[Math.floor(Math.random()*xs.length)];
function bag(xs){
  let remain=[],last;
  return ()=>{
    if(!remain.length)remain=xs.slice();
    let k;
    do k=Math.floor(Math.random()*remain.length);while(remain.length>1&&remain[k]===last);
    return last=remain.splice(k,1)[0];
  };
}

// Continuous turning gait. During stance a paw moves opposite the body's
// translation and yaw. During swing it clears the floor and leads the body.
const moves=bag(['run','walk','jump']);
const dog={heading:rad(25),time:0,phase:.04,duration:2.9,move:'walk',turn:rad(-64),speed:.57,run:0,x:0,y:0,cx:0,cy:0};
function stepDog(dt){
  const d=dog;
  d.time+=dt;
  if(d.time>=d.duration){
    d.time-=d.duration;
    const previous=d.move;
    do d.move=moves();while(d.move===previous);
    d.duration=d.move==='jump'?1.94:d.move==='walk'?between(2.65,4.15):between(2.2,3.45);
    d.turn=rad(d.move==='jump'?between(-24,24):between(50,143)*select([-1,1]));
  }
  const p=d.time/d.duration;
  const yawSpeed=d.turn*6*p*(1-p)/d.duration;
  d.heading+=yawSpeed*dt;
  const jumping=d.move==='jump',run=d.move==='run';
  const follow=1-Math.exp(-dt*6);
  d.run=mix(d.run,run?1:0,follow);
  d.speed=mix(d.speed,jumping?0:run?1.8:.56,follow);
  const freq=1.08+d.run*1.2;
  d.phase=(d.phase+dt*freq)%1;
  const speed=d.speed*(jumping?1-ease(p,0,.17):1);
  const travel=jumping?1-ease(p,0,.18):clamp(d.speed/.56);
  const takeoff=.33,landing=.615,air=clamp((p-takeoff)/(landing-takeoff));
  const duration=(landing-takeoff)*d.duration;
  const flight=jumping?4*air*(1-air):0;
  const crouch=jumping?(ease(p,.09,.245)-ease(p,.245,takeoff))+.88*(ease(p,landing,landing+.08)-ease(p,landing+.08,.94)):0;
  const jump=flight*9.81*duration*duration/8;
  const bob=travel*(.013+.019*d.run)*cos(4*PI*d.phase+.58);
  const pitch=(jumping?-.22*sin(2*PI*air)-.08*crouch:0)+travel*.027*sin(d.phase*PI*4);
  const roll=.035*cos(2*PI*d.phase)*travel-yawSpeed*travel*.04;
  const z=.582+bob-.156*crouch+jump+.016*d.run;
  // The camera tracks the animal on a shallow orbit, leaving a small amount of travel in frame.
  const forward=speed+(jumping?1.05*(ease(p,.20,takeoff)-ease(p,landing,.85)):0);
  d.x+=dt*forward*cos(d.heading);d.y+=dt*forward*sin(d.heading);
  const tracking=1-Math.exp(-dt*14);
  d.cx=mix(d.cx,d.x,tracking);d.cy=mix(d.cy,d.y,tracking);
  const root=chain(T(d.x-d.cx,d.y-d.cy,z),Rz(d.heading));
  const tilt=mul(Rx(roll),Ry(pitch)),body=mul(root,tilt);
  const links=[body],shadows=[[0,0,0,.68,.37,.115-.060*flight]];
  for(let i=0;i<4;i++){
    const f=i%2===0?1:-1, side=i<2?1:-1;
    const offset=[0,.24,.5,.74][i]+d.run*[0,.25,0,.25][i];
    const ph=(d.phase+offset)%1, duty=.69-.26*d.run;
    const swing=clamp((ph-duty)/(1-duty));
    const ahead=(duty*.5-ph+smooth(swing))/freq;
    const yaw=yawSpeed*ahead*travel;
    const lift=Math.sin(PI*swing)**2*travel;
    const fx=f*(.448-.075*flight),fy=side*.305;
    const wx=fx*cos(yaw)-fy*sin(yaw)+speed*ahead*(Math.abs(yaw)<1e-4?1:sin(yaw)/yaw);
    const wy=fx*sin(yaw)+fy*cos(yaw)+speed*ahead*(Math.abs(yaw)<1e-4?0:(1-cos(yaw))/yaw);
    const wz=.034+lift*(.093+.072*d.run)+jump+flight*(.11+.035*f);
    const vz=wz-z;
    // Inverse body roll and pitch, then solve the abduction and planar two-link triangle.
    const x=tilt[0]*wx+tilt[4]*wy+tilt[8]*vz;
    const y=tilt[1]*wx+tilt[5]*wy+tilt[9]*vz;
    const zz=tilt[2]*wx+tilt[6]*wy+tilt[10]*vz;
    const a=x-f*.373,b=y-side*.109,c=side*.20875;
    const r=hypot(b,zz);
    const alpha=atan2(b,-zz)-asin(clamp(c/r,-1,1));
    const h=sqrt(Math.max(.001,r*r-c*c));
    const upper=.285,lower=hypot(.1,.39246),length=clamp(hypot(a,h),.15,upper+lower-.002);
    const axis=atan2(-a,h);
    const theta=axis+f*acos(clamp((length*length+upper*upper-lower*lower)/(2*length*upper),-1,1));
    const beta=axis-f*acos(clamp((length*length+lower*lower-upper*upper)/(2*length*lower),-1,1))+f*atan2(.1,.39246);
    const hip=chain(body,T(.304*f,.109*side,0),Rx(alpha));
    const thigh=chain(hip,T(.069*f,.006*side,0),Ry(theta));
    const knee=chain(hip,T(.069*f-.285*sin(theta),.1865*side,-.285*cos(theta)),Ry(beta));
    links[i+1]=mul(hip,Rz(f>0?0:PI));
    links[i+5]=mul(thigh,Rz(-side*PI/2));
    links[i+9]=mul(knee,Rz(side*PI/2));
    links[i+13]=mul(knee,T(f*.1,side*.02225,-.39246));
    const paw=pos(links[i+13]);
    shadows.push([paw[0],paw[1],0,.09,.07,.37*Math.exp(-Math.max(0,paw[2]-.035)*18)]);
  }
  return {links,shadows,center:[0,0,.474+.14*jump],span:1.93,az:-PI/2,el:rad(15),name:d.move};
}

// SharpaWave. Palm and fingers use the original 22-joint model.
const long=[.02,0,.055,.03],fold=[1.28,0,1.5,1.07];
function handPose(thumb,...digits){
  return [...thumb,...digits[0],...digits[1],...digits[2],.067,...digits[3]];
}
const tuck=[1.416,-.049,.511,-.336,1.006],free=[.28,.11,.19,.08,.29];
const gestures={
  five:handPose(free,[0,-.27,.05,.06],[0,-.04,.03,.04],[.04,.143,.08,.05],[.07,.3,.06,.09]),
  one:handPose(tuck,[0,-.045,.03,.045],fold,fold,fold),
  peace:handPose(tuck,[.06,-.296,.052,.03],[.02,.194,.062,.04],fold,fold),
  three:handPose([1.27,.18,.63,-.08,.74],[.08,-.24,.08,.055],long,[.07,.195,.055,.04],fold),
  four:handPose([1.71,.17,.63,.09,.69],[.035,-.21,.04,.03],long,[.04,.115,.06,.06],[.095,.29,.09,.08]),
  fist:handPose(tuck,fold,fold,fold,fold),
  six:handPose([.12,.15,.06,.06,.15],fold,fold,fold,[.07,.32,.06,.03]),
  seven:handPose([.919,.123,.289,-.07,.29],[1.03,-.075,.27,.19],[1.068,-.09,.265,.155],fold,fold),
  eight:handPose([-.112,-.22,0,.1,.05],[.01,.035,.065,.05],fold,fold,fold),
  nine:handPose(tuck,[-.135,-.105,1.32,1.2],fold,fold,fold)
};

// Framing in hand coordinates. A positive elevation keeps the open wrist
// facing away even as the hand rotates between the palm and side views.
const handViews={
  // azimuth, elevation, roll, horizontal center, vertical center, width
  default:[rad(6),rad(6),.04,0,.105,.277],
  fist:[rad(-9),rad(12),.03,.006,.087,.232],
  seven:[rad(79),rad(15),rad(-21),-.002,.08,.218],
  eight:[rad(-10),.11,.14+rad(30),-.016,.094,.268],
  nine:[rad(45),.14,.11,-.014,.090,.218]
};
function sampleAngles(from,to,phase){
  const start=gestures[from],end=gestures[to];
  const amount=ease(phase,.055,.945);
  // The V sign uses one common clock for every finger in both directions.
  // A finger which is already in position stays there.
  if(from==='peace'||to==='peace')return start.map((v,i)=>mix(v,end[i],amount));
  return start.map((v,i)=>{
    if(i>=5||v===end[i])return mix(v,end[i],amount);
    const lift=ease(phase,0,.4),close=ease(phase,.36,1);
    return mix(mix(v,free[i],lift),end[i],close);
  });
}
const shuffleDigits=bag(['seven','eight','nine']);
const firstTour=bag(['one','three','four','five','six','fist']);
const signs=bag(Object.keys(gestures));
const hand={count:0,time:0,hold:1.28,name:'peace',from:'five',duration:1.04};
function stepHand(dt){
  const h=hand;
  h.time+=dt;
  if(h.time>=h.hold+h.duration){
    h.time-=h.hold+h.duration;
    h.from=h.name;
    h.count++;
    if(h.count<=3)h.name=shuffleDigits();
    else if(h.count<=9)h.name=firstTour();
    else {do h.name=signs();while(h.from===h.name)}
    h.hold=between(1.15,1.84);
    const yaw=name=>(handViews[name]||handViews.default)[0];
    h.duration=1.04+.21*Math.abs(yaw(h.name)-yaw(h.from));
  }
  const phase=clamp(h.time/h.duration),blend=quint(phase);
  const start=handViews[h.from]||handViews.default;
  const end=handViews[h.name]||handViews.default;
  const [az,el,bank,x,z,span]=start.map((v,i)=>mix(v,end[i],blend));
  const q=sampleAngles(h.from,h.name,phase);
  // Tilt around the line of sight at the wrist joint. The camera stays
  // above the end plane at every angle without changing the mesh.
  const roll=bank+.012*sin(h.time*2*PI/(h.duration+h.hold));
  const wrist=chain(T(0,0,.004),Rz(az),Ry(-el),Rx(roll),Ry(el),Rz(-az));
  const links=[];let k=0;
  for(const [parent,rest,axes] of robotRigs.bones) {
    let local=mul(parent<0?wrist:links[parent],rest);
    for(const [lo,hi] of axes)local=mul(local,Rz(clamp(q[k++],lo,hi)));
    links.push(local);
  }
  return {links,shadows:[[0,0,0,.062,.047,.14]],
    center:[-x*sin(az),x*cos(az),z],span,az,el,name:h.name};
}

// A vertical Panda grasp. Solve two effective planar links in the radial
// plane and compensate the base yaw at the wrist to keep the block level.
const pads=[[.59,-.245],[.51,-.072],[.42,.10],[.34,.243]];
const parts=[{height:.068,half:.034,yaw:0},{height:.052,half:.032,yaw:.32},{height:.056,half:.032,yaw:0}];
const pileHeight=ids=>ids.reduce((z,j)=>z+parts[j].height,0);
const arm={time:0,stacks:[[0],[2],[],[1]],building:true,hub:3,lastPad:-1,lastYaw:0};
function nextLift(){
  const a=arm;
  if(a.item!==undefined){
    a.stacks[a.to].push(a.item);
    parts[a.item].yaw=a.outYaw;
    a.lastPad=a.to;a.lastYaw=a.outYaw;
    if(a.stacks[a.hub].length===3)a.building=false;
    else if(!a.building&&a.stacks[a.hub].length===1){
      a.building=true;
      a.hub=select(a.stacks.map((stack,i)=>stack.length&&i!==a.hub?i:-1).filter(i=>i>=0));
    }
  }
  const occupied=[],empty=[];
  a.stacks.forEach((s,i)=>(s.length?occupied:empty).push(i));
  if(a.building){
    const choices=occupied.filter(i=>i!==a.hub);
    a.from=a.lastPad<0?0:select(choices);
    a.to=a.hub;
  }else{
    a.from=a.hub;a.to=select(empty);
  }
  a.item=a.stacks[a.from].pop();
  const shape=parts[a.item];
  a.start=pads[a.from];a.end=pads[a.to];
  a.rest=a.lastPad<0?a.start:pads[a.lastPad];
  a.sourceZ=pileHeight(a.stacks[a.from])+shape.height/2;
  a.destZ=pileHeight(a.stacks[a.to])+shape.height/2;
  a.inYaw=shape.yaw;
  a.outYaw=(a.inYaw<0?1:-1)*between(.25,.97);
  a.peak=a.building?between(.356,.437):between(.308,.385);
  a.arc=between(-.034,.045);
  a.duration=between(4.32,5.38);
  a.settle=a.building&&a.stacks[a.to].length===2?.76:0;
}
nextLift();
function stepArm(dt){
  const a=arm;
  a.time+=dt;
  if(a.time>=a.duration+a.settle){
    a.time-=a.duration+a.settle;nextLift();
  }
  const p=clamp(a.time/a.duration);
  // Each move begins over the previous release, then reaches for the next piece.
  const seek=ease(p,0,.215),carry=ease(p,.43,.755);
  const path=Math.sin(PI*carry);
  const [x,y]=a.start.map((v,i)=>mix(mix(a.rest[i],v,seek),a.end[i],carry)+(i===0?path*a.arc:0));
  const grasp=ease(p,.208,.345),raise=ease(p,.398,.555);
  const lower=ease(p,.657,.81),clear=ease(p,.865,1);
  const tipStart=mix(.296,a.sourceZ,grasp);
  const blockZ=mix(mix(a.sourceZ,a.peak,raise),a.destZ,lower);
  const z=p<=.398?tipStart:mix(blockZ,.296,clear);
  const yaw=mix(mix(a.lastYaw,a.inYaw,seek),a.outYaw,carry);
  const closed=ease(p,.346,.393)-ease(p,.815,.864);
  const gap=mix(.0399,parts[a.item].half+.00008,closed);
  const base=atan2(y,x),r=hypot(x,y)-.088,h=z+.107+.103-.333;
  const U=hypot(.316,.0825),V=hypot(.384,.0825);
  const alpha=atan2(.0825,.316),beta=atan2(-.0825,.384);
  const elbow=acos(clamp((r*r+h*h-U*U-V*V)/(2*U*V),-1,1));
  const shoulder=atan2(r,h)-atan2(V*sin(elbow),U+V*cos(elbow))-alpha;
  const bend=beta-alpha-elbow;
  const q=[base,shoulder,0,bend,0,shoulder-bend,PI/4+base-yaw];
  const links=[T()];
  let tf=links[0];
  for(const [i,[dx,dy,dz,k]] of [[0,0,.333,0],[0,0,0,-1],[0,-.316,0,1],[.0825,0,0,1],[-.0825,.384,0,-1],[0,0,0,1],[.088,0,0,1]].entries()){
    tf=chain(tf,T(dx,dy,dz),Rx(k*PI/2),Rz(q[i]));
    links.push(tf);
  }
  const palm=chain(tf,T(0,0,.107),Rz(-PI/4));
  links.push(palm,mul(palm,T(0,gap,.0584)),mul(palm,T(0,-gap,.0584)));
  const shadows=[[0,0,0,.19,.18,.16],[0,0,0,.115,.105,.31]];
  const put=(j,x,y,z,heading,baseZ)=>{
    links[11+j]=mul(T(x,y,z),Rz(heading));
    shadows.push([x,y,baseZ,.084,.063,.30/(1+Math.abs(z-baseZ-parts[j].height/2)*23)]);
  };
  for(const [index,stack] of a.stacks.entries()){
    let surface=0;
    for(const j of stack){
      put(j,...pads[index],surface+parts[j].height/2,parts[j].yaw,surface);
      surface+=parts[j].height;
    }
  }
  // The gripper travels empty during seek and retract. A resting item must
  // stay on its support even while the hand is travelling between stations.
  const held=p>=.398 && p<=.81;
  const [bx,by]=held?[x,y]:p<.398?a.start:a.end;
  put(a.item,bx,by,blockZ,mix(a.inYaw,a.outYaw,carry),carry<.5?pileHeight(a.stacks[a.from]):pileHeight(a.stacks[a.to]));
  return {links,shadows,center:[.292,0,.383],span:1.11,az:rad(64),el:rad(15),name:'pick-place',q,gap,blockZ,closed,item:a.item};
}


// WebGL renderer. One packed, indexed mesh per rigid link. One orthographic
// studio camera for each performer. The imported shell geometry never deforms.
const colors=[
 [0.75,.78,.82],[.95,.18,.05],[.139,.149,.177],[.27,.286,.32],
 [.85,.87,.91],[.105,.145,.18],[.018,.57,.63],[1,.442,.088],
 [.92,.16,.12],[.08,.19,.32],[.85,.7,.4],[.49,.55,.62],[.94,.52,.11],
 [.2,.25,.33],[.75,.785,.833],[.39,.41,.44],[.04,.34,.8],[.2,.25,.28]
];
const vertex=`#version 300 es
layout(location=0) in vec3 aPoint;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aMaterial;
uniform mat4 model;
uniform vec2 scale;
uniform vec3 palette[18];
out vec3 normal;
out vec3 color;
out float height;
void main(){
  vec4 p=model*vec4(aPoint/60000.0,1.);
  gl_Position=vec4(p.xy*scale,-p.z*.72,1.);
  normal=normalize(mat3(model)*aNormal);
  color=palette[int(aMaterial)];
  height=p.y;
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 normal;
in vec3 color;
in float height;
out vec4 pixel;
void main(){
  vec3 n=normalize(normal);
  vec3 v=vec3(0,0,1);
  if(n.z<0.) n=-n;
  vec3 key=normalize(vec3(-.56,.83,.54));
  vec3 halfvec=normalize(key+v);
  vec3 diffuse=vec3(.39,.44,.52)*(.8+.38*n.y)+vec3(1.1,1.03,.94)*max(dot(key,n),0.);
  diffuse+=vec3(.33,.39,.48)*max(dot(n,normalize(vec3(.86,.55,-.56))),0.);
  vec3 r=reflect(-v,n);
  float s=.095*pow(max(dot(n,halfvec),0.),36.);
  s+=.14*smoothstep(.84,1.,r.y)+.095*pow(max(0.,dot(r,normalize(vec3(.89,.1,.2)))),14.);
  s+=.085*pow(1.-max(0.,n.z),4.);
  vec3 linear=color*color*diffuse+s;
  vec3 col=mix(linear,vec3(.62)+.37*(1.-exp(-2.7*max(linear-.62,vec3(0)))),step(.62,linear));
  pixel=vec4(sqrt(max(vec3(0),col)),1.);
}`;
const shadowVertex=`#version 300 es
uniform vec4 ellipse;
out vec2 uv;
void main(){
  vec2 p=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  gl_Position=vec4(ellipse.xy+ellipse.zw*p,0.,1.);
  uv=p;
}`;
const shadowPixel=`#version 300 es
precision mediump float;
uniform float alpha;
in vec2 uv;
out vec4 pixel;
void main(){pixel=vec4(.09,.115,.16,alpha*max(0.,exp(-3.45*dot(uv,uv))-.032));}
`;
function camera(frame){
  const {center,span,az:a,el:b}=frame;
  const m=[-sin(a),cos(a),0,0,-cos(a)*sin(b),-sin(a)*sin(b),cos(b),0,cos(a)*cos(b),cos(b)*sin(a),sin(b),0];
  for(let j=0;j<12;j+=4){
    for(let n=0;n<3;n++)m[j+n]/=span;
    m[j+3]=-(m[j]*center[0]+m[j+1]*center[1]+m[j+2]*center[2]);
  }
  return m;
}
function setup(canvas,packed){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:true});
  if(!gl)throw Error('Missing WebGL 2');
  function program(v,f){
    const id=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
      const sh=gl.createShader(type);
      gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(id,sh);gl.deleteShader(sh);
    }
    gl.linkProgram(id);
    if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(id));
    return id;
  }
  const lit=program(vertex,fragment),floor=program(shadowVertex,shadowPixel);
  const model=gl.getUniformLocation(lit,'model'),scale=gl.getUniformLocation(lit,'scale');
  const ellipse=gl.getUniformLocation(floor,'ellipse'),alpha=gl.getUniformLocation(floor,'alpha');
  gl.useProgram(lit);
  gl.uniform3fv(gl.getUniformLocation(lit,'palette[0]'),new Float32Array(colors.flat()));
  const meshes=robotRigs.links.map(([offset,bytes,count])=>{
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(packed,offset,bytes),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(packed,offset+bytes,count),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,false,10,0);
    gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.BYTE,true,10,6);
    gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.UNSIGNED_BYTE,false,10,9);
    return {vao,count};
  });
  const uniform=new Float32Array(16);uniform[15]=1;
  function render(frame,index,x,width,height){
    const view=camera(frame);
    const sy=2*width/height;
    gl.viewport(x,0,width,height);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    gl.useProgram(floor);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    for(const [x,y,z,w,h,a] of frame.shadows){
      const [xx,yy]=point(view,x,y,z);
      gl.uniform4f(ellipse,xx*2,yy*sy,w*2/frame.span,h*sy/frame.span*Math.max(.22,Math.abs(sin(frame.el))));
      gl.uniform1f(alpha,a);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);
    gl.useProgram(lit);
    gl.uniform2f(scale,2,sy);
    for(let i=0;i<frame.links.length;i++){
      const m=mul(view,frame.links[i]),mesh=meshes[index+i];
      for(let a=0;a<3;a++)for(let b=0;b<4;b++)uniform[4*b+a]=m[a*4+b];
      gl.uniformMatrix4fv(model,false,uniform);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
    }
    gl.bindVertexArray(null);
  }
  gl.clearColor(1,1,1,1);
  return (frames,width,height)=>{
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const first=Math.round(width*.35),last=Math.round(width*.662);
    render(frames[0],0,0,first,height);
    render(frames[1],17,first,last-first,height);
    render(frames[2],40,last,width-last,height);
  };
}
const canvas=document.querySelector('#studio'),fallback=document.querySelector('#robots');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let ready=false,running=!reduced.matches,onscreen=false,last=0,raf=0,draw=null;
const frames=[stepDog(0),stepHand(0),stepArm(0)];
function tick(t){
  const dt=last?Math.min(.05,(t-last)/1000):0;
  if(last&&t-last<1000/61){raf=requestAnimationFrame(tick);return}
  last=t;
  if(running){
    for(let i=0;i<3;i++)frames[i]=[stepDog,stepHand,stepArm][i](dt);
  }
  const width=Math.max(1,Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio||1)));
  draw(frames,width,Math.round(width*3/8));
  if(running)raf=requestAnimationFrame(tick);
}
function sync(){
  cancelAnimationFrame(raf);last=0;
  const active=onscreen&&!document.hidden&&!document.querySelector('dialog[open]');
  if(draw && active)raf=requestAnimationFrame(tick);
  if(ready&&!draw){
    if(active&&running)fallback.play().catch(err=>{if(!draw&&err.name!=='AbortError'){running=false}});
    else fallback.pause();
  }else fallback.pause();
}
const viewObserver=new IntersectionObserver(([entry])=>{
  onscreen=entry.isIntersecting;
  sync();
});
viewObserver.observe(canvas.parentElement);
const sizes=new ResizeObserver(sync);sizes.observe(canvas.parentElement);
document.addEventListener('visibilitychange',sync);
reduced.addEventListener('change',()=>{running=!reduced.matches;sync()});
document.querySelectorAll('dialog').forEach(dialog=>new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']}));
fallback.loop=true;
async function start(){
  const compressed=Uint8Array.from(atob(robotRigs.bytes),c=>c.charCodeAt(0));
  const packed=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  draw=setup(canvas,packed);
  ready=true;
  canvas.hidden=false;fallback.hidden=true;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();draw=null;canvas.hidden=true;fallback.hidden=false;sync()});
  canvas.addEventListener('webglcontextrestored',()=>{draw=setup(canvas,packed);fallback.hidden=true;canvas.hidden=false;sync()});
  sync();
}
start().catch(e=>{console.warn('Using pre-rendered models.',e.message);ready=true;draw=null;sync()});
})();
