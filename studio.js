import * as T from './lib/three.module.min.js'

const stage=document.querySelector('.stage')
const canvas=stage.querySelector('canvas')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const PI=Math.PI, turn=PI*2
const rgb=(color,metalness=.5,roughness=.35,other={})=>new T.MeshStandardMaterial({color,metalness,roughness,...other})
const metal=rgb(0x393940,.85,.25), silver=rgb(0xd9d9d7,.96,.22)
const graphite=rgb(0x18191c,.56,.39), black=rgb(0x09090b,.2,.45)
const vermilion=rgb(0xff4b0e,.54,.25,{emissive:0xb22409,emissiveIntensity:.59})
const wire=rgb(0xff8e51,.6,.19,{emissive:0xff3d07,emissiveIntensity:.55})
function attach(parent,geo,mat,z=0){
  const o=new T.Mesh(geo,mat)
  o.position.z=z
  parent.add(o)
  return o
}
function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return t
}
function lights(scene,renderer){
  const bank=new T.Scene()
  function panel(x,y,z,w,h,hex,strength){
    const p=attach(bank,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(hex).multiplyScalar(strength),side:T.DoubleSide}))
    p.position.set(x,y,z);p.lookAt(0,0,0)
  }
  panel(-3,5,1,6,1.8,0xffffff,6)
  panel(-4,1,-3,2,9,0x9cb7ff,4)
  panel(0,-5,-1,8,1.6,0xffffff,2)
  panel(4,2,-2,4,7,0xff5410,9)
  panel(3,3,4,.8,5,0xffffff,4)
  panel(1,0,6,5,5,0xffeddf,.42)
  panel(-5,-.6,2,.52,6,0xccccff,6)
  panel(4,-2,2,5,.32,0xff3e00,8)
  const gen=new T.PMREMGenerator(renderer)
  scene.environment=gen.fromScene(bank,0,.1,20,{size:128}).texture
  gen.dispose()
  bank.children.forEach(o=>{o.geometry.dispose();o.material.dispose()})
  scene.add(new T.HemisphereLight(0xfff6ee,0x8b869a,1.15))
  function spot(x,y,z,c,a){let l=new T.DirectionalLight(c,a);l.position.set(x,y,z);scene.add(l)}
  spot(-5,7,3,0xfff6e4,2.25);spot(1,2,-4,0xff4010,4.5)
  spot(3,-3,2,0xff7d47,1.2)
}
function ring(p,r,z,d,mat){
  return attach(p,new T.TorusGeometry(r,d,12,128),mat,z)
}
function tube(p,r,inner,a,b,mat,edge=.015){
  const q=Math.min(edge,(r-inner)*.49,(b-a)*.48)
  const pts=[[inner,a],[r-q,a],[r,a+q],[r,b-q],[r-q,b],[inner+q,b],[inner,b-q],[inner,a]]
  const g=new T.LatheGeometry(pts.map(([x,y])=>new T.Vector2(x,y)),128)
  let o=attach(p,g,mat)
  o.rotation.x=PI*.5
  return o
}
function ribs(p,count,r,z,w,h,mat){
  const box=new T.BoxGeometry(w,.064,h), batch=new T.InstancedMesh(box,mat,count)
  const t=new T.Object3D()
  for(let i=0;i<count;i++){
    let a=turn*i/count
    t.position.set(-r*Math.sin(a),r*Math.cos(a),z)
    t.rotation.z=a;t.updateMatrix();batch.setMatrixAt(i,t.matrix)
  }
  p.add(batch)
}
function dial(p,r,z,h,nums,orange=false){
  let tex=texture(3072,192,(c,w,height)=>{
    c.fillStyle=orange?'#fa500f':'#19191c';c.fillRect(0,0,w,height)
    c.textAlign='center';c.font='bold 61px Arial'
    for(let i=0;i<nums.length;i++){
      const x=(i+.5)*w/nums.length
      c.fillStyle=orange?'#161518':i%4===1?'#ff6026':'#f9f9f2'
      c.fillText(nums[i],x,93)
      for(let k=-5;k<5;k++)c.fillRect(x+k*w/(nums.length*10),k===0?113:150,k===0?5:2,76)
    }
  })
  const m=rgb(0xffffff,.13,.44,{map:tex})
  const body=attach(p,new T.CylinderGeometry(r,r,h,144,1,true),m,z)
  body.rotation.x=PI/2
  return body
}
function engrave(p,r,z){
  const tex=texture(1536,1536,(c,w)=>{
    c.translate(w/2,w/2);c.textAlign='center';c.font='bold 60px Arial'
    function arc(str,angle,color,step=.07){
      c.fillStyle=color
      c.save();c.rotate(angle-(str.length-1)*step/2)
      for(const l of str){c.fillText(l,0,-644);c.rotate(step)}
      c.restore()
    }
    arc('born4burn',0,'#fff',.065)
    arc('35 MM',-1.55,'#ff5d21',.081)
    arc('C I N E   P R I M E',PI,'#eee')
    arc('T 1.4',1.55,'#fff',.08)
    for(let i=0;i<4;i++){c.rotate(PI/2);c.fillStyle='#ff5210';c.beginPath();c.arc(475,475,12,0,turn);c.fill()}
  })
  return attach(p,new T.PlaneGeometry(r*2,r*2),new T.MeshBasicMaterial({transparent:true,map:tex,depthWrite:false}),z)
}
function opticFace(parent){
  const shell=new T.SphereGeometry(1.26,128,64,0,turn,0,PI*.5)
  shell.rotateX(PI/2)
  const m=new T.ShaderMaterial({
    uniforms:{tick:{value:0}},
    vertexShader:`
    varying vec3 vN,vE;varying vec2 vP;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      vE=normalize(-mv.xyz);vN=normalize(normalMatrix*normal);
      vP=position.xy/1.26;
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    varying vec3 vN,vE;varying vec2 vP;uniform float tick;
    float band(float x,float i,float w){float d=(x-i)/w;return exp(-d*d);}
    float disc(vec2 p,vec2 c,vec2 stretch){vec2 d=(p-c)/stretch;return exp(-dot(d,d));}
    void main(){
      vec3 n=normalize(vN),v=normalize(vE);
      vec3 r=reflect(-v,n);
      vec2 st=vP;
      float d=length(st),a=atan(st.y,st.x);
      float edge=pow(1.-max(0.,dot(v,n)),2.);
      float t=sin(tick*.8);
      vec2 q=st-vec2(.08*r.x,-.02);
      float i=length(q);
      float iris=.33+.035*t;
      float blade=cos(mod(atan(q.y,q.x)+.1*t,6.283185/11.)-3.14159/11.)*i;
      vec3 c=vec3(.004,.005,.01)+vec3(.14,.034,.008)*band(d,.82,.3);
      c+=vec3(.12,.08,.2)*step(iris,blade)*band(i,.51,.23)*(.6+.4*sin(11.*(a-i+.1*t)));
      c+=vec3(.12,.15,.28)*band(i,.62,.035)+vec3(.35,.14,.09)*band(i,iris,.012);
      c+=vec3(.14,.08,.04)*band(d,.875,.016)+vec3(.37,.16,.09)*band(d,.98,.008);
      c+=vec3(.048,.18,.34)*band(length(q+vec2(.014,.08)),.52,.05);
      c+=vec3(1.1,.09,.006)*disc(st,vec2(.48,-.55),vec2(.67,.43));
      c+=vec3(.025,.21,.63)*disc(st,vec2(-.52,.55),vec2(.54,.41));
      c+=vec3(.45,.24,.5)*disc(r.xy,vec2(-.42,.64),vec2(.42,.14));
      c+=vec3(1.0,.38,.06)*band(length(st+vec2(-.18,.24)),.605,.017)*smoothstep(.1,.45,-st.y);
      c+=vec3(.81,.87,1.)*band(r.y+.21*r.x,.68+.15*t,.034)*smoothstep(.32,.78,-r.x);
      c+=vec3(1.,.96,.87)*disc(st,vec2(-.31+.17*r.x,.40),vec2(.18,.042));
      c+=vec3(1.,.88,.29)*disc(st,vec2(-.26+.12*r.x,.32),vec2(.035,.025));
      c+=vec3(.08,.19,.55)*disc(st,vec2(.115,.0),vec2(.055,.045));
      c+=vec3(.24,.12,.10)*edge;
      // Preserve a dark optical centre under the studio highlights.
      c*=mix(.08,.9,smoothstep(iris-.08,.73,blade));
      c*=vec3(1.,.87,1.05)*.77;
      c+=vec3(.95,.94,1.)*disc(st,vec2(-.31+.17*r.x,.40),vec2(.142,.035));
      c+=vec3(.04,.13,.52)*disc(st,vec2(.09,.0),vec2(.045,.024));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  })
  let glass=attach(parent,shell,m,1.18);glass.scale.z=.245
  return m
}
function buildOptic(){
  const p=new T.Group(),front=new T.Group(),rear=new T.Group()
  p.add(front,rear)
  tube(p,1.46,.22,-1.59,1,black)
  tube(rear,1.13,.47,-2.02,-1.58,silver)
  tube(rear,1.27,.5,-1.86,-1.7,graphite)
  tube(rear,1.5,1.1,-1.66,-1.52,metal)
  tube(p,1.54,1.38,-1.5,-1.12,metal)
  ribs(p,114,1.545,-1.33,.052,.28,graphite)
  ring(p,1.485,-1.095,.025,silver)
  tube(p,1.5,1.39,-1.06,-.6,metal)
  const aperture=dial(p,1.509,-.831,.405,['1.4','2','2.8','4','5.6','8','11','16','22','T','1.4','2','2.8','4','5.6','8'])
  tube(p,1.59,1.32,-.585,-.47,vermilion)
  tube(p,1.56,1.39,-.43,.32,metal)
  const scale=dial(p,1.568,-.06,.64,['0.8','0.9','1','1.2','1.5','2','3','5','10','20','∞','FT','0.4','0.5','0.6','0.7'])
  tube(p,1.63,1.4,.32,.8,graphite)
  ribs(p,144,1.631,.564,.041,.43,metal)
  tube(front,1.7,.94,.828,1.44,metal,.055)
  tube(front,1.712,1.6,.872,.97,vermilion)
  ring(front,1.707,.958,.013,wire)
  tube(front,1.723,1.65,1.22,1.295,silver)
  tube(front,1.705,1.16,1.305,1.46,graphite,.026)
  tube(front,1.608,1.23,1.412,1.48,black)
  ring(front,1.683,1.453,.013,silver)
  for(let i=0;i<6;i++)ring(front,1.225+i*.014,1.447+i*.006,.009,i%3===0?metal:graphite)
  ring(front,1.588,1.49,.012,vermilion)
  for(let i=0;i<9;i++)ring(front,1.239,1.22+i*.024,.014,metal)
  const m=opticFace(front)
  engrave(front,1.61,1.494)
  return {object:p,animate(time,distance){
    m.uniforms.tick.value=time;aperture.rotation.y=.4*Math.sin(time*.62)
    scale.rotation.y=.4*Math.cos(time*.56)
    front.position.z=distance*.55;rear.position.z=-.35*distance
  }}
}

function buildFilm(){
  const group=new T.Group(),spool=new T.Group()
  group.add(spool)
  let plate=new T.Shape()
  plate.absarc(0,0,1.86,0,turn,false)
  function hole(x,y,r){
    const path=new T.Path()
    path.absarc(x,y,r,0,turn,true)
    plate.holes.push(path)
  }
  hole(0,0,.23)
  for(let i=0;i<6;i++)hole(1.123*Math.sin(i*turn/6),1.123*Math.cos(i*turn/6),.491)
  const face=new T.ExtrudeGeometry(plate,{depth:.082,curveSegments:40,bevelSegments:4,bevelSize:.025,bevelThickness:.029})
  const faceMetal=rgb(0xf4eee5,.93,.25)
  for(let z of [.55,-.635]){
    attach(spool,face,faceMetal,z)
    ring(spool,1.854,z+.054,.039,silver)
    ring(spool,1.708,z+.105,.013,metal)
  }
  tube(spool,1.69,.275,-.49,.49,black)
  tube(spool,.61,.24,.648,.695,metal)
  tube(spool,.483,.265,.693,.72,vermilion)
  ring(spool,.265,.723,.029,silver)
  for(let i=0;i<6;i++){
    const a=i*turn/6
    const o=ring(spool,.519,.656,.015,silver)
    o.position.set(1.123*Math.sin(a),1.123*Math.cos(a),.656)
    const screw=attach(spool,new T.SphereGeometry(.044,12,6),silver,.712)
    screw.position.x=.549*Math.sin(a)
    screw.position.y=.549*Math.cos(a)
  }
  for(let i=0;i<40;i++)ring(spool,.58+i*.027,.491,.013,i%4===0?metal:graphite)
  const textureMap=texture(2048,384,(c,w,h)=>{
    c.fillStyle='#ff4607';c.fillRect(0,0,w,h)
    for(let i=0;i<4;i++){
      c.fillStyle='#151315';c.fillRect(i*512+7,58,498,268)
      c.fillStyle='#ff5725';c.font='bold 80px Arial';c.textAlign='center'
      c.fillText(i%2?'born4burn':'4',256+i*512,235)
      for(let j=0;j<8;j++)for(let y of [13,h-41])c.clearRect(i*512+j*64+12,y,39,28)
    }
  })
  textureMap.wrapS=T.RepeatWrapping;textureMap.repeat.x=2.28
  const stock=rgb(0xffffff,.21,.32,{map:textureMap,alphaTest:.45,side:T.DoubleSide,emissive:0x972809,emissiveMap:textureMap})
  let roll=attach(group,new T.CylinderGeometry(1.696,1.696,1,120,1,true),stock)
  roll.rotation.x=PI/2
  const path=new T.CatmullRomCurve3([
    [1.698,0,0],[1.47,-.86,0],[.64,-1.58,0],[-.55,-1.91,.12],[-1.8,-1.63,.51],
    [-2.25,-.86,1],[-1.55,-.38,1.65],[-.38,-.46,2.05],[1.05,-.92,2.19],[2.45,-.84,1.74],[3.68,-.29,.98],[4.2,.62,.42]
  ].map(a=>new T.Vector3(...a)))
  const rib=new T.PlaneGeometry(1,1,160,1)
  let positions=rib.attributes.position
  for(let i=0;i<=160;i++){
    const t=i/160,pt=path.getPointAt(t),tan=path.getTangentAt(t),b=new T.Vector3(0,0,1)
    const normal=b.clone().addScaledVector(tan,-b.dot(tan)).normalize()
    normal.applyAxisAngle(tan,-1.6*T.MathUtils.smoothstep(t,.16,.53))
    for(let j=0;j<2;j++){
      const v=pt.clone().addScaledVector(normal,.5-j)
      positions.setXYZ(i+161*j,v.x,v.y,v.z)
    }
  }
  rib.computeVertexNormals()
  attach(group,rib,stock)
  return {object:group,animate(time){spool.rotation.z=-time*.14;textureMap.offset.x=-time*.06}}
}

// A short loop of real frames printed onto a perforated, twisted film base.
function buildRibbon(onload){
  const frames=[
    ['fish-2','В кадре целая стая. Счётчик рыб сбивается на бесконечность.'],
    ['fish-3','Вторая камера разворачивается и показывает автора подводных кадров.'],
    ['snow-2','«Загораем?» Одна реплика со склона превратилась в титр и рисунок.'],
    ['snow-1','Первый урок на доске. Каждое падение приносит очко снегу.'],
    ['fish-1','Рыбка замерла перед объективом. Так появилась идея фото на паспорт.'],
    ['snow-3','Первый самостоятельный спуск. Счётчик исчезает, камера догоняет героиню.']
  ]
  const columns=frames.length, W=640,H=520
  const film=texture(W*columns,H,(c,w,h)=>{
    c.fillStyle='#1b1917';c.fillRect(0,0,w,h)
    for(let i=0;i<columns;i++){
      const x=i*W
      c.fillStyle='#262521';c.fillRect(x+8,62,624,396)
      c.fillStyle='#e8e6e0';c.textAlign='center';c.font='bold 56px Arial'
      c.fillText('born4burn',x+320,280);c.textAlign='start'
      c.fillStyle='#fdad70';c.font='500 17px monospace'
      c.fillText('born4burn',x+450,484)
      c.fillText((frames[i][0].startsWith('fish')?'A':'B')+' '+String(i+11),x+18,53)
      c.beginPath();c.moveTo(x+568,468);c.lineTo(x+592,476);c.lineTo(x+568,484);c.fill()
      for(let j=0;j<8;j++)for(const y of [9,h-34]){
        c.save();c.beginPath();c.roundRect(x+18+j*80,y,42,25,5);c.clip();c.clearRect(x+j*80,y-1,80,26);c.restore()
      }
      const image=new Image()
      image.onload=()=>{
        c.drawImage(image,x+9,65,W-18,390)
        film.needsUpdate=true;onload()
      }
      image.src='media/'+frames[i][0]+'.jpg'
    }
  })
  film.wrapS=T.RepeatWrapping
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,uniforms:{
      film:{value:film},offset:{value:0},repeatX:{value:1},selected:{value:-1e6},
      preview:{value:film},fit:{value:new T.Vector2(1,1)},mixVideo:{value:0},
      outline:{value:new T.Color(0xff321c)},stroke:{value:3}
    },
    vertexShader:`
    varying vec2 pos;varying vec3 norm;
    void main(){
      pos=uv;norm=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    varying vec2 pos;varying vec3 norm;uniform sampler2D film,preview;
    uniform float offset,repeatX,selected,mixVideo;uniform vec2 fit;
    uniform vec3 outline;uniform float stroke;
    void main(){
      vec2 uvFilm=vec2(pos.x*repeatX+offset,pos.y);
      vec4 f=texture2D(film,uvFilm);
      vec2 local=vec2(uvFilm.x*${columns}.-selected,pos.y);
      vec2 photo=(local*vec2(640.,520.)-vec2(9.,65.))/vec2(622.,390.);
      vec2 distancePx=min(photo,1.-photo)/max(fwidth(photo),vec2(.000001));
      if(f.a<.3)discard;
      vec3 n=normalize(norm);
      float rho=n.x+.39*n.y;
      float sheen=exp(-pow(abs(rho-.27)*9.,2.))*.084+exp(-pow(abs(rho+.5)*12.,2.))*.037;
      float rim=1.-smoothstep(0.,.006,min(pos.y,1.-pos.y));
      vec3 col=f.rgb*(.48+.49*abs(n.z))+.82*sheen*vec3(1.,.92,.83)+vec3(.16)*rim;
      float edge=min(distancePx.x,distancePx.y);
      if(edge>=0.){
        vec3 light=f.rgb;
        if(mixVideo>0.){
          // Preserve the titles and watermark on both portrait and landscape clips.
          vec2 videoUV=(photo-.5)*fit+.5;
          vec2 border=min(videoUV,1.-videoUV);
          vec3 movie=sRGBTransferEOTF(texture2D(preview,videoUV)).rgb;
          vec3 backing=fit.x>1.?texture2D(film,uvFilm,4.).rgb*.24:vec3(.005);
          light=mix(light,min(border.x,border.y)<0.?backing:movie,mixVideo);
        }
        // Use screen pixels so the red edge follows the curl without getting thinner.
        col=mix(outline,light*1.12+sheen*.35,smoothstep(stroke-.6,stroke+.6,edge));
      }else if(selected> -900000.){
        col=mix(col,vec3(dot(col,vec3(.2126,.7152,.0722))),.36)*.56;
      }
      gl_FragColor=vec4(col,f.a);
      #include <colorspace_fragment>
    }`
  })
  const N=180
  const geo=new T.PlaneGeometry(1,1,N,1)
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  const rays=new T.Raycaster(),uniforms=mat.uniforms
  const tangent=new T.Vector3(),axis=new T.Vector3()
  let lap=0
  function select(index){
    uniforms.selected.value=index==null?-1e6:index-lap*columns
  }
  function clearPreview(){
    uniforms.mixVideo.value=0
    uniforms.preview.value=film
  }
  function preview(tex){
    const aspect=tex.image.videoWidth/tex.image.videoHeight
    const ratio=(622/390)/aspect
    uniforms.fit.value.set(Math.max(1,ratio),Math.max(1,1/ratio))
    uniforms.preview.value=tex
  }
  function screenPoint(clientX,clientY,cam){
    let b=canvas.getBoundingClientRect()
    if(!b.width||!b.height)return
    rays.setFromCamera(new T.Vector2((clientX-b.left)*2/b.width-1,1-(clientY-b.top)*2/b.height),cam)
    const hit=rays.intersectObject(mesh)[0];if(!hit)return
    // Keep the unwrapped index. A repeated image elsewhere on the roll stays dark.
    const cell=(hit.uv.x*uniforms.repeatX.value+uniforms.offset.value)*columns
    const index=Math.floor(cell),x=(cell-index)*W,y=hit.uv.y*H
    if(x<9||x>W-9||y<65||y>H-65)return
    const [name,line]=frames[T.MathUtils.euclideanModulo(index,columns)]
    return {index:index+lap*columns,id:name.split('-')[0],line}
  }
  function shape(t,s,aspect,dx,dy,unfold=1){
    const attr=geo.attributes.position
    const width=5.6*aspect
    // Use a longer radius on narrow screens so the inside edge never folds over.
    const h=Math.min(3.08,width*.54)
    const turnRate=Math.min(6.0/width,.48)
    const arc=Math.min(1,width/9.2)
    // Bend the free end behind the advancing edge around a transverse cylinder.
    const front=width*(-.46+1.12*T.MathUtils.smoothstep(unfold,0,1))
    const radius=Math.min(1.08,width*.125)
    const segments=Math.min(N,Math.ceil(N*(.5+(front+PI*1.45*radius)/(width*1.32))))
    geo.setDrawRange(0,segments*6)
    let u=0,px=0,py=0,pz=0
    for(let i=0;i<=N;i++){
      const k=i/N,rest=(k-.5)*width*1.32,
        angle=Math.max(0,(rest-front)/radius),bend=Math.cos(angle),
        x=angle>0?front+radius*Math.sin(angle):rest,
        a=x*turnRate+.48+.32*Math.sin(.38*t)+dx*.34,
        y=(.78*Math.sin(a)+.18*Math.sin(2*a+1.15))-.24*(1-arc)+dy*.17,
        z=arc*(1.12*Math.sin(a+1.7)+.25*Math.cos(2*a))-radius*(1-bend),
        slope=(.78*Math.cos(a)+.36*Math.cos(2*a+1.15))*turnRate,
        twist=(.53*Math.sin(a+1.1)+.25*Math.cos(a*2.1-.32*t)+.22*dy)*arc*(1-T.MathUtils.smoothstep(angle,0,1.2))
      tangent.set(bend,slope*bend,arc*(1.12*Math.cos(a+1.7)-.50*Math.sin(2*a))*turnRate*bend-Math.sin(angle)).normalize()
      axis.set(-slope,1,0).normalize().applyAxisAngle(tangent,twist)
      if(i>0)u+=Math.hypot(x-px,y-py,z-pz)
      px=x;py=y;pz=z
      for(let j=0;j<2;j++){
        const v=(.5-j)*h
        attr.setXYZ(i+j*(N+1),x+axis.x*v,y+axis.y*v,z+axis.z*v)
        geo.attributes.uv.setX(i+j*(N+1),u)
      }
    }
    geo.boundingSphere=null
    geo.attributes.uv.needsUpdate=attr.needsUpdate=true
    geo.computeVertexNormals()
    mat.uniforms.repeatX.value=H/(h*W*columns)
    // Wrap the shader coordinates, but keep the same frame identity across the seam.
    const phase=t/40-s*.10
    lap=Math.floor(phase)
    mat.uniforms.offset.value=.365-.5*u*mat.uniforms.repeatX.value+(phase-lap)
  }
  return{object:mesh,animate:shape,screenPoint,select,preview,clearPreview,
    setPixelRatio(ratio){uniforms.stroke.value=3*ratio},
    fade(amount){uniforms.mixVideo.value=amount}}
}

function start(){
  const r=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'})
  const scene=new T.Scene()
  const ortho=new T.OrthographicCamera(-5,5,2.8,-2.8,.1,40)
  ortho.position.z=10
  const ribbon=buildRibbon(()=>wake()),note=stage.querySelector('.frameNote')
  scene.add(ribbon.object)
  let opening=document.documentElement.classList.contains('opening')
  let visible=true,id,previous=0,elapsed=0,aspect=1
  let unfold=opening&&!motion.matches?0:1
  let dragStart=0,dragY=0,drag=null,spin=0,x=0,y=0,dx=0,dy=0
  let pointer,dragged=false,cursor,hover,delay,video,videoMap,videoStart
  const blocked=()=>opening||!visible||document.hidden||document.querySelector('dialog[open]')
  const canPreview=()=>{
    const net=navigator.connection
    return !motion.matches&&!blocked()&&!net?.saveData&&
      !['slow-2g','2g'].includes(net?.effectiveType)
  }
  function stopPreview(){
    clearTimeout(delay)
    ribbon.clearPreview()
    if(!video)return
    videoMap?.dispose()
    video.onplaying=video.onerror=null
    video.pause()
    video.removeAttribute('src')
    video.load()
    video=videoMap=null
  }
  function playPreview(){
    if(!hover||!canPreview())return
    const clip=document.createElement('video')
    video=clip
    clip.loop=clip.muted=clip.playsInline=true
    clip.onplaying=()=>{
      if(clip!==video||videoMap)return
      videoMap=new T.VideoTexture(clip)
      videoMap.needsUpdate=true
      videoStart=performance.now()
      ribbon.preview(videoMap)
    }
    clip.onerror=()=>{if(clip===video){stopPreview();wake()}}
    clip.src='media/'+hover.id+'-loop.mp4'
    clip.play().catch(clip.onerror)
  }
  function clearHover(){
    cursor=null
    leaveFrame()
  }
  function leaveFrame(){
    if(!hover)return
    hover=null
    stopPreview()
    if(note)note.hidden=true
    canvas.style.cursor=''
    wake()
  }
  function hoverAt(e){
    const hit=ribbon.screenPoint(e.clientX,e.clientY,ortho)
    if(!hit){leaveFrame();return}
    if(hover?.index!==hit.index){
      hover=hit
      stopPreview()
      canvas.style.cursor='pointer'
      if(note){
        const card=document.querySelector('.grid a[href="#'+hit.id+'"]')
        note.querySelector('b').textContent=card.querySelector('h3').textContent+' · '+card.querySelector('.mini').textContent
        note.querySelector('span').textContent=hit.line
        note.hidden=false
      }
      if(canPreview())delay=setTimeout(playPreview,250)
    }else if(!e.moved)return
    e.moved=false
    if(!note)return
    const bounds=stage.getBoundingClientRect()
    function position(cursor,start,length,size,viewport){
      const min=Math.max(0,-start)+8,max=Math.min(length,viewport-start)-size-8
      const p=cursor-start
      return Math.round(T.MathUtils.clamp(p+18<=max?p+18:p-size-18,min,Math.max(min,max)))
    }
    const left=position(e.clientX,bounds.left,bounds.width,note.offsetWidth,innerWidth)
    const top=position(e.clientY,bounds.top,bounds.height,note.offsetHeight,innerHeight)
    note.style.transform='translate3d('+left+'px,'+top+'px,0)'
  }
  function draw(){
    ribbon.animate(elapsed,spin,aspect,dx,dy,unfold)
    // Pick after deforming the mesh, even when the mouse hasn't moved.
    if(cursor&&unfold===1)hoverAt(cursor)
    ribbon.select(hover?.index)
    r.render(scene,ortho)
  }
  function run(now){
    id=null
    if(blocked()){previous=0;return}
    if(previous&&now-previous<26&&!motion.matches&&drag===null&&unfold===1){wake();return}
    const dt=Math.min(previous?(now-previous)*.001:0,.05);previous=now
    const rolling=!motion.matches&&drag===null
    if(rolling){
      elapsed+=dt
      unfold=Math.min(1,unfold+dt/1.3)
    }
    if(!hover){
      dx+=(x-dx)*.105;dy+=(y-dy)*.105
    }
    if(videoMap)ribbon.fade(T.MathUtils.smoothstep(now-videoStart,0,180))
    draw()
    if(rolling)wake()
  }
  const wake=()=>{if(!id&&!opening)id=requestAnimationFrame(run)}
  function unspool(){
    opening=false
    previous=0
    elapsed=0;unfold=motion.matches?1:0
    clearHover()
    draw()
    wake()
  }
  window.addEventListener('unspool',unspool)
  // Replay can cover the stage again. Resume even if the intro watchdog fires.
  let covered=opening
  new MutationObserver(()=>{
    const next=document.documentElement.classList.contains('opening')
    if(next===covered)return
    covered=next
    if(covered){opening=true;clearHover()}
    else if(opening){
      // Skip or timeout with no handoff event. Show the finished strip directly.
      opening=false;previous=0;unfold=1
      draw();wake()
    }
  }).observe(document.documentElement,{attributes:true,attributeFilter:['class']})
  const resize=()=>{
    clearHover()
    const w=stage.clientWidth,h=stage.clientHeight
    if(!w||!h)return
    aspect=w/h
    ortho.left=-2.8*aspect;ortho.right=2.8*aspect;ortho.updateProjectionMatrix()
    r.setPixelRatio(Math.min(1.75,window.devicePixelRatio,2050/w))
    ribbon.setPixelRatio(r.getPixelRatio())
    r.setSize(w,h,false);wake()
  }
  motion.addEventListener('change',()=>{
    clearHover()
    x=y=dx=dy=0;unfold=1
    wake()
  })
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||blocked())return
    clearHover()
    pointer=e.pointerId
    dragged=false
    canvas.setPointerCapture(e.pointerId)
    dragStart=e.clientX;dragY=e.clientY;drag=spin
  })
  canvas.addEventListener('pointerup',e=>{
    if(pointer!==e.pointerId||drag===null||dragged||Math.hypot(e.clientX-dragStart,e.clientY-dragY)>6)return
    const hit=ribbon.screenPoint(e.clientX,e.clientY,ortho)
    if(hit)document.querySelector('.grid a[href="#'+hit.id+'"]').click()
  })
  function release(e){
    if(pointer!==e.pointerId)return
    pointer=drag=null
    wake()
  }
  canvas.addEventListener('lostpointercapture',release)
  canvas.addEventListener('pointercancel',release)
  canvas.addEventListener('pointermove',e=>{
    if(!e.isPrimary||blocked())return
    if(drag!==null){
      if(pointer!==e.pointerId)return
      if(Math.hypot(e.clientX-dragStart,e.clientY-dragY)>6)dragged=true
      if(dragged){spin=drag+(e.clientX-dragStart)*7/canvas.clientWidth;wake()}
      return
    }
    if(e.pointerType!=='touch'&&!e.buttons){
      cursor={clientX:e.clientX,clientY:e.clientY,moved:true}
      wake()
    }
    if(!motion.matches&&!hover&&e.pointerType!=='touch'){
      const rect=canvas.getBoundingClientRect()
      x=(e.clientX-rect.left)*2/rect.width-1
      y=(e.clientY-rect.top)*2/rect.height-1
      wake()
    }
  })
  canvas.addEventListener('pointerleave',()=>{x=y=0;clearHover();wake()})
  window.addEventListener('scroll',clearHover,{passive:true})
  window.addEventListener('blur',clearHover)
  window.addEventListener('pagehide',clearHover)
  navigator.connection?.addEventListener?.('change',clearHover)
  document.addEventListener('visibilitychange',()=>{clearHover();wake()})
  new MutationObserver(()=>{if(document.querySelector('dialog[open]'))clearHover()})
    .observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
  document.addEventListener('close',wake,true)
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(!visible)clearHover();wake()}).observe(canvas)
  new ResizeObserver(resize).observe(stage)
  canvas.addEventListener('webglcontextlost',()=>{stage.classList.remove('ready');visible=false;clearHover()})
  resize();draw();stage.classList.add('ready')
}
// Both still lifes share a single light rig and a single offscreen GL context.
// Keep a 2D copy on each canvas so the GPU can sleep between interactions.
function setupProps(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(31,1,.2,40)
  const pointer=matchMedia('(hover:hover) and (pointer:fine)')
  let renderer,current,disabled=false
  function fallback(error){
    disabled=true
    document.querySelectorAll('.prop canvas').forEach(c=>c.classList.remove('ready'))
    console.warn('3D недоступно',error)
  }
  function paint(model,ctx){
    if(!renderer){
      renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'})
      renderer.domElement.addEventListener('webglcontextlost',fallback)
      lights(scene,renderer)
    }
    if(current!==model){
      if(current)scene.remove(current.object)
      current=model
      scene.add(model.object)
    }
    const {width,height}=ctx.canvas
    if(renderer.domElement.width!==width||renderer.domElement.height!==height)
      renderer.setSize(width,height,false)
    cam.aspect=width/height
    cam.updateProjectionMatrix()
    renderer.render(scene,cam)
    ctx.clearRect(0,0,width,height)
    ctx.drawImage(renderer.domElement,0,0)
    ctx.canvas.classList.add('ready')
  }
  for(const c of document.querySelectorAll('.prop canvas')){
    const ctx=c.getContext('2d'),spool=c.dataset.model==='spool'
    if(!ctx)continue
    let model,visible=false,id,previous,drag,spin=0,x=0,y=0,dx=0,dy=0
    let progress=motion.matches?1:0
    function wake(){
      if(visible&&!disabled&&!id&&!document.hidden&&!document.querySelector('dialog[open]'))
        id=requestAnimationFrame(render)
    }
    function render(now){
      id=null
      if(!visible||disabled||document.hidden||document.querySelector('dialog[open]'))return
      const dt=Math.min(.05,previous?(now-previous)/1000:.016)
      previous=now
      if(!drag)progress=Math.min(1,progress+dt/1.25)
      const rest=(1-progress)**3
      const follow=1-Math.exp(-dt*12)
      dx+=(x-dx)*follow;dy+=(y-dy)*follow
      try{
        model??=spool?buildFilm():buildOptic()
        const o=model.object
        cam.position.z=(spool?5.5:5.55)/(2*Math.tan(cam.fov*PI/360))
        o.position.set(spool?-.74:0,spool?.21:0,0)
        o.rotation.order='ZXY'
        o.rotation.x=(spool?.16:-.08)+dy*(spool?.11:.19)
        o.rotation.y=(spool?.43:-.66)+dx*(spool?.22:.34)+(spool?0:spin+rest*.56)
        o.rotation.z=spool?.045:-.41
        if(spool)model.animate(3-rest*5+spin*7)
        else model.animate(2-rest*3+spin,Math.min(.75,Math.abs(dx)+rest*.45))
        paint(model,ctx)
      }catch(error){fallback(error);return}
      if(!drag&&(progress<1||Math.abs(x-dx)+Math.abs(y-dy)>.002))wake()
    }
    new ResizeObserver(()=>{
      const ratio=Math.min(2,Math.max(1.5,devicePixelRatio),1024/c.clientWidth)
      c.width=Math.round(c.clientWidth*ratio);c.height=Math.round(c.clientHeight*ratio)
      wake()
    }).observe(c)
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting
      previous=0
      wake()
    }).observe(c)
    c.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return
      drag={id:e.pointerId,x:e.clientX,spin}
      c.setPointerCapture(e.pointerId)
    })
    c.addEventListener('pointermove',e=>{
      if(!e.isPrimary)return
      if(drag){
        if(e.pointerId!==drag.id)return
        spin=drag.spin+(e.clientX-drag.x)*5/c.clientWidth
      }else{
        if(motion.matches||!pointer.matches||e.pointerType==='touch'||e.buttons)return
        const rect=c.getBoundingClientRect()
        x=2*(e.clientX-rect.left)/rect.width-1
        y=2*(e.clientY-rect.top)/rect.height-1
      }
      wake()
    })
    c.addEventListener('lostpointercapture',()=>{drag=null;wake()})
    c.addEventListener('pointerleave',()=>{x=y=0;wake()})
    motion.addEventListener('change',()=>{
      if(motion.matches){x=y=dx=dy=0;progress=1;wake()}
    })
    document.addEventListener('visibilitychange',wake)
    document.addEventListener('close',wake,true)
  }
}

try{ start();setupProps() }catch(error){ console.warn('3D недоступно',error) }
