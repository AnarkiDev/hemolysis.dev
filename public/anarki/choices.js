// The chart keeps references to its named selects and replaces their option lists.
// Let Anarki own the entire popover. Remount it when the set of options changes.
function mountChartChoice(source) {
 if(!('showPopover' in HTMLElement.prototype))return
 const shell=source.parentElement
 const label=shell.closest('label')
 source.hidden=true
 let view,trigger,menu
 function sync(){
  view.disabled=source.disabled || source.options.length===0
  view.selectedIndex=source.selectedIndex
  view.refreshChoice()
 }
 function mount(){
  const focused=trigger && document.activeElement===trigger
  if(trigger?.getAttribute('aria-expanded')==='true')trigger.click()
  trigger?.remove()
  menu?.remove()
  // The transient control is used only to construct the kit's option snapshot.
  // Keep the original as the sole submitted value and event target.
  view=source.cloneNode(true)
  view.removeAttribute('name')
  view.removeAttribute('id')
  view.hidden=false
  shell.append(view)
  enhanceSelect(view)
  view.remove()
  trigger=shell.querySelector('.a-select-trigger')
  menu=label.nextElementSibling
  view.addEventListener('change',()=>{
   source.selectedIndex=view.selectedIndex
   for(const event of ['input','change'])source.dispatchEvent(new Event(event,{bubbles:true}))
  })
  sync()
  if(focused)trigger.focus({preventScroll:true})
 }
 mount()
 source.refreshChoice=sync
 source.addEventListener('input',sync)
 source.addEventListener('change',sync)
 source.form?.addEventListener('reset',()=>requestAnimationFrame(sync))
 new MutationObserver(mount).observe(source,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','label','selected']})
 return ()=>menu
}
// These two fields may still be empty when ui.js mounts the static controls.
if('showPopover' in HTMLElement.prototype){
 for(const source of document.querySelectorAll('#symbol,dialog select[name=output]')){
  source.hidden=true
  document.addEventListener('DOMContentLoaded',()=>mountChartChoice(source),{once:true})
 }
}
