import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {spawnSync} from 'node:child_process'

test('发布演练只修改临时预览，保留原稿和正式文章',t=>{
 const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'blog-publish-'))
 t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}))
 fs.cpSync('content',cwd+'/content',{recursive:true})
 for(const f of ['style.css','client.js','stage.mjs','assets.mjs','build.mjs','privacy.mjs'])fs.copyFileSync(f,cwd+'/'+f)
 fs.symlinkSync(fs.realpathSync('node_modules'),cwd+'/node_modules','dir')
 const vault=cwd+'/vault'
 fs.mkdirSync(vault)
 const src=vault+'/example.md'
 const dest=cwd+'/content/notes/rehearsal-test.md'
 const page=cwd+'/.preview/notes/rehearsal-test/index.html'
 const original='---\ntitle: 演练\nslug: rehearsal-test\npublish: true\ndraft: false\n---\n首版'
 function run(mode,raw,fail=false){
  fs.writeFileSync(src,raw)
  const result=spawnSync(process.execPath,[path.resolve('.agents/skills/blog-publish/scripts/rehearse.mjs'),mode,mode==='remove'?'rehearsal-test':'example.md'],{cwd,encoding:'utf8',env:{...process.env,VAULT:vault}})
  if(fail){
   assert.notEqual(result.status,0)
   assert.match(result.stderr,/请脱敏/)
   assert(!result.stderr.includes('dummySecret'))
  }else assert.equal(result.status,0,result.stderr)
  assert.equal(fs.readFileSync(src,'utf8'),raw)
 }
 run('new',original)
 assert(!fs.existsSync(dest))
 assert.match(fs.readFileSync(page,'utf8'),/首版/)
 fs.writeFileSync(dest,original)
 run('update',original+'追加内容')
 assert.match(fs.readFileSync(page,'utf8'),/追加内容/)
 run('remove',original)
 assert(!fs.existsSync(page))
 run('preview',original.replace('publish: true','publish: false').replace('draft: false','draft: true'))
 assert.match(fs.readFileSync(page,'utf8'),/【预览】/)
 run('update',original+'\npassword=dummySecret',true)
 assert.equal(fs.readFileSync(dest,'utf8'),original)
})
