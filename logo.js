import * as T from './lib/three.module.min.js'

// Split the actual contours of the mark into 48 trapezoidal metal fins.
const limits=[[0,15,1,64],[15,16,64,68],[16,22,68,88],[22,24,32,39],[24,32,39,64],[32,40,64,88],[40,48,88,110]]
function endpoints(i) {
  const [a,b,y0,y1]=limits.find(([a,b])=>a<=i && i<b)
  const y=y0+(i-a)*(y1-y0)/(b-a), h=(y1-y0)/(b-a)
  const left=j=>i<16?45-41*(j-1)/67:i<22?4-4*(j-68)/20:i<24?99-29*(j-32)/7:70-14*(j-39)/71
  const right=j=>i<15?77-42*(j-1)/63:i<22?55-4*(j-64)/24:i<32?99-6*(j-32)/32:i<40?108-4*(j-64)/24:89-4*(j-88)/22
  return [left(y),right(y),left(y+h),right(y+h),y,h]
}
const vertexShader=`
attribute vec4 edges;
attribute vec3 part;
uniform float t, size, emblem;
varying vec3 N,P,F;
varying float red;
mat2 turn(float a) {return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 float i=part.x;
 float wait=mod(7.*i,16.)/15.;
 float k=smoothstep(.47+.21*wait,1.01+.12*wait,t);
 float fold=smoothstep(1.04,1.14,t);
 float az=6.2831853*i/48.;
 float angle=az+3.8*t+.82*smoothstep(.12,.58,t);
 float twist=1.06+.49*sin(3.*az-5.5*t)+.22*cos(2.*az+3.4*t);
 float radius=.325+.038*sin(3.*az-5.*t);
 vec3 orbit=vec3(0.,radius,.092*sin(az*3.-3.9*t));
 orbit.xy=turn(angle)*orbit.xy;
 float roll=.48+.24*sin(6.*t);
 orbit.yz=turn(roll)*orbit.yz;
 orbit.xz=turn(.34*cos(t*7.))*orbit.xz;
 vec3 s=position.xyz;
 vec3 p=s*vec3(.147,.312,.018);
 vec3 n=normal;
 p.xz=turn(twist)*p.xz;
 n.xz=turn(twist)*n.xz;
 p.xy=turn(angle)*p.xy;
 n.xy=turn(angle)*n.xy;
 p.yz=turn(roll)*p.yz;
 n.yz=turn(roll)*n.yz;
 p.xz=turn(.34*cos(t*7.))*p.xz;
 n.xz=turn(.34*cos(t*7.))*n.xz;
 p+=orbit;
 p.x-=.22*(1.-smoothstep(.0,.53,t));
 float zoom=1.+1.65*(1.-smoothstep(-.17,.56,t));
 p*=size*zoom;
 vec2 interval=mix(edges.xy,edges.zw,.5-s.y);
 vec3 home=vec3(mix(interval.x,interval.y,.5+s.x)-54.,56.-part.y-part.z*(.5-s.y),(.1+4.*(1.-fold))*s.z);
 home.z+=wait*16.*(1.-fold);
 home*=emblem/112.;
 vec3 q=mix(p,home,k);
 q.z+=sin(k*3.14159265)*size*.16;
 vec4 eye=modelViewMatrix*vec4(q,1.);
 N=normalMatrix*mix(n,normal,k);
 P=eye.xyz;
 F=s;
 red=mod(i,7.)<2.?1.:0.;
 gl_Position=projectionMatrix*eye;
}`
const fragmentShader=`
varying vec3 N,P,F;
varying float red;
uniform float t;
float band(float x,float w){return exp(-abs(x)/w);}
void main(){
 vec3 n=normalize(N);
 if(!gl_FrontFacing)n=-n;
 vec3 R=reflect(normalize(P),n);
 float rho=R.x*.6+R.y*.44+.18*R.z+.12*sin(t*5.);
 float strip=1.3*band(rho-.16,.065)+.52*band(rho+.52,.16)+.9*band(rho+.25,.016);
 float side=abs(n.y)*.35+.23*R.x;
 vec3 metal=mix(vec3(.06,.07,.09),vec3(.85,.77,.67),.38+side)+strip*vec3(1.,.98,.95);
 vec3 enamel=vec3(.94,.16,.018)*(.48+.48*abs(n.z)+strip*.38)+vec3(strip*.25);
 vec3 rgb=mix(metal,enamel,red);
 float edge=max(abs(F.x),max(abs(F.y),abs(F.z)));
 float second=min(max(abs(F.x),abs(F.y)),min(max(abs(F.y),abs(F.z)),max(abs(F.z),abs(F.x))));
 float rim=smoothstep(.478,.5,second);
 rgb+=rim*(.2+.32*strip)*vec3(1.,.85,.65);
 rgb+=vec3(.68,.12,.03)*band(rho+.74,.1);
 rgb=mix(rgb,vec3(.9804,.2549,.0902),smoothstep(.85,1.135,t));
 gl_FragColor=vec4(rgb,1.);
}`

export function forge(canvas) {
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power'})
  if(!gl)throw Error('WebGL2 unavailable')
  const render=new T.WebGLRenderer({canvas,context:gl,antialias:true})
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,30)
  cam.position.z=10
  const base=new T.BoxGeometry(1,1,1)
  const geo=new T.InstancedBufferGeometry().copy(base)
  const E=[],C=[]
  for(let i=0;i<48;i++){
    const [x,y,z,w,a,b]=endpoints(i)
    E.push(x,y,z,w);C.push(i,a,b)
  }
  geo.instanceCount=48
  geo.setAttribute('edges',new T.InstancedBufferAttribute(new Float32Array(E),4))
  geo.setAttribute('part',new T.InstancedBufferAttribute(new Float32Array(C),3))
  const uni={t:{value:0},size:{value:1},emblem:{value:.5}}
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:uni,side:T.DoubleSide})
  const object=new T.Mesh(geo,material)
  object.frustumCulled=false
  scene.add(object)
  render.setClearColor(0x0c0c0c)
  let failed=false
  render.debug.onShaderError=()=>failed=true
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    cam.left=-w/h/2;cam.right=w/h/2;cam.top=.5;cam.bottom=-.5
    cam.updateProjectionMatrix()
    render.setPixelRatio(Math.min(devicePixelRatio,1.8,2100/Math.max(w,h)))
    render.setSize(w,h,false)
    uni.size.value=Math.min(w/h,1)*1.12
    uni.emblem.value=Math.min(w/h,1)*.54
  }
  function draw(t){
    uni.t.value=t
    render.render(scene,cam)
    if(failed||gl.isContextLost())throw Error('GL unavailable')
  }
  resize()
  draw(0)
  return {draw,resize}
}
