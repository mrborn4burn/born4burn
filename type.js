import * as T from './lib/three.module.min.js'

// Extrude the same nine outlines as the intro. The mark only uses these
// absolute SVG commands. Keep the Bézier tangents and counters intact.
function contours(path,split) {
  const tokens=path.getAttribute('d').match(/[a-z]|-?(?:\d*\.)?\d+/gi)
  const shapes=[]
  let i=0,command,curve,x=0,y=0,control
  const number=()=>Number(tokens[i++])
  const point=()=>[number(),112-number()]
  while(i<tokens.length) {
    if(/[a-z]/i.test(tokens[i]))command=tokens[i++]
    if(command==='M') {
      curve=new T.Shape()
      shapes.push(curve)
      curve.moveTo(...point())
      command='L'
    } else if(command==='L')curve.lineTo(...point())
    else if(command==='H')curve.lineTo(number(),y)
    else if(command==='V')curve.lineTo(x,112-number())
    else if(command==='Q')curve.quadraticCurveTo(...point(),...point())
    else if(command==='C'||command==='S'){
      const first=command==='C'?point():[2*x-control[0],2*y-control[1]]
      control=point()
      curve.bezierCurveTo(...first,...control,...point())
    }else if(command==='Z')curve.closePath()
    else throw new Error('Unsupported wordmark contour')
    ;({x,y}=curve.currentPoint)
  }
  // The 4 has two separate parts. For b and o, even-odd fill makes the
  // second path a counter regardless of winding direction.
  if(!split && shapes.length===2){
    shapes[0].holes.push(shapes.pop())
  }
  return shapes
}

const vertexShader=`
varying vec3 surface,normalEye,world;
void main(){
  surface=position;
  normalEye=normalMatrix*normal;
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const fragmentShader=`
varying vec3 surface,normalEye,world;
uniform float amount,accent,lightX;
void main(){
  vec3 n=normalize(normalEye);
  float side=1.-smoothstep(7.9,8.55,abs(surface.z));
  vec3 ink=mix(vec3(24.,23.,20.),vec3(250.,65.,23.),accent)/255.;
  vec3 ray=reflect(vec3(0.,0.,-1.),n);
  float phase=-ray.y*.78+ray.x*.46+(world.x-lightX)*.005+world.y*.005;
  float strip=exp(-pow(abs(phase-1.15)*6.,2.));
  float key=clamp(.45+.55*dot(n,normalize(vec3(-.35,.9,.35))),.0,1.);
  vec3 face=ink*(.81+.19*key)+vec3(.96,.96,1.)*(.23*strip+.05*key);
  // Satin metal cut edge, orange film stock, a dark separation and a fine rim.
  float z=surface.z;
  float spec=pow(.5+.5*cos(phase*10.),6.);
  vec3 alloy=mix(vec3(.10,.095,.09),vec3(.80,.81,.84),key*.66+spec*.34);
  vec3 enamel=vec3(1.,.237,.054)*(.4+.6*key)+spec*.13;
  vec3 edge=mix(alloy,enamel,1.-smoothstep(3.1,3.65,abs(z+2.)));
  edge*=.56+.44*smoothstep(0.,.55,abs(z-2.4));
  edge+=.28*smoothstep(6.8,7.8,z);
  gl_FragColor=vec4(mix(ink,mix(face,edge,side),amount),1.);
}`

function build(mark,canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
  if(!gl)return
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-16,780,130,-18,.01,600)
  camera.position.z=320
  const lamp={value:382}
  const letters=[...mark.querySelectorAll('g > path')].map((path,i)=>{
    const box=path.parentNode.getBBox()
    const x=box.x+box.width/2, y=112-box.y-box.height/2
    const geo=new T.ExtrudeGeometry(contours(path,i===4),{
      depth:16,bevelSize:.32,bevelThickness:.56,bevelSegments:2,curveSegments:14
    })
    geo.translate(-box.width/2,-y,-8)
    const uniforms={accent:{value:i===4?1:0},amount:{value:0},lightX:lamp}
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader}))
    scene.add(mesh)
    return {mesh,x,y,amount:uniforms.amount,velocity:0,angle:0,yaw:0}
  })
  function resize(){
    const width=Math.min(3500,Math.ceil(canvas.clientWidth*Math.min(Math.max(1.6,devicePixelRatio),2)))
    renderer.setSize(width,Math.round(width*148/796),false)
  }
  resize()
  function paint(dt,active,px,py){
    let moving=false
    lamp.value+=(px-lamp.value)*(1-Math.exp(-dt*19))
    if(active && Math.abs(px-lamp.value)>.25)moving=true
    for(const l of letters) {
      const {mesh,x,y,amount}=l
      const dist=(x-px)/111
      const target=active?Math.exp(-dist*dist*.71):0
      // A critically damped hinge per letter. Subpixel settling stops the loop.
      const omega=target>amount.value?27:20
      const offset=amount.value-target
      const speed=l.velocity+omega*offset
      const decay=Math.exp(-omega*dt)
      amount.value=target+(offset+speed*dt)*decay
      l.velocity=(l.velocity-speed*omega*dt)*decay
      const a=amount.value
      const pitch=(.72+.35*py)*a
      const turn=-.51*Math.tanh(dist*1.65)*a
      const k=1-Math.exp(-dt*22)
      l.angle+=(pitch-l.angle)*k
      l.yaw+=(turn-l.yaw)*k
      if(Math.abs(target-a)+Math.abs(l.velocity)+Math.abs(pitch-l.angle)+Math.abs(turn-l.yaw)>.002)moving=true
      mesh.rotation.set(l.angle,l.yaw,.03*l.yaw,'XYZ')
      mesh.scale.x=1-.057*a
      mesh.position.set(x,y+8*a,18*a)
    }
    renderer.render(scene,camera)
    return moving
  }
  function settle(){
    for(const l of letters)l.angle=l.yaw=l.velocity=l.amount.value=0
  }
  return {paint,resize,settle}
}

const mark=document.querySelector('.hero h1 svg')
const heading=mark.parentElement
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const canvas=document.createElement('canvas')
canvas.className='type-relief'
canvas.setAttribute('aria-hidden','true')
let relief,failed=false,frame=0,last=0,inside=false,px=382,py=0
function reset(){
  cancelAnimationFrame(frame)
  frame=last=0
  inside=false
  relief?.settle()
  heading.classList.remove('sculpted','folded')
}
function fallback(){
  failed=true
  reset()
  canvas.remove()
}
function draw(now){
  frame=0
  if(document.hidden||document.documentElement.classList.contains('opening')||reduced.matches)return reset()
  const dt=last?Math.min(.06,(now-last)/1000):1/60
  last=now
  try {
    const moving=relief.paint(dt,inside,px,py)
    if(!moving&&!inside)return reset()
    heading.classList.add('sculpted')
    if(moving)frame=requestAnimationFrame(draw)
    else last=0
  }catch{fallback()}
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
function point(event){
  if(event.pointerType==='touch'||reduced.matches||document.documentElement.classList.contains('opening'))return
  const bounds=mark.getBoundingClientRect()
  px=(event.clientX-bounds.x)/bounds.width*764
  py=(event.clientY-bounds.y)/bounds.height*2-1
  if(!relief&&!failed){
    heading.append(canvas)
    try{relief=build(mark,canvas)}catch{fallback()}
    if(!relief&&!failed)fallback()
  }
  if(failed){heading.classList.add('folded');return}
  inside=true
  schedule()
}
function leave(){
  inside=false
  heading.classList.remove('folded')
  if(relief&&!failed)schedule()
}
for(const ev of ['pointerenter','pointermove'])mark.addEventListener(ev,point)
for(const ev of ['pointerleave','pointercancel'])mark.addEventListener(ev,leave)
canvas.addEventListener('webglcontextlost',fallback)
window.addEventListener('resize',()=>{reset();if(!failed)relief?.resize()})
window.addEventListener('blur',reset)
document.addEventListener('visibilitychange',reset)
reduced.addEventListener('change',reset)
new MutationObserver(()=>{if(document.documentElement.classList.contains('opening'))reset()})
  .observe(document.documentElement,{attributes:true,attributeFilter:['class']})
