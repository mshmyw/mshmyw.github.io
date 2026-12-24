import {prepare} from './assets.mjs'
import {checkPrivacy} from './privacy.mjs'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import yaml from 'yaml'
const slug=process.argv[2]
if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug||''))throw Error('请指定草稿 slug')
const raw=fs.readFileSync('.drafts/'+slug+'.md','utf8')
checkPrivacy(raw,'导入文档')
const head=raw.match(/^---\r?\n([\s\S]*?)\r?\n---\s*/)
const meta=yaml.parse(head[1])
if(meta.slug!==slug||meta.draft!==true||meta.publish!==false)throw Error('请核对草稿标记')
const work=fs.mkdtempSync('.preview-')
try{
 execFileSync('cp',['-R','content',work+'/content'])
 for(const f of ['style.css','client.js'])fs.copyFileSync(f,work+'/'+f)
 fs.symlinkSync(fs.realpathSync('node_modules'),work+'/node_modules','dir')
 fs.mkdirSync(work+'/content/notes',{recursive:true})
 const note=await prepare(raw,fs.realpathSync(".drafts"),fs.realpathSync(".drafts/"+slug+".md"),slug)
 note.save(work+"/content")
 const {draft,publish,...fields}=meta
 fields.title='【预览】'+fields.title
 fs.writeFileSync(work+'/content/notes/'+slug+'.md','---\n'+yaml.stringify(fields)+'---\n'+note.raw.slice(head[0].length),{flag:'wx'})
 execFileSync(process.execPath,[fs.realpathSync('build.mjs')],{cwd:work,stdio:'inherit'})
 if(fs.existsSync('.drafts/mermaid.min.js')){
  fs.copyFileSync('.drafts/mermaid.min.js',work+'/dist/mermaid.min.js')
  const article=work+'/dist/notes/'+slug+'/index.html'
  fs.writeFileSync(article,fs.readFileSync(article,'utf8').replace('<script type="module">import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";','<script src="/mermaid.min.js"></script><script type="module">'))
 }
 fs.rmSync('.preview',{recursive:true,force:true})
 fs.renameSync(work+'/dist','.preview')
}finally{fs.rmSync(work,{recursive:true,force:true})}
