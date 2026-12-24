import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import MarkdownIt from 'markdown-it'
import sharp from 'sharp'
import {checkPrivacy} from './privacy.mjs'

const md=new MarkdownIt()
const hash=data=>createHash('sha256').update(data).digest('hex')
const images=/^\.(png|jpe?g|webp|gif)$/i
const external=/^(?:https?:|mailto:|#)/i

function locate(root,file,name,line){
 const candidates=[path.resolve(path.dirname(file),name),path.resolve(root,name)]
 let target=candidates.find(p=>fs.existsSync(p))
 if(!target && !name.includes('/') && !name.startsWith('.')){
  const hits=fs.globSync('**/*',{cwd:root}).filter(p=>path.basename(p)===name)
  if(hits.length>1)throw Error('附件重名，请写完整相对路径 '+line)
  if(hits.length)target=path.join(root,hits[0])
 }
 if(!target)throw Error('找不到附件 '+line)
 const real=fs.realpathSync(target)
 if(!real.startsWith(root+'/')||path.relative(root,real).split('/').some(s=>s.startsWith('.')))
  throw Error('附件超出允许范围 '+line)
 const stat=fs.statSync(real)
 if(!stat.isFile()||stat.size>20*1024*1024)throw Error('附件无效或超过 20 MiB '+line)
 return fs.readFileSync(real)
}

function inspectText(data,line){
 const text=new TextDecoder('utf8',{fatal:true}).decode(data)
 if(text.includes('\0'))throw Error('不是纯文本 '+line)
 checkPrivacy(text,line)
}

export async function prepare(raw,root,file,slug){
 const files=new Map()
 const header=raw.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/)?.[0]||''
 const body=raw.slice(header.length)
 const lines=body.split('\n')
 for(const token of md.parse(body,{})){
  if(!token.map||!["inline","tr_open"].includes(token.type))continue
  for(let i=token.map[0];i<token.map[1];i++){
   const line='正文第 '+(i+1)+' 行'
   const pattern=/(`+).*?\1|(!?)\[\[([^\]|]+)(?:\|([^\]]*))?\]\]|(!?)\[([^\]]*)\]\((<[^>]+>|(?:[^()\s]|\([^()]*\))+)(\s+"[^"]*")?\)/g
   let result='',last=0
   for(const match of lines[i].matchAll(pattern)){
    const [full,code,wBang,wName,alias,bang,label,url,title]=match
    if(code||external.test(url||''))continue
    const name=wName??decodeURIComponent(url.replace(/^<|>$/g,''))
    checkPrivacy(name,line)
    const ext=path.extname(name).toLowerCase()
    const image=images.test(ext)
    if(!image&&!['.txt','.csv','.json'].includes(ext))throw Error('不支持的附件或内部链接 '+line)
    let data=locate(root,file,name,line)
    let suffix=ext
    if(image){
     const source=sharp(data,{limitInputPixels:40000000})
     const info=await source.metadata()
     if(!['png','jpeg','webp','gif'].includes(info.format)||info.pages>1)throw Error('仅支持静态图片 '+line)
     data=await source.autoOrient().webp({lossless:true}).toBuffer()
     suffix='.webp'
    }else inspectText(data,line)
    const dest='assets/'+slug+'/'+hash(data)+suffix
    files.set(dest,data)
    const caption=label??(alias&&!/^\d+(x\d+)?$/.test(alias)?alias:image?'图片':'附件')
    result+=lines[i].slice(last,match.index)+(image&&(wBang||bang)?'!':'')+'['+caption+'](/'+dest+(title||'')+')'
    last=match.index+full.length
   }
   lines[i]=result+lines[i].slice(last)
  }
 }
 const rewritten=lines.join('\n')
 const used=new Set()
 for(const token of md.parse(rewritten,{})){
  for(const child of token.children||[]){
   const url=child.attrGet('src')||child.attrGet('href')
   if(url&&!external.test(url)){
    if(!files.has(url.slice(1))||!url.startsWith('/'))throw Error('无法解析本地引用，请使用行内链接')
    used.add(url.slice(1))
   }
   if(child.type==='text'&&child.content.includes('[['))throw Error('请处理未解析的内部链接')
  }
 }
 return {raw:header+rewritten,save(base){
  for(const dest of used){
   const out=path.join(base,dest)
   fs.mkdirSync(path.dirname(out),{recursive:true})
   if(!fs.existsSync(out))fs.writeFileSync(out,files.get(dest),{flag:'wx'})
   else if(!fs.readFileSync(out).equals(files.get(dest)))throw Error('资源内容冲突')
  }
 }}
}

export async function publishAssets(tokens,slug){
 for(const token of tokens){
  for(const child of token.children||[]){
   const url=child.attrGet('src')||child.attrGet('href')
   if(!url?.startsWith('/assets/'))continue
   const parts=url.match(/^\/assets\/([a-z0-9-]+)\/([a-f0-9]{64})\.(webp|txt|csv|json)$/)
   if(!parts||parts[1]!==slug)throw Error('资源路径错误 '+slug)
   const data=fs.readFileSync('content'+url)
   if(hash(data)!==parts[2])throw Error('资源校验失败 '+slug)
   if(parts[3]==='webp'){
    const info=await sharp(data).metadata()
    if(info.format!=='webp'||info.exif||info.xmp||info.iptc||info.icc)throw Error('图片元数据异常 '+slug)
   }else inspectText(data,slug)
   fs.mkdirSync(path.dirname('dist'+url),{recursive:true})
   fs.writeFileSync('dist'+url,data)
  }
 }
}
