;(()=>{
 const button=document.getElementById('copy-agent')
 const prompt=document.getElementById('agent-prompt')
 const dialog=document.getElementById('agent-dialog')
 const status=button.querySelector('.copy-status')
 let timer
 function reset(){
  button.classList.remove('copied')
  status.textContent=''
 }
 button.addEventListener('click',async()=>{
  clearTimeout(timer)
  try{
   await navigator.clipboard.writeText(prompt.textContent)
   button.classList.add('copied')
   status.textContent='Copied'
   timer=setTimeout(reset,2200)
  }catch{
   reset()
   dialog.showModal()
   const range=document.createRange()
   range.selectNodeContents(prompt)
   const selection=getSelection()
   selection.removeAllRanges()
   selection.addRange(range)
  }
 })
})()
