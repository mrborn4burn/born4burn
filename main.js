const one = s => document.querySelector(s)
const list = s => Array.from(document.querySelectorAll(s))
const dialogs = list('dialog')
let coverModule
const still = matchMedia('(prefers-reduced-motion: reduce)')
const brief = 'Задача и аудитория — \nПлощадка и формат — \nИсходники и примеры — \nСрок — \nБюджет — '
const mail = 'https://t.me/born4burn'
const currentId = () => location.hash.slice(1)
let opener

list('[data-cat]').forEach(b => b.onclick = () => {
  let cat=b.dataset.cat
  const changed=b.getAttribute("aria-pressed")!=="true"
  list('[data-cat]').forEach(other=>other.setAttribute('aria-pressed',other===b))
  one('.grid').classList.toggle('single',cat!=='all')
  list('.item').forEach(item=>item.hidden=cat!=='all' && cat!==item.dataset.type)
  if(changed&&!still.matches)list('.item:not([hidden])').forEach((item,i)=>{
    item.animate?.([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:230,delay:i*30,fill:'backwards',easing:'ease-out'})
  })
})

async function copy(value,button) {
  let initial=button.textContent
  try {
    await navigator.clipboard.writeText(value)
    button.textContent='Скопировано'
    setTimeout(()=>button.textContent=initial,1850)
  } catch {
    window.prompt('Скопируйте текст',value)
  }
}
one('[data-brief]').onclick = e => copy(brief,e.currentTarget)
function dismiss(d){
  if(history.state?.portfolio===d.id) history.back()
  else {
    history.replaceState(null,'',location.pathname+location.search+'#work')
    d.close()
    one('#work').scrollIntoView({behavior:'instant'})
  }
}
function showProject(play=false){
  const d = dialogs.find(d=>d.id===currentId())
  for(const other of dialogs)if(other.open&&other!==d)other.close()
  if(!d||d.open)return
  const v = d.querySelector('video')
  if (d.id === 'wave' && !coverModule && !still.matches) import('./lightbox.js').then(m=>coverModule=m).catch(()=>{})
  d.showModal()
  d.scrollTop=0
  if(v){
    if(!v.hasAttribute('src'))v.src=v.dataset.src
    if(play)v.play().catch(()=>{})
  }
}
for(const d of dialogs){
  const close = document.createElement('button')
  close.setAttribute('aria-label','Закрыть')
  close.className='close'
  close.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4L20 20M4 20L20 4"/></svg>'
  close.onclick=()=>dismiss(d)
  d.prepend(close)
  const share=document.createElement('button')
  share.className='copy'
  share.textContent='Скопировать ссылку'
  share.onclick=()=>copy(location.href,share)
  const discuss=document.createElement('a')
  discuss.href=mail+'?text='+encodeURIComponent('Здравствуйте! Хочу обсудить проект по примеру «'+d.querySelector('h2').textContent+'». ')
  discuss.textContent='Обсудить в Telegram'
  discuss.rel='noopener'
  discuss.target='_blank'
  d.append(share,discuss)
  d.addEventListener('cancel',e=>{e.preventDefault();dismiss(d)})
  d.onclick=e=>{
    if(e.target!==d)return
    const r=d.getBoundingClientRect()
    if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)dismiss(d)
  }
  d.onclose=()=>{
    const v=d.querySelector('video')
    if(v){v.pause();v.currentTime=0}
    if(d.id==="wave")coverModule?.changeCover(null,null)
    if(!document.querySelector('dialog[open]'))opener?.focus({preventScroll:true})
  }
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]')
  if(!a||!dialogs.some(d=>'#'+d.id===a.hash)||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
  e.preventDefault()
  opener=e.isTrusted ? a : one('#ribbon')
  history.pushState({portfolio:a.hash.slice(1)},'',a.hash)
  showProject(true)
})
window.addEventListener('popstate',()=>showProject())
window.addEventListener('hashchange',()=>showProject())
showProject()
const showCard = n => {
  const old=one('.campaign img:not([hidden])')
  list('.switches button').forEach((el,i)=>el.setAttribute('aria-pressed',i===n))
  list('.campaign img').forEach((img,i)=>img.hidden=i!==n)
  coverModule?.changeCover(old,list('.campaign img')[n])
}
list('.switches button').forEach((b,i)=>b.addEventListener('click',()=>showCard(i)))
one('#wave').addEventListener('keydown',e=>{
  const byKey={ArrowLeft:-1,ArrowRight:1}
  if(!byKey[e.key])return
  let i=list('.campaign img').findIndex(img=>!img.hidden)
  showCard((i+byKey[e.key]+3)%3)
})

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
    v.src='media/'+id+'-loop.mp4'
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
