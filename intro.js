;(() => {
  const root=document.documentElement
  const intro=document.querySelector('#intro')
  const skip=intro.querySelector('#skip')
  const canvas=intro.querySelector('canvas')
  const mark=document.querySelector('.hero h1 svg')
  const logo=mark.cloneNode(true)
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const groups=[...logo.children]
  logo.setAttribute('aria-hidden','true')
  intro.querySelector('.bridge').append(logo)
  const players=document.querySelectorAll('.brand,.fullIdent')
  const track=new Audio()
  track.preload='none'
  track.src='media/signature.mp3'
  let job,engine,timer,frame
  const done=()=>{
    if(!job)return
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    const {trigger,dialog}=job
    job=null
    track.pause()
    root.classList.remove('opening','handoff')
    document.querySelectorAll('[data-curtain]').forEach(n=>n.inert=false)
    if(dialog){
      document.body.prepend(intro)
      dialog.querySelectorAll('.caseTop,.caseGrid').forEach(el=>el.inert=false)
    }
    if(trigger)trigger.focus({preventScroll:true})
  }
  const smooth=t=>Math.min(1,Math.max(0,t))**2*(3-2*Math.min(1,Math.max(0,t)))
  const prog=(t,a,b)=>smooth((t-a)/(b-a))
  const bridge=intro.querySelector('.bridge')
  const shutter=intro.querySelector('.shutter')
  function animate(now){
    const t=(now-job.start)/1000
    if(t>=2.36)return done()
    if(t>=1.72 && !job.landed){
      job.landed=true
      root.classList.add('handoff')
      if(!job.dialog)window.dispatchEvent(new Event('unspool'))
    }
    if(t<1.145 && engine){
      try{engine.draw(t)}catch{engine=null}
    }
    const {w,h,dest,dialog}=job
    canvas.style.opacity=engine&&t<1.14?1:0
    const land=prog(t,1.72,2.35)
    const dock=prog(t,1.17,1.49)
    const openingSize=Math.min(w,h)*.54*764/112
    const width=(openingSize+(Math.min(.88*w,2.45*h)-openingSize)*dock)
    const size=width+(dest.width-width)*land
    const dy=(dest.top+dest.height/2-h/2)*land
    bridge.style.width=size+'px'
    bridge.style.transform='translate(-50%,calc(-50% + '+dy+'px))'
    bridge.style.opacity=dialog?1-land:1
    if(!engine && t<1.14)bridge.style.transform+=' rotate('+(-95*(1-prog(t,0,1)))+'deg) scale('+(1+.95*(1-prog(t,0,.91)))+')'
    for(let i=0;i<groups.length;i++){
      const seg=groups[i]
      if(i===4){seg.style.opacity=engine?prog(t,1.115,1.14):1;continue}
      const a=1.265+.039*(Math.abs(i-4)-1)
      const q=prog(t,a,a+.266)
      seg.style.opacity=prog(t,a,a+.105)
      seg.style.transform='translateY('+((i<4?1:-1)*100*(1-q))+'%)'
      if(!dialog){
        const ink=prog(t,1.794+.021*(8-i),1.869+.021*(8-i))
        seg.firstElementChild.style.fill='rgb('+[248-224*ink,245-222*ink,237-217*ink].join(',')+')'
      }else seg.firstElementChild.style.fill='#f8f5ed'
    }
    shutter.style.transform='skew(-12deg) translateX('+(-115*prog(t,1.72,2.19))+'%)'
    frame=requestAnimationFrame(animate)
  }
  const scene=import('./logo.js').catch(()=>null)
  async function play(trigger){
    if(job)return
    clearTimeout(window.openingWatch)
    const dialog=trigger?.closest('dialog')
    const state={trigger,dialog}
    job=state
    if(dialog){
      dialog.append(intro)
      dialog.querySelector('video').pause()
      dialog.querySelectorAll('.caseTop,.caseGrid').forEach(el=>el.inert=true)
    }else if(trigger)window.scrollTo({top:0,behavior:'instant'})
    try {sessionStorage.setItem('b4b-intro','1')}catch{}
    timer=setTimeout(done,3650)
    root.classList.add('opening')
    document.querySelectorAll('[data-curtain]').forEach(n=>n.inert=true)
    if(trigger)skip.focus({preventScroll:true})
    shutter.style.transform='skew(-12deg)'
    bridge.style.opacity=canvas.style.opacity=0
    if(trigger?.matches('.fullIdent')){
      track.currentTime=0
      track.play().catch(()=>{})
    }
    const mod=await Promise.race([scene,new Promise(resolve=>setTimeout(resolve,380))])
    if(job!==state)return
    try{
      if(!engine && mod)engine=mod.forge(canvas)
      else engine?.resize()
    }catch{engine=null}
    Object.assign(job,{w:intro.clientWidth,h:intro.clientHeight,dest:mark.getBoundingClientRect(),start:performance.now()})
    animate(job.start)
  }
  for(const btn of players)btn.onclick=()=>play(btn)
  intro.onclick=done
  for(const event of ['hashchange','pagehide','popstate'])window.addEventListener(event,done)
  // Mobile Chrome may report the initial viewport before the renderer is ready.
  window.addEventListener('resize',()=>{
    if(job?.w&&(intro.clientWidth!==job.w||intro.clientHeight!==job.h))done()
  })
  document.addEventListener('keydown',e=>{
    if(!job)return
    if(['Escape','ArrowDown','PageDown',' '].includes(e.key)){e.preventDefault();done()}
  })
  intro.addEventListener('wheel',done,{passive:true})
  intro.addEventListener('touchmove',done,{passive:true})
  reduce.addEventListener('change',done)
  if(root.classList.contains('opening'))play()
  let last=null
  mark.addEventListener('pointermove',e=>{
    const current=e.target.closest('g')
    if(!current||current===last||reduce.matches||e.pointerType==='touch'||job)return
    last=current
    current.getAnimations().forEach(a=>a.cancel())
    const sign=[...mark.children].indexOf(current)<4?1:-1
    current.animate?.([{transform:'none'},{transform:'translateY('+sign*8+'%) skewX(-4deg)',offset:.32},{transform:'none'}],{duration:440,easing:'cubic-bezier(.22,.58,.3,1)'})
  })
  mark.addEventListener('pointerleave',()=>last=null)
})()
