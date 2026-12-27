document.addEventListener('click',event=>{
 const opener=event.target.closest('[data-dialog]')
 if(opener) document.getElementById(opener.dataset.dialog).showModal()
 const tab=event.target.closest('.a-tabs button')
 if(tab){
  const group=tab.closest('.a-tabs')
  group.querySelectorAll('button').forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(b===tab))
   group.querySelectorAll('p')[i].hidden=b!==tab
  })
 }
})

document.addEventListener('click',event=>{
 const selected=event.target.closest('.a-segments button')
 if(!selected)return
 const group=selected.parentElement
 for(const option of group.children)option.setAttribute('aria-pressed',String(selected===option))
 group.dispatchEvent(new CustomEvent('selection',{bubbles:true,detail:selected.textContent}))
})
function updateVolume(input){
 const percent=(input.valueAsNumber-Number(input.min))/(Number(input.max)-Number(input.min))*100
 input.style.setProperty('--progress',percent+'%')
 input.parentElement.querySelector('b').textContent=Number(input.value).toLocaleString('en-US')
}
document.querySelectorAll('.a-volume input').forEach(updateVolume)
document.addEventListener('input',event=>{
 if(event.target.matches('.a-volume input'))updateVolume(event.target)
})

document.addEventListener('reset',event=>{
 requestAnimationFrame(()=>event.target.querySelectorAll('.a-volume input').forEach(updateVolume))
})

// Keep the select as the submitted value. The button and listbox own interaction.
let selectSequence=0
function enhanceSelect(select){
 if(!('showPopover' in HTMLElement.prototype)||select.hidden||select.closest('[inert]'))return
 const shell=select.parentElement, label=shell.closest('label')
 const id='a-choice-list-'+(++selectSequence)
 const trigger=document.createElement('button')
 trigger.type='button'
 trigger.className='a-select-trigger'
 trigger.id=id+'-button'
 trigger.setAttribute('role','combobox')
 trigger.setAttribute('aria-controls',id)
 trigger.setAttribute('aria-haspopup','listbox')
 trigger.setAttribute('aria-expanded','false')
 const caption=label.querySelector('.a-select-label')
 caption.id=id+'-label'
 label.htmlFor=trigger.id
 trigger.setAttribute('aria-labelledby',caption.id)
 const menu=document.createElement('div')
 menu.id=id
 menu.className='a-select-menu'
 menu.popover='manual'
 menu.setAttribute('role','listbox')
 menu.setAttribute('aria-labelledby',caption.id)
 label.after(menu)
 select.hidden=true
 shell.prepend(trigger)
 let active=-1,typed='',lastKey=0
 const open=()=>menu.matches(':popover-open')
 // Hemolysis replaces the native options when the user filters or changes study.
 let options=[],rows=[],previous=-1
 function rebuild(){
  active=-1
  previous=-1
  typed=''
  trigger.removeAttribute('aria-activedescendant')
  menu.replaceChildren()
  options=Array.from(select.options)
  rows=options.map((option,i)=>{
   const row=document.createElement('div')
   row.id=id+'-'+i
   row.setAttribute('role','option')
   row.textContent=option.label
   row.setAttribute('aria-selected','false')
   row.setAttribute('aria-disabled',String(option.disabled))
   row.onpointermove=()=>highlight(i)
   row.onmousedown=e=>e.preventDefault()
   row.onclick=()=>choose(i)
   menu.append(row)
   return row
  })
 }
 function sync(){
  if(select.options.length!==options.length||select.options[0]!==options[0])rebuild()
  trigger.textContent=select.selectedOptions[0]?.label||'—'
  trigger.disabled=select.matches(':disabled')||!rows.length
  if(previous!==select.selectedIndex){
   rows[previous]?.setAttribute('aria-selected','false')
   previous=select.selectedIndex
   rows[previous]?.setAttribute('aria-selected','true')
  }
 }
 function highlight(i){
  if(!rows[i]||select.options[i].disabled)return
  active=i
  menu.querySelector('[data-active]')?.removeAttribute('data-active')
  rows[i].setAttribute('data-active','')
  trigger.setAttribute('aria-activedescendant',rows[i].id)
  rows[i].scrollIntoView({block:'nearest'})
 }
 function close(){
  if(!open())return
  menu.hidePopover()
  trigger.setAttribute('aria-expanded','false')
  trigger.removeAttribute('aria-activedescendant')
  shell.classList.remove('is-open')
  document.removeEventListener('pointerdown',outside,true)
  document.removeEventListener('scroll',place,true)
  window.removeEventListener('resize',place)
  window.removeEventListener('hashchange',close)
 }
 function outside(e){if(!menu.contains(e.target)&&!trigger.contains(e.target))close()}
 function place(){
  const rect=trigger.getBoundingClientRect()
  if(!rect.width||rect.bottom<0||rect.top>innerHeight)return close()
  const below=innerHeight-rect.bottom-12,above=rect.top-12
  const up=below<menu.scrollHeight&&above>below
  Object.assign(menu.style,{left:rect.left+'px',width:rect.width+'px',
   maxHeight:Math.max(44,Math.min(320,up?above:below))+'px',
   top:up?'auto':rect.bottom+6+'px',bottom:up?innerHeight-rect.top+6+'px':'auto'})
 }
 function show(){
  if(open())return
  sync()
  trigger.focus({preventScroll:true})
  menu.showPopover()
  trigger.setAttribute('aria-expanded','true')
  shell.classList.add('is-open')
  place()
  highlight(select.selectedIndex)
  document.addEventListener('pointerdown',outside,true)
  document.addEventListener('scroll',place,true)
  window.addEventListener('resize',place)
  window.addEventListener('hashchange',close)
 }
 function choose(i){
  if(!rows[i]||select.options[i].disabled)return
  close()
  if(select.selectedIndex===i)return
  select.selectedIndex=i
  sync()
  for(const type of ['input','change'])select.dispatchEvent(new Event(type,{bubbles:true}))
 }
 trigger.onclick=()=>open()?close():show()
 trigger.onblur=close
 trigger.onkeydown=e=>{
  const key=e.key
  if(key==='Tab'){close();return}
  if(key==='Escape'&&open()){e.preventDefault();e.stopPropagation();close();return}
  if(e.ctrlKey||e.metaKey)return
  if(key==='Enter'||key===' '){
   e.preventDefault()
   if(open())choose(active)
   else show()
  }else if(['ArrowDown','ArrowUp','Home','End'].includes(key)){
   e.preventDefault()
   show()
   const step=key==='ArrowDown'||key==='Home'?1:-1
   let i=key==='Home'?0:key==='End'?rows.length-1:active+step
   while(select.options[i]?.disabled)i+=step
   highlight(i)
  }else if(key.length===1&&!e.altKey){
   e.preventDefault()
   const now=performance.now()
   typed=(now-lastKey<600?typed:'')+key.toLowerCase()
   lastKey=now
   const options=Array.from(select.options)
   const match=prefix=>options.findIndex(o=>!o.disabled&&o.label.toLowerCase().startsWith(prefix))
   let i=match(typed)
   if(i<0){typed=key.toLowerCase();i=match(typed)}
   if(i>=0){show();highlight(i)}
  }
 }
 select.addEventListener('change',sync)
 select.addEventListener('input',sync)
 select.form?.addEventListener('reset',()=>requestAnimationFrame(sync))
 new MutationObserver(changes=>{
  if(changes.some(c=>c.type==='childList')&&options.some((o,i)=>select.options[i]!==o))rebuild()
  sync()
  for(const {target} of changes)if(target instanceof HTMLOptionElement)rows[target.index]?.setAttribute('aria-disabled',String(target.disabled))
 }).observe(select,{childList:true,attributes:true,attributeFilter:['disabled','selected'],subtree:true})
 select.refreshChoice=sync
 sync()
}
function mountSelects(){
 document.querySelectorAll('.a-select select').forEach(enhanceSelect)
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountSelects)
else queueMicrotask(mountSelects)
