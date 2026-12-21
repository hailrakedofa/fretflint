'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(dir,f),'utf8'),F=require('../src/core.js');
test('the public HTML exactly matches all four source components, using no runtime dependency',()=>{
  const src={'@@STYLE@@':'style.css','@@CORE@@':'core.js','@@VIEW@@':'view.js'};
  const expected=read('src/layout.html').trim().replace(/@@(?:STYLE|CORE|VIEW)@@/g,k=>read('src/'+src[k]).trim())+'\n';
  assert.equal(read('fretflint.html'),expected);
  const html=expected,render=read('src/view.js');
  assert.doesNotMatch(html,/<script\b[^>]*\bsrc=|\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(|@import\b|url\(\s*https?:\/\//i);
  assert.match(html,/connect-src 'none'/);assert.doesNotMatch(render,/\.(innerHTML|outerHTML|insertAdjacentHTML)\s*(=|\()/);
  assert.doesNotMatch(render,/\b(?:eval|Function|localStorage|sessionStorage|indexedDB)\b/);
  assert.equal((html.match(/<script>/g)||[]).length,2);
});
test('the downloadable input and actual exported text are consistent with the bundled demo',()=>{
  assert.equal(read('examples/low-winter-sun.txt').trimEnd(),F.demo.raw);
  const s=F.parseSong(F.demo.raw);assert.equal(s.warnings.length,0);
  assert.equal(read('examples/low-winter-sun-play-sheet.txt'),F.playText(F.demo,s,1));
  assert.throws(()=>F.parseSong('\uFEFF  \n'+read('examples/low-winter-sun-play-sheet.txt')));
});
test('the shipped examples include actual WebP screenshots and a PDF',()=>{
  for(const f of ['docs/workbench.webp','docs/pocket.webp']){
    const bytes=fs.readFileSync(path.join(dir,f));assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(bytes.length>1000);
  }
  assert.ok(fs.readFileSync(path.join(dir,'examples/low-winter-sun.pdf')).subarray(0,5).equals(Buffer.from('%PDF-')));
});
