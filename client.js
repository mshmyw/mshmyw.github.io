const $=s=>document.querySelector(s)
$('#theme').onclick=()=>localStorage.theme=document.documentElement.classList.toggle('dark')?'dark':'light'
const filter=$('select')
if(filter)filter.onchange=()=>{
 for(const section of document.querySelectorAll('.year')){
  for(const row of section.querySelectorAll('.row')) row.hidden=!!filter.value&&row.querySelector('small').textContent!==filter.value
  section.hidden=!section.querySelector('.row:not([hidden])')
 }
}
let data
const input=$('input'),results=$('#results')
$('#search').onclick=async()=>{
 $('dialog').showModal()
 input.focus()
 try{
  data??=await (await fetch('/search.json')).json()
  input.oninput()
 }catch{results.textContent='加载失败，请重新打开搜索'}
}
input.oninput=()=>{
 if(!data)return
 results.replaceChildren()
 const q=input.value.trim().toLowerCase()
 for(const p of data){
  if(![p.title,p.group,p.topic,p.tags,p.body].join(' ').toLowerCase().includes(q))continue
  const a=document.createElement('a')
  a.href='/'+p.route.split('/').map(encodeURIComponent).join('/')+'/'
  a.textContent=p.title+' · '+p.group
  results.append(a)
 }
 if(!results.childElementCount)results.textContent='没有匹配的文章'
}
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&$('dialog').open){event.preventDefault();$('dialog').close()}
 if(event.key==='/'&&!$('dialog').open){
  event.preventDefault()
  $('#search').click()
 }
})
for(const pre of document.querySelectorAll('pre:not(:has(.language-mermaid))')){
 const b=document.createElement('button')
 b.textContent='复制'
 b.onclick=async()=>{
  const code=pre.querySelector('code')
  try{await navigator.clipboard.writeText(code.textContent);b.textContent='已复制'}
  catch{window.getSelection().selectAllChildren(code);b.textContent='请手动复制'}
 }
 pre.prepend(b)
}
for(const img of document.querySelectorAll('article img')){
 img.onclick=()=>{
  const dialog=document.createElement('dialog')
  dialog.append(img.cloneNode())
  document.body.append(dialog)
  dialog.onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove()
  dialog.showModal()
 }
}
