// The chart owns these inputs and reuses them when a study panel reopens.
// Keep its listeners and references intact while composing Anarki fields.
;(()=>{
 const host=document.getElementById('studies')||document.getElementById('chart')
 if(!host)return
 const fields=new WeakMap()
 function field(control,name,caption){
  if(fields.has(control)){
   const {label,shell,menu}=fields.get(control)
   control.before(label)
   shell.append(control)
   if(menu)label.after(menu())
   return label
  }
  control.removeAttribute('style')
  control.name=name
  const label=document.createElement('label')
  label.className='a-field'
  label.dataset.field=name
  control.before(label)
  const title=document.createElement('span')
  title.textContent=caption
  label.append(title)
  let shell=label,menu
  if(control.tagName==='SELECT'){
   title.className='a-select-label'
   shell=document.createElement('span')
   shell.className='a-select'
   label.append(shell)
   shell.append(control)
   control.hidden=false
   if(name==='study'||name==='output')menu=mountChartChoice(control)
   else{
    enhanceSelect(control)
    if(control.refreshChoice){
     const popup=label.nextElementSibling
     menu=()=>popup
    }
   }
  }else label.append(control)
  fields.set(control,{label,shell,menu})
  return label
 }
 function mount(){
  const toggle=host.querySelector('[data-blood-studies] div>button:not([role])')
  if(!toggle)return
  const group=toggle.parentElement
  if(!group.classList.contains('study-fields')){
   group.removeAttribute('style')
   group.className='study-fields'
   toggle.removeAttribute('style')
   toggle.className='a-button secondary'
   if(host.closest('.workspace')){
    const details=document.createElement('details')
    const summary=document.createElement('summary')
    const name=document.createElement('span')
    details.className='a-details study-settings'
    summary.append(name)
    group.before(details)
    details.append(summary,group)
    const phone=matchMedia('(max-width:760px)')
    const layout=()=>{details.open=!phone.matches}
    phone.addEventListener('change',layout)
    layout()
    function describe(){
     const study=group.querySelector('select')
     name.textContent=study?(study.selectedOptions[0]?.text||'No matching studies'):'Add a study'
    }
    group.addEventListener('click',describe)
    group.addEventListener('input',describe)
    group.addEventListener('change',describe)
    describe()
   }
  }
  const search=group.querySelector(':scope>input[type=search]')
  if(!search)return
  const [study,output,scale]=group.querySelectorAll('select')
  const check=group.querySelector('input[type=checkbox]')
  const first=!fields.has(study)
  field(search,'search','Find a study')
  field(study,'study','Study')
  field(output,'output','Output')
  field(group.querySelector('input[type=number]'),'period','Period')
  check.name='overlay'
  check.removeAttribute('style')
  check.parentNode.removeAttribute('style')
  check.parentNode.className='a-choice'
  const scaleLabel=field(scale,'scale','Overlay scale')
  function sync(){
   scaleLabel.hidden=!check.checked
   scale.hidden=!!scale.refreshChoice
   scale.refreshChoice?.()
  }
  if(first){
   check.addEventListener('change',sync)
   study.addEventListener('change',sync)
   const title=group.closest('details')?.querySelector('summary span')
   if(title)study.addEventListener('change',()=>title.textContent=study.selectedOptions[0]?.text||'No matching studies')
   search.addEventListener('input',sync)
  }
  sync()
 }
 // Panel creation may follow the asynchronous Wasm load. Ignore chart redraws.
 new MutationObserver(changes=>{
  if(changes.some(c=>Array.from(c.addedNodes).some(n=>n.matches?.('[data-blood-studies],input[type=search]'))))mount()
 }).observe(host,{childList:true,subtree:true})
 mount()
})()
