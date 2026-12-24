import {publishAssets} from './assets.mjs'
import {checkPrivacy} from './privacy.mjs'
import fs from 'node:fs'
import MarkdownIt from 'markdown-it'
import anchor from 'markdown-it-anchor'
import yaml from 'yaml'
import hl from 'highlight.js'
const md=new MarkdownIt({linkify:true,highlight:(s,l)=>hl.getLanguage(l)?hl.highlight(s,{language:l}).value:''}).use(anchor,{slugify:s=>s.trim().replace(/\s+/g,'-')||'section'})
const e=s=>md.utils.escapeHtml(String(s))
const posts=[]
for(const file of fs.globSync('archive/**/*.md')) checkPrivacy(fs.readFileSync(file,'utf8'),file)
for(const path of fs.globSync('content/**/*.md')){
  const raw=fs.readFileSync(path,'utf8')
  checkPrivacy(raw,path)
  const head=raw.match(/^---\r?\n([\s\S]*?)\r?\n---\s*/)
  const meta=head?yaml.parseDocument(head[1]).toJS()||{}:{}
  if(meta.draft || meta.published===false || meta.publish===false || raw.includes('SUBID=')) continue
  const body=raw.slice(head?.[0].length||0).trim()
    .replace(/!\[([^\]]*)\]\(\/Users\/[^)]+\)/g,'（原图缺失：$1）')
  if(!body)continue
  const route=path.slice('content/'.length,-3)
  const title=meta.title||route.split('/').pop()
  const group=({history:'历史归档',notes:'AI 笔记'})[route.split('/')[0]] || route.split('/')[0]
  const date=String(meta.date||'').slice(0,10)
  const topic=route.startsWith('history/')?route.split('/')[1]:group
  posts.push({topic,route,title,group,date,body,tags:[meta.tags||[]].flat().join(' ')})
}
posts.sort((a,b)=>b.date.localeCompare(a.date))
fs.rmSync('dist',{recursive:true,force:true})
fs.mkdirSync('dist')
fs.copyFileSync('style.css','dist/style.css')
fs.copyFileSync('node_modules/highlight.js/styles/github-dark.min.css','dist/code.css')
fs.copyFileSync('client.js','dist/client.js')
fs.writeFileSync('dist/search.json',JSON.stringify(posts.map(p=>({...p,body:p.body.replace(/\s+/g," ")}))))
const url=p=>'/'+p.route.split('/').map(encodeURIComponent).join('/')+'/'
const history=posts.filter(p=>p.route.startsWith('history/'))
const current=posts.filter(p=>!p.route.startsWith('history/'))
const groups=Array.from(new Set(current.map(p=>p.group))).sort()
const icons={
 search:'M17 17l5 5M19 10a9 9 0 1 1-18 0a9 9 0 1 1 18 0',
 theme:'M21 14A10 10 0 0 1 10 2a10 10 0 1 0 11 12Z',
 arrow:'M5 19 19 5M5 5h14v14'
}
const icon=k=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="${icons[k]}"/></svg>`
function page(route,title,content){
 const dir='dist/'+route
 fs.mkdirSync(dir,{recursive:true})
 fs.writeFileSync(dir+'/index.html',`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(title)} · mshmyw</title><link rel="stylesheet" href="/code.css"><link rel="stylesheet" href="/style.css">
<script>document.documentElement.classList.toggle('dark',localStorage.theme==='dark')</script>
<script defer src="/client.js"></script></head><body>
<header><a class="brand" href="/"><svg viewBox="0 0 40 32" width="38"><circle cx="29" cy="7" r="6" fill="var(--red)"/><path d="M2 28 14 7l12 21M17 28l7-12 9 12" fill="none" stroke="currentColor" stroke-width="4"/></svg>mshmyw</a>
<nav>${[['','文章'],['history','归档'],['topics','分类'],['about','关于']].map(([r,t])=>`<a href="/${r?r+'/':''}" ${(route===r||r==='history'&&route.startsWith('history/'))?'aria-current="page"':''}>${t}</a>`).join('')}</nav>
<button id="search" aria-label="搜索文章" title="搜索 /">${icon('search')}</button><button id="theme" aria-label="切换主题">${icon('theme')}</button></header>
<main>${content}</main><footer>© mshmyw <a href="https://github.com/mshmyw">GitHub ↗</a><a href="#">回到顶部 ↑</a></footer>
<dialog><form method="dialog"><input type="search" placeholder="搜索标题、标签和正文" aria-label="搜索文章" autofocus><button>关闭</button></form><div id="results"></div></dialog></body></html>`)
}
// Contour lines share a skyline, then gradually flatten into the baseline.
const hills=Array.from({length:48},(_,i)=>{
 const points=[]
 for(let x=0;x<=520;x+=2){
  const t=i/48,u=x+i*1.7
  const h=(108*Math.exp(-(((u-305)/87)**2))+57*Math.exp(-(((u-461)/65)**2))+36*Math.exp(-(((u-155)/60)**2))+8*Math.sin(u/25)+4*Math.sin(u/10)+1.7*Math.sin(u/4))*Math.sin(Math.PI*x/520)**.45
  points.push(x+','+(194-h*(1-t)**1.12+Math.sin(t*6+x/46)*t*7).toFixed(1))
 }
 return '<polyline points="'+points.join(' ')+'"/>'
}).join('')
const art=`<svg class="art" viewBox="0 0 520 210" aria-hidden="true"><circle cx="387" cy="65" r="42" fill="var(--red)"/><g fill="none" stroke="currentColor" stroke-width=".86">${hills}</g></svg>`
const row=p=>`<a class="row" href="${url(p)}"><time>${e(p.date.slice(5))}</time><strong>${e(p.title)}</strong><small>${e(p.topic)}</small>${icon('arrow')}</a>`
const year=p=>p.date.slice(0,4)||'未注明'
page('','文章',`<section class="hero"><div><label>FIELD NOTES　/　个人博客</label><h1>山间手记<span>。</span></h1><p>记录前端开发、阅读和日常生活。</p></div>${art}</section>
<div class="bar"><h2>最新文章 <sup>${current.length}</sup></h2>${archiveLink()}</div>
${current.length?timeline(current):'<p class="empty">新文章准备中。之前的技术笔记和生活随笔已收录在历史归档。</p>'}`)
function archiveLink(){
 return `<a class="archive" href="/history/">历史归档 <sup>${history.length}</sup> ↗</a>`
}
function timeline(list){
 return [...new Set(list.map(year))].map(y=>`<section class="year"><h3>${e(y)}</h3><div>${list.filter(p=>year(p)===y).map(row).join('')}</div></section>`).join('')
}
const topics=[...new Set(history.map(p=>p.topic))].sort()
page('history','历史归档',`<label>ARCHIVE　/　${history.length} 篇</label><h1>历史归档<span>。</span></h1>
<div class="bar"><strong>早期博客文章</strong><select aria-label="筛选旧文主题"><option value="">全部主题</option>${topics.map(t=>'<option>'+e(t)+'</option>').join('')}</select></div>${timeline(history)}`)
page('topics','分类',`<h1>文章分类<span>。</span></h1><div class="topics">${archiveLink()}${groups.map(g=>`<a href="#${encodeURIComponent(g)}">${e(g)} <sup>${current.filter(p=>p.group===g).length}</sup></a>`).join('')}</div>${groups.map(g=>`<section id="${e(g)}"><h2>${e(g)}</h2>${current.filter(p=>p.group===g).map(row).join('')}</section>`).join('')}`)
page('about','关于',`<section class="hero"><div><label>ABOUT　/　关于</label><h1>你好，我是<br>mshmyw<span>。</span></h1></div>${art}</section><article><h2>关于山间手记</h2><p>这里收录了我写代码时留下的笔记，也有读书摘记和生活随笔。你可以从<a href="/topics/">分类</a>里挑一个感兴趣的话题，或按下 / 搜索全文。</p><p>旧文章保留了写作时的技术背景，阅读时请留意发布日期。</p><a href="https://github.com/mshmyw">在 GitHub 上找到我 ↗</a></article>`)
for(const list of [history,current]) for(const [i,p] of list.entries()){
 const tokens=md.parse(p.body,{})
 await publishAssets(tokens,p.route.split("/").pop())
 const toc=tokens.flatMap((t,j)=>t.type==='heading_open'&&['h1','h2','h3'].includes(t.tag)?[`<a href="#${encodeURIComponent(t.attrGet('id'))}">${e(tokens[j+1].content)}</a>`]:[])
 const html=md.renderer.render(tokens,md.options,{})
 const link=(post,text)=>post?`<a href="${url(post)}">${text}<br>${e(post.title)}</a>`:'<div></div>'
 page(p.route,p.title,`<div class="reading"><article><label>${list===history?'<a href="/history/">历史归档</a> · '+e(p.topic):e(p.group)}　/　${e(p.date)}　·　约 ${Math.ceil(p.body.length/450)} 分钟</label><h1>${e(p.title)}</h1>${html}<div class="next">${link(list[i-1],'← 上一篇')}${link(list[i+1],'下一篇 →')}</div></article>${toc.length?'<aside>文章目录'+toc.join('')+'</aside>':''}</div>
${html.includes('language-mermaid')?'<script type="module">import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";mermaid.initialize({startOnLoad:false,securityLevel:"strict"});await mermaid.run({querySelector:".language-mermaid"})</script>':''}`)
}
console.log(posts.length,'articles')
