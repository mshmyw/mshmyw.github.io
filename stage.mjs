import {prepare} from './assets.mjs'
import os from 'node:os'
import {checkPrivacy} from './privacy.mjs'
import fs from 'node:fs'
import path from 'node:path'
import yaml from 'yaml'
const root=fs.realpathSync(process.env.VAULT||path.join(os.homedir(),'obsidian'))
const file=fs.realpathSync(path.resolve(root,process.argv[2]||''))
if(!file.startsWith(root+'/')||!file.endsWith('.md'))throw Error('请选择库内 Markdown')
const raw=fs.readFileSync(file,'utf8')
checkPrivacy(raw,'导入文档')
const m=yaml.parse(raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1]||'')
if(m?.publish!==true||m.draft!==false||!m.title||typeof m.slug!=='string'||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.slug))throw Error('需要 title、英文 slug、publish: true、draft: false')
if(/BEGIN .*PRIVATE KEY|SUBID=/i.test(raw))throw Error("请处理敏感字段")
fs.mkdirSync('content/notes',{recursive:true})
const out='content/notes/'+m.slug+'.md'
if(fs.existsSync(out)&&process.argv[3]!=="--update")throw Error("文章已存在，请使用 --update")
const note=await prepare(raw,root,file,m.slug)
note.save("content")
fs.writeFileSync(out,note.raw,{flag:process.argv[3]==="--update"?"w":"wx"})
console.log('仅复制到本地，请审核后提交',out)
