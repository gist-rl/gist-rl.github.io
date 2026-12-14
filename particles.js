'use strict';

// 32,768 / 200 rounds to 164 anchors. Alternate 20 and 21 dots per row.
// Anchor coordinates are even so all are retained in the 1M grid.
function feedbackRank(i,j){
  if(i%2||j%2)return -1;
  const row=Math.floor((j+.5)*8/100);
  if(j!==2*Math.floor((row+.5)*6.25))return -1;
  const width=20+row%2;
  const column=Math.floor((i+1)*width/200);
  if(i!==2*Math.floor((column+.5)*100/width))return -1;
  const index=20*row+Math.floor(row/2)+column;
  return index*97%164;
}

// Project the same surface on both rendering paths. The GPU draws
// matte dots with anti-aliased edges in a single pass.
function createParticleRenderer(canvas){
  const stride=6;
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false});
  if(!gl){
    const c=canvas.getContext('2d');
    const blues=Array.from({length:32},(_,i)=>{
      const t=i/31;
      return 'rgb('+[61-60*t,153-79*t,250-61*t].map(Math.round).join(',')+')';
    });
    return (vertices,count)=>{
      c.clearRect(0,0,canvas.width,canvas.height);
      c.globalCompositeOperation='source-over';
      for(let k=0;k<count;k+=stride){
        const x=(1+vertices[k])*canvas.width*.5,y=(1-vertices[k+1])*canvas.height*.5;
        const d=vertices[k+2],blue=vertices[k+4];
        c.globalAlpha=Math.min(1,Math.max(0,vertices[k+3]));
        c.fillStyle=blue>.45?blues[Math.round(vertices[k+5]*31)]:'#33363b';
        c.beginPath();c.arc(x,y,d*.5,0,2*Math.PI);c.fill();
      }
    };
  }
  const program=gl.createProgram();
  function attach(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,'#version 300 es\n'+source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,`
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 tint;
    out vec4 light;
    void main(){
      gl_Position=vec4(pos.xy,0.,1.);
      gl_PointSize=ceil(pos.z+1.5);
      light=vec4(tint,pos.z);
    }`);
  attach(gl.FRAGMENT_SHADER,`
    precision highp float;
    in vec4 light;
    out vec4 pixel;
    void main(){
      float r=light.w*.5;
      float d=length(gl_PointCoord-.5)*ceil(light.w+1.5);
      float a=light.x*(1.-smoothstep(r-.57,r+.57,d));
      vec3 ink=mix(vec3(.36,.39,.43),vec3(.087,.095,.115),light.z);
      vec3 cobalt=mix(vec3(.24,.60,.98),vec3(.005,.29,.74),light.z);
      vec3 color=mix(ink,cobalt,light.y);
      pixel=vec4(color*a,a);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(let i=0;i<2;i++){
    gl.vertexAttribPointer(i,3,gl.FLOAT,false,stride*4,i*12);
    gl.enableVertexAttribArray(i);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  return (vertices,count)=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW,0,count);
    gl.drawArrays(gl.POINTS,0,count/stride);
  };
}
