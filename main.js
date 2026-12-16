const one = s => document.querySelector(s)
const list = s => Array.from(document.querySelectorAll(s))
const dialogs = list('dialog')
const still = matchMedia('(prefers-reduced-motion: reduce)')
const currentId = () => location.hash.slice(1).split('/')[0]
const currentPage = () => Number(location.hash.match(/\/([23])$/)?.[1]||1)-1
let opener,coverModule
const at = (d,s) => Array.from(d.querySelectorAll(s))

function appear(el,frames,duration,delay=0) {
  if(still.matches || !el?.animate)return
  el.getAnimations().filter(a=>a.id==='enter').forEach(a=>a.cancel())
  el.animate(frames,{duration,delay,fill:'backwards',id:'enter',easing:'cubic-bezier(.2,.72,.17,1)'})
}

const cards=list('.grid .item')
const filters=list('[data-cat]')
const seen=new WeakSet()
const visible=frame=>{
  const rect=frame.getBoundingClientRect()
  return rect.width>0&&rect.height>0&&rect.bottom>0&&rect.top<innerHeight
}

// The media box is the matte. Move only its photograph, keeping type and
// timecodes fixed. Individual scale leaves the CSS hover transform intact.
function revealFrame(frame,filtered=false){
  if(!filtered&&seen.has(frame))return
  seen.add(frame)
  firstView?.unobserve(frame)
  const image=frame.querySelector('img')
  if(!image||still.matches||frame.classList.contains('running'))return
  appear(image,[
    {scale:filtered?'1.04':'1.065',translate:'0 1.25%',opacity:.88},
    {scale:'1',translate:'0 0%',opacity:1}
  ],filtered?275:460)
}

const firstView='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(isIntersecting&&visible(target))revealFrame(target)
  }
}):null
for(const card of cards)firstView?.observe(card.querySelector('.media'))

filters.forEach(b => b.onclick = () => {
  const cat=b.dataset.cat
  if(b.getAttribute('aria-pressed')==='true')return
  const frames=cards.map(card=>card.querySelector('.media'))
  const before=new Set(frames.filter(visible))
  filters.forEach(other=>other.setAttribute('aria-pressed',other===b))
  one('.featured').classList.toggle('single',cat!=='all')
  one('.featured').hidden=cat==='blog'
  list('[data-family]').forEach(c=>c.hidden=cat!=='all'&&c.dataset.family!==cat)
  for(const item of cards)item.hidden=cat!=='all'&&cat!==item.dataset.type
  // Read the final layout once. A queued observer entry cannot restart a
  // filter reveal, and cards that stayed on screen don't blink.
  const after=new Set(frames.filter(visible))
  for(const frame of before)if(!after.has(frame)){
    frame.getAnimations({subtree:true}).filter(a=>a.id==='enter').forEach(a=>a.cancel())
  }
  for(const frame of after)if(!before.has(frame))revealFrame(frame,true)
})

still.addEventListener('change',()=>{
  if(still.matches)document.getAnimations().filter(a=>a.id==='enter').forEach(a=>a.cancel())
})

function dismiss(d) {
  if(history.state?.portfolio===d.id)history.back()
  else {
    history.replaceState(null,'',location.pathname+location.search+'#work')
    d.close()
    one('#work').scrollIntoView({behavior:'instant'})
    one('.grid a[href="#'+d.id+'"]')?.focus({preventScroll:true})
  }
}
function showProject(play=false) {
  const d=dialogs.find(el=>el.id===currentId())
  for(const other of dialogs)if(other.open&&other!==d)other.close()
  if(!d)return
  const page=currentPage()
  if(d.open){
    if(Number(d.dataset.page)!==page)turn(d,page)
    return
  }
  if(d.querySelector('.screen > img')&&!coverModule&&!still.matches)import('./lightbox.js').then(m=>coverModule=m).catch(()=>{})
  const v=d.querySelector('video')
  turn(d,page,false)
  d.showModal()
  d.scrollTop=0
  d.querySelector('.close').focus({preventScroll:true})
  if(v){
    if(!v.hasAttribute('src'))v.src=v.dataset.src
    if(play&&!page)v.play().catch(()=>{})
  }
  // Open at final size so type stays sharp and the close target never moves.
  appear(d,[{opacity:.72},{opacity:1}],165)
  appear(d.querySelector('.screen'),[
    {clipPath:'inset(4% 0)',opacity:.84},
    {clipPath:'inset(0% 0)',opacity:1}
  ],270)
  for(const img of at(d,'.screen img'))img.loading='eager'
}

function turn(d,index,animate=true) {
  const visuals=at(d,'.visual'), articles=at(d,'.beat')
  const prev=visuals.findIndex(el=>!el.hidden)
  const n=(index+visuals.length)%visuals.length
  if(n===prev && animate)return
  if(n!==0)d.querySelector('video')?.pause()
  else if(d.open && d.id==='ident' && !still.matches)d.querySelector('video').play().catch(()=>{})
  at(d,'[data-step]').forEach((b,i)=>{
    b.setAttribute('aria-pressed',i===n)
    visuals[i].hidden=articles[i].hidden=i!==n
  })
  d.dataset.page=n
  if(d.open && currentPage()!==n)history.replaceState(history.state,'','#'+d.id+(n?'/'+(n+1):''))
  d.querySelector('.paging span').textContent='0'+(n+1)+' / 03'
  if(!animate || still.matches)return
  const sign=(n+visuals.length-prev)%visuals.length===1?1:-1
  appear(articles[n],[{opacity:0,transform:'translateX('+sign*16+'px)'},{opacity:1,transform:'none'}],255)
  if(coverModule&&visuals[n].tagName==='IMG')coverModule.changeCover(visuals[prev],visuals[n])
  else appear(visuals[n],[{opacity:.35,transform:'scale(1.035)'},{opacity:1,transform:'none'}],270)
}

for(const d of dialogs) {
  const step=(delta,animate)=>turn(d,Number(d.dataset.page)+delta,animate)
  d.querySelector('.close').onclick=()=>dismiss(d)
  d.querySelector('.copy').onclick=async e=>{
    const b=e.currentTarget
    const s=b.querySelector('span')
    try {
      await navigator.clipboard.writeText(location.href)
      b.classList.add('ok')
      s.textContent='Скопировано'
      setTimeout(()=>{s.textContent='Ссылка';b.classList.remove('ok')},1600)
    }catch{window.prompt('Ссылка на работу',location.href)}
  }
  at(d,'[data-step]').forEach((b,i)=>b.onclick=e=>turn(d,i,e.detail>0))
  d.querySelector('.prev').onclick=e=>step(-1,e.detail>0)
  d.querySelector('.next').onclick=e=>step(1,e.detail>0)
  for(const b of at(d,'.cue[data-time]')){
    b.onclick=()=>{
      turn(d,0,false)
      const v=d.querySelector('video')
      v.currentTime=Number(b.dataset.time)
      v.focus({preventScroll:true})
      v.play().catch(()=>{})
    }
  }
  d.addEventListener('keydown',e=>{
    if(e.target.tagName==='VIDEO'||e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return
    e.preventDefault()
    step(e.key==='ArrowLeft'?-1:1,false)
    if(e.target.hasAttribute('data-step'))d.querySelector('[data-step][aria-pressed=true]').focus({preventScroll:true})
  })
  let from
  d.addEventListener('touchstart',e=>{
    from=e.touches.length===1&&!e.target.closest('video,button,a')?e.touches[0]:null
  },{passive:true})
  d.addEventListener('touchend',e=>{
    if(!from)return
    const end=e.changedTouches[0],x=end.clientX-from.clientX,y=end.clientY-from.clientY
    if(Math.abs(x)>44 && Math.abs(x)>Math.abs(y)*1.7)step(x>0?-1:1)
    from=null
  })
  d.addEventListener('cancel',e=>{e.preventDefault();dismiss(d)})
  d.onclick=e=>{
    if(e.target!==d)return
    const r=d.getBoundingClientRect()
    if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)dismiss(d)
  }
  d.onclose=()=>{
    const v=d.querySelector('video')
    if(v){v.pause();v.currentTime=0}
    coverModule?.changeCover(null,null)
    if(!one('dialog[open]'))opener?.focus({preventScroll:true})
  }
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]')
  if(!a||!dialogs.some(d=>'#'+d.id===a.hash)||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
  e.preventDefault()
  opener=e.isTrusted?a:one('.stage')
  const preview=Number(a.querySelector('.media')?.dataset.proof)
  const chapter=preview&&e.detail>0?'/'+(preview+1):''
  history.pushState({portfolio:a.hash.slice(1)},'',a.hash+chapter)
  showProject(true)
})
window.addEventListener('popstate',()=>showProject())
window.addEventListener('hashchange',()=>showProject())
// A modal sits above all CSS layers. Restore the requested chapter after the ident.
if(document.documentElement.classList.contains('opening') && dialogs.some(d=>d.id===currentId())){
  window.addEventListener('introend',()=>showProject(),{once:true})
}else showProject()
if('IntersectionObserver' in window && !still.matches) {
  const reveal=new IntersectionObserver(entries=>{
    for(const item of entries)if(item.isIntersecting){
      reveal.unobserve(item.target)
      appear(item.target,[{opacity:.4,transform:'translateY(22px)'},{opacity:1,transform:'none'}],480)
    }
  },{threshold:.08})
  list('.rates a,.steps li').forEach(n=>reveal.observe(n))
}
// Only the currently selected preview is decoded. Never start sound in the grid.
if ('IntersectionObserver' in window) {
  const pointer=matchMedia('(hover:hover) and (pointer:fine)')
  let active,clip
  function halt(){
    active?.classList.remove('running')
    if(clip){clip.pause();clip.removeAttribute('src');clip.load();clip.remove()}
    active=clip=undefined
  }
  function preview(el){
    if(still.matches||document.hidden||one('dialog[open]')||active===el||navigator.connection?.saveData)return
    halt()
    active=el
    const id=el.parentElement.hash.slice(1)
    const v=document.createElement('video')
    clip=v;v.muted=true;v.playsInline=true;v.setAttribute('aria-hidden','true')
    v.src='media/'+id+'-loop.mp4?v=3'
    el.querySelector('img').after(v)
    v.onplaying=()=>{if(active===el)el.classList.add('running')}
    v.onended=()=>{if(v===clip)halt()}
    v.play().catch(()=>{if(v===clip)halt()})
  }
  const inside=new IntersectionObserver(rows=>{
    for(const row of rows){
      if(row.intersectionRatio<.58){if(row.target===active)halt()}
      else if(!pointer.matches)preview(row.target)
    }
  },{threshold:[0,.58]})
  for(const frame of list('.item[data-type=films] .media')){
    inside.observe(frame)
    frame.onpointerenter=()=>{if(pointer.matches)preview(frame)}
    frame.onpointerleave=()=>{if(pointer.matches&&frame===active)halt()}
  }
  document.addEventListener('visibilitychange',halt)
  new MutationObserver(()=>{if(one('dialog[open]'))halt()}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
  still.addEventListener('change',halt)
}
if('IntersectionObserver' in window){
  const endTitles=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){entry.target.dataset.visible='';endTitles.disconnect()}
  },{threshold:.25})
  endTitles.observe(one('.foot'))
}

// A contact sheet under the pointer. Cover art and stories share their originals.
if (matchMedia('(hover:hover) and (pointer:fine)').matches && !navigator.connection?.saveData) {
  for(const card of list('.lot,.wave,.run,.editionItem')) {
    const frame=card.querySelector('.media')
    let previews, pos=0
    function pick(i) {
      if(i===pos)return
      if(!previews){
        previews=at(one(card.hash),'.visual').slice(1).map(source=>{
          const slide=source.cloneNode(true)
          slide.hidden=true
          slide.className='proof'
          slide.setAttribute('aria-hidden','true')
          slide.querySelectorAll('img').forEach(img=>img.loading='eager')
          if(slide.tagName==='IMG')slide.loading='eager'
          frame.append(slide)
          return slide
        })
      }
      frame.dataset.proof=i
      previews.forEach((el,j)=>el.hidden=i!==j+1)
      if(i)appear(previews[i-1],[{opacity:.45},{opacity:1}],150)
      pos=i
    }
    frame.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch'||still.matches)return
      const rect=frame.getBoundingClientRect()
      pick(Math.min(2,Math.max(0,Math.floor((e.clientX-rect.left)/rect.width*3))))
    })
    frame.addEventListener('pointerleave',()=>pick(0))
    still.addEventListener('change',()=>pick(0))
  }
}

for(const method of list('[data-method]')){
  method.onclick=()=>{
    const panel=one('#steps-'+method.dataset.method)
    if(!panel.hidden)return
    list('[data-method]').forEach(b=>b.setAttribute('aria-pressed',method===b))
    list('.method').forEach(el=>el.hidden=el!==panel)
    appear(panel.querySelector('.problem'),[{transform:'translateY(12px)',opacity:.4},{transform:'none',opacity:1}],310)
    at(panel,'li').forEach((el,i)=>appear(el,[{transform:'translateX(14px)',opacity:.4},{transform:'none',opacity:1}],280,i*50))
  }
}
