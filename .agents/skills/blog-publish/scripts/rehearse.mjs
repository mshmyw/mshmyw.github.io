// Run from the blog root. Keep the source vault and publication tree read-only.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import yaml from 'yaml'
import MarkdownIt from 'markdown-it'
import {checkPrivacy} from '../../../../privacy.mjs'

const [mode,input]=process.argv.slice(2)
assert(['preview','new','update','remove'].includes(mode)&&input,'指定 preview/new/update 和库内路径，或 remove 和 slug')
const removing=mode==='remove'
const root=removing?null:fs.realpathSync(process.env.VAULT||path.join(os.homedir(),'obsidian'))
let slug=input,raw,source
if(!removing){
 source=fs.realpathSync(path.resolve(root,input))
 assert(source.startsWith(root+'/')&&source.endsWith('.md'),'仅选择库内 Markdown')
 raw=fs.readFileSync(source,'utf8')
 checkPrivacy(raw,'选稿')
 const meta=yaml.parse(raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1]||'')
 assert(meta?.title&&typeof meta.slug==='string','缺少标题或 slug')
 slug=meta.slug
}
assert(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug),'slug 无效')
const route='notes/'+slug
const target='content/'+route+'.md'
if(mode!=='preview')assert(fs.existsSync(target)===(mode!=='new'),'操作与文章存在状态不符')
const work=fs.mkdtempSync(path.resolve('.preview-'))
function run(script,...args){
 execFileSync(process.execPath,[path.resolve(script),...args],{cwd:work,stdio:'inherit',env:{...process.env,VAULT:root||''}})
}
try{
 execFileSync('cp',['-RL','content',work+'/content'])
 for(const f of ['style.css','client.js'])fs.copyFileSync(f,work+'/'+f)
 fs.symlinkSync(fs.realpathSync('node_modules'),work+'/node_modules','dir')
 const dest=work+'/'+target
 if(removing)fs.unlinkSync(dest)
 else if(mode==='preview'){
  const {prepare}=await import('../../../../assets.mjs')
  const note=await prepare(raw,root,source,slug)
  note.save(work+'/content')
  const head=note.raw.match(/^---\r?\n([\s\S]*?)\r?\n---\s*/)
  const fields=yaml.parse(head[1])
  delete fields.publish
  delete fields.published
  delete fields.draft
  fields.title='【预览】'+fields.title
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.writeFileSync(dest,'---\n'+yaml.stringify(fields)+'---\n'+note.raw.slice(head[0].length))
 }else run('stage.mjs',input,...(mode==='update'?['--update']:[]))
 run('build.mjs')
 const dist=work+'/dist'
 const article=dist+'/'+route+'/index.html'
 const posts=JSON.parse(fs.readFileSync(dist+'/search.json','utf8')).filter(p=>p.route===route)
 assert.equal(posts.length,removing?0:1)
 assert.equal(fs.existsSync(article),!removing)
 const link='href="/'+route+'/"'
 for(const page of ['/index.html','/topics/index.html'])
  assert.equal(fs.readFileSync(dist+page,'utf8').includes(link),!removing,page)
 if(!removing){
  const [post]=posts
  assert.equal(post.group,'AI 笔记')
  const body=fs.readFileSync(dest,'utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\s*/,'').trim()
  assert(body&&post.body===body.replace(/\s+/g,' '),'正文与搜索索引不一致')
  const count=new MarkdownIt().parse(body,{}).filter(t=>t.type==='fence'&&t.info.trim()==='mermaid').length
  if(count){
   console.log('需在浏览器验证 Mermaid 图数',count)
   if(fs.existsSync('.drafts/mermaid.min.js')){
    fs.copyFileSync('.drafts/mermaid.min.js',dist+'/mermaid.min.js')
    fs.writeFileSync(article,fs.readFileSync(article,'utf8').replace('<script type="module">import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";','<script src="/mermaid.min.js"></script><script type="module">'))
   }
  }
 }
 fs.rmSync('.preview',{recursive:true,force:true})
 fs.renameSync(dist,'.preview')
 console.log('仅本地演练通过',mode,'/'+route+'/')
}finally{fs.rmSync(work,{recursive:true,force:true})}
