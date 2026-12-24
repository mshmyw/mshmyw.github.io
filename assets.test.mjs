import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import {prepare} from './assets.mjs'

test('选择性导入与附件检查',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'vault-'))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 fs.mkdirSync(root+'/图')
 await sharp({create:{width:3,height:2,channels:3,background:'red'}}).withMetadata().png().toFile(root+'/图/a b.png')
 fs.writeFileSync(root+'/x.txt','hello')
 fs.writeFileSync(root+'/private.txt','password=abcdefg')
 const run=text=>prepare(text,root,root+'/note.md','demo')
 const table=await run("|文件|\n|---|\n|[示例](x.txt)|")
 assert.match(table.raw,/assets\/demo\//)
 const note=await run('![[a b.png|截图]]\n![图](图/a%20b.png)\n[x](x.txt)\n\n```\n![[missing.png]]\n```')
 note.save(root)
 const dir=root+'/assets/demo/'
 const files=fs.readdirSync(dir)
 assert.equal(files.length,2)
 assert.equal(note.raw.match(/\.webp/g).length,2)
 assert.match(note.raw,/!\[\[missing.png\]\]/)
 const meta=await sharp(dir+files.find(f=>f.endsWith('.webp'))).metadata()
 assert.equal(meta.exif,undefined)
 assert.equal(meta.icc,undefined)
 await assert.rejects(run('![[missing.png]]'),/找不到附件/)
 await assert.rejects(run('[[private.txt]]'),/请脱敏/)
 fs.symlinkSync('/etc/hosts',root+'/outside.txt')
 await assert.rejects(run('[x](outside.txt)'),/超出允许范围/)
})
