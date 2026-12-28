// Follow both diagonal edges of the red benchmark section through the sticky header.
;(()=>{
 const header=document.querySelector('body > header')
 const logo=header.querySelector('.brand svg')
 const actions=header.querySelectorAll('.header-actions > *')
 const benchmarks=document.getElementById('benchmarks')
 const tokens=getComputedStyle(document.documentElement)
 const slope=parseFloat(tokens.getPropertyValue('--shape-slope'))/100
 const fade=parseFloat(tokens.getPropertyValue('--space-6'))
 function syncHeader(){
  const section=benchmarks.getBoundingClientRect()
  const bar=header.getBoundingClientRect()
  const overlaps=section.top<bar.bottom+fade && section.bottom>bar.top
  if(!overlaps){
   header.classList.remove('over-benchmarks','on-red')
   for(const action of actions)action.classList.remove('on-red')
   return
  }
  const start=section.top-bar.top+innerWidth*slope
  const end=section.bottom-bar.top
  function overRed(element){
   const mark=element.getBoundingClientRect()
   const center=mark.top+mark.height/2-bar.top+(mark.left+mark.width/2-bar.left)*slope
   return start<=center && center<end
  }
  const darkLogo=overRed(logo), darkActions=Array.from(actions,overRed)
  header.style.setProperty('--red-top',section.top-bar.top+'px')
  header.style.setProperty('--red-bottom',end+'px')
  header.classList.add('over-benchmarks')
  header.classList.toggle('on-red',darkLogo)
  actions.forEach((action,index)=>action.classList.toggle('on-red',darkActions[index]))
 }
 const resize=new ResizeObserver(syncHeader)
 for(const element of [header,benchmarks,document.querySelector('main')])resize.observe(element)
 addEventListener('scroll',syncHeader,{passive:true})
 addEventListener('resize',syncHeader)
 syncHeader()
})()

// Anarki product.js particle burst. The dashboard provides the measured times in µs.
;(()=>{
function burst(origin, kind = "number") {
  const finale = kind === "finale";
  const impact = kind === "bar";
  const count = finale
    ? innerWidth < 600
      ? 90
      : 180
    : impact
      ? 22
      : innerWidth < 600
        ? 32
        : 70;
  const radius = finale
    ? Math.min(innerWidth * 0.42, 590)
    : impact
      ? Math.min(innerWidth * 0.1, 125)
      : Math.min(innerWidth * 0.21, 390);
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const dot = document.createElement("i");
    // Keep the big hit visible even at the right edge of the chart.
    const angle =
      finale && i % 4
        ? Math.PI * (0.5 + Math.random())
        : Math.random() * Math.PI * 2;
    const reach = radius * (0.36 + 0.7 * Math.random());
    const x = Math.cos(angle) * reach;
    const y = Math.sin(angle) * reach * 0.61 - 0.0714 * x;
    const size = 2 + Math.random() * radius * 0.022;
    dot.style.width = size + "px";
    const flight = dot.animate(
      [
        { transform: "translate(0,0) scale(.5)", opacity: 0 },
        { opacity: 1, offset: 0.06 },
        {
          transform: "translate(" + x * 0.82 + "px," + y * 0.82 + "px)",
          opacity: 0.95,
          offset: 0.48,
        },
        {
          transform:
            "translate(" + x + "px," + (y + radius * 0.12) + "px) scale(.15)",
          opacity: 0,
        },
      ],
      {
        duration: finale
          ? 780 + Math.random() * 690
          : impact
            ? 320 + Math.random() * 300
            : 720 + Math.random() * 540,
        easing: "cubic-bezier(.16,.5,.38,1)",
      },
    );
    flight.onfinish = () => dot.remove();
    fragment.append(dot);
  }
  origin.append(fragment);
}

const scores=document.getElementById('duel')
const replay=document.getElementById('replay')
const rerun=document.getElementById('rerun')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let visible=false,frame=0,restore=[]
function stop(){
 cancelAnimationFrame(frame)
 for(const reset of restore)reset()
 restore=[]
 scores.getAnimations({subtree:true}).forEach(a=>a.cancel())
 scores.querySelectorAll('.impact').forEach(tip=>tip.remove())
}
function hit(target,kind){
 const tip=document.createElement('span')
 tip.className='impact'
 tip.setAttribute('aria-hidden','true')
 target.append(tip)
 burst(tip,kind)
 setTimeout(()=>tip.remove(),1600)
}
function reveal(quick=false){
 stop()
 const groups=[...scores.querySelectorAll('.metrics')]
 replay.hidden=reduced.matches||!groups.length||document.getElementById('bench').hidden
 if(!visible||replay.hidden||rerun.disabled)return
 const tasks=[]
 const speed=quick ? .6 : 1
 function count(el,delay,duration,complete){
  const node=el.firstChild,final=node.data,value=parseFloat(final)
  restore.push(()=>node.data=final)
  tasks.push(elapsed=>{
   const t=Math.max(0,Math.min(1,(elapsed-delay)/duration))
   if(t<1){node.data=(value*(1-(1-t)**2)).toFixed(2)+'µs';return false}
   node.data=final
   complete()
   return true
  })
 }
 groups.forEach((group,g)=>{
  group.querySelectorAll('strong').forEach((stat,i)=>{
   count(stat,i*180*speed,1120*speed,()=>{
    stat.animate([{transform:'scale(1.075)'},{transform:'scale(.98)'},{transform:'none'}],
     {duration:320,easing:'ease-out'})
    if(!g)hit(stat,'number')
   })
  })
  // Keep the measured row order. Finish with Blood, regardless of its rank.
  const bars=[]
  for(let row=group.nextElementSibling;row&&!row.matches('.metrics');row=row.nextElementSibling)
   if(row.matches('.track'))bars.push(row)
  bars.sort((a,b)=>Number(a.matches('.primary'))-Number(b.matches('.primary')))
  bars.forEach((track,i)=>{
   const bar=track.firstElementChild,finale=track.matches('.primary')
   // Keep exact row values available throughout the animated comparison.
   const run=bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],
    {duration:(finale?985:535)*speed,delay:(150+i*305)*speed,fill:'backwards',easing:'cubic-bezier(.42,.12,.76,.48)'})
   run.onfinish=()=>{
    if(!bar.isConnected||!visible||reduced.matches||rerun.disabled)return
    bar.animate([{transform:finale?'scaleY(2.6)':'scaleY(1.6)'},{transform:'scaleY(.75)'},{transform:'scaleY(1.14)'},{transform:'scaleY(1)'}],
     {duration:finale?420:290,easing:'ease-out'})
    if(!g)hit(bar,finale?'finale':'bar')
   }
  })
 })
 const start=performance.now()
 function tick(now){
  for(let i=tasks.length-1;i>=0;i--)if(tasks[i](now-start))tasks.splice(i,1)
  if(tasks.length)frame=requestAnimationFrame(tick)
  else restore=[]
 }
 tick(start)
}
new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting
 if(visible)reveal()
 else stop()
},{rootMargin:'0px 0px -10%'}).observe(scores)
new MutationObserver(()=>reveal(true)).observe(scores,{childList:true})
new MutationObserver(()=>reveal(true)).observe(document.getElementById('bench'),{attributes:true,attributeFilter:['hidden']})
reduced.addEventListener('change',()=>reveal())
rerun.addEventListener('click',stop,true)
replay.onclick=()=>{
 scores.scrollIntoView({block:'center',behavior:'smooth'})
 reveal()
}
})()
