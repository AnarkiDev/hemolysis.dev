for(const box of document.querySelectorAll('.codebox')){
 const button=box.querySelector('[data-copy]')
 const snippets=box.querySelectorAll('pre')
 let timer
 function reset(){
  clearTimeout(timer)
  button.textContent='Copy'
 }
 button.setAttribute('aria-live','polite')
 box.addEventListener('selection',()=>{
  const selected=box.querySelector('[aria-pressed=true]').getAttribute('aria-controls')
  for(const snippet of snippets)snippet.hidden=snippet.id!==selected
  reset()
 })
 button.addEventListener('click',async()=>{
  const snippet=box.querySelector('pre:not([hidden])')
  reset()
  try{
   await navigator.clipboard.writeText(snippet.textContent)
   button.textContent='Copied'
  }catch{
   const range=document.createRange()
   range.selectNodeContents(snippet)
   const selection=getSelection()
   selection.removeAllRanges()
   selection.addRange(range)
   button.textContent='Selected · copy manually'
  }
  timer=setTimeout(reset,2500)
 })
}
