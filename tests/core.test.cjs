'use strict';
const T=require('node:test'), A=require('node:assert/strict'),F=require('../src/core.js');
const chord=s=>F.parseChord(s), label=(s,n)=>F.format(F.transpose(chord(s),n));
T('parses aliases, Unicode, slash bass, extended chords and uncommon enharmonics',()=>{
  A.equal(label('C♭maj7/G♭',0),'Bmaj7/Gb');A.equal(label('B#',0),'C');
  A.equal(label('Amin7',0),'Am7');A.equal(label('Dø/G♭',1),'Ebm7b5/G');A.equal(label('CΔ7',0),'Cmaj7');
});
T('recognized symbols transpose; unknown annotations remain unchanged and block play-sheet export',()=>{
  const s=F.parseSong('[Verse 12]\r\n[Ab]Rain [N.C.] [Hmaj] [Db/Gb] stone\r\n[Chorus]\r\n[Dm');
  A.equal(s.keys,2);A.deepEqual(s.warnings.map(x=>x.line),[2,4]);A.equal(F.convertRow(s.lines[1],0,1,'flat'),'[G]Rain [N.C.] [Hmaj] [C/F] stone');
  A.throws(()=>F.playText(F.demo,s,1));A.equal(s.lines[0].kind,'section');A.deepEqual(F.parseSong('[B#][C][C/C]').unique.map(x=>x.count),[2,1]);
});
T('root and slash bass survive inverse capo for every pitch, bass, quality, shift and fret',()=>{
  let cases=0;
  for(let pc=0;pc<12;pc++)for(const bass of [null,...Array.from({length:12},(_,i)=>i)])for(const q of ['', 'm','7','m7','maj7','sus4','13'])for(let cap=0;cap<=11;cap++)for(let shift=-12;shift<=12;shift++){
    const c={root:pc,bass,quality:q};const shape=F.transpose(c,shift-cap);
    A.equal((shape.root+cap)%12,(pc+shift+12)%12);A.equal(shape.quality,q);
    A.equal(shape.bass===null?null:(shape.bass+cap)%12,bass===null?null:(bass+shift+12)%12);
    A.deepEqual(F.parseChord(F.format(shape,'sharp')),shape);A.deepEqual(F.parseChord(F.format(shape,'flat')),shape);cases++;
  }A.equal(cases,327600);
});
T('every offered diagram contains correct pitch classes and a correct bass in standard tuning',()=>{
  const intervals={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],m7:[0,3,7,10],maj7:[0,4,7,11],'5':[0,7],sus2:[0,2,7],sus4:[0,5,7],add9:[0,2,4,7],'6':[0,4,7,9]};
  const strings = [40,45,50,55,59,64];let n=0;
  for(let root=0;root<12;root++)for(const q of Object.keys(intervals))for(const bass of [null,...Array.from({length:12},(_,i)=>i)]){
    const v=F.voicing({root,quality:q,bass});if(!v)continue;n++;A.equal(v.frets.length,6);
    const midi=v.frets.flatMap((f,i)=>f===-1?[]:[strings[i]+f]);
    A.ok(v.frets.every(f=>Number.isInteger(f)&&f>=-1&&f<=15));A.equal(Math.min(...midi)%12,bass??root);
    A.deepEqual([...new Set(midi.map(p=>(p-root+12)%12))].sort((a,b)=>a-b),(root===0 && q==="7" && (bass===null || bass===0)) ? [0,4,10] : intervals[q],F.format({root,quality:q,bass}));
  }A.ok(n>=145);
});
T('chosen position minimizes explicit fingering weights; each occurrence counts once and ties prefer the lower fret',()=>{
  const d=F.parseSong(F.demo.raw),ps=F.positions(d);A.equal(d.keys,8);A.equal(d.unique.length,4);A.equal(F.best(ps).fret,1);A.deepEqual([ps[0].open,ps[1].open,ps[1].weight],[0,8,0]);
  let rand=1324189;const next=()=>((rand=(Math.imul(rand,1664525)+1013904223)>>>0)/2**32);
  for(let i=0;i<1100;i++){
    let raw='';for(let j=0;j<1+Math.floor(next()*16);j++)raw+='['+F.flat[Math.floor(next()*12)]+['','m','7','5','dim'][Math.floor(next()*5)]+']';
    const s=F.parseSong(raw),max=Math.floor(next()*12),shift=Math.floor(next()*25)-12,arr=F.positions(s,shift,max),min=F.best(arr);
    for(const it of arr){
      const index=it.fret;const counts={open:0,movable:0,closed:0,unmapped:0};
      for(const m of raw.matchAll(/\[(.*?)\]/g)){const c=chord(m[1]);c.root=(c.root+shift-index+24)%12;const kind=F.voicing(c)?.kind||'unmapped';counts[kind]++;}
      A.equal(it.weight,counts.movable+2*counts.closed+4*counts.unmapped);A.equal(it.open+it.closed+it.movable+it.unmapped,s.keys);
      A.ok(min.weight<=it.weight);if(min.weight===it.weight)A.ok(min.fret<=it.fret);
    }
  }
});
T('session validates types and numeric bounds, strips unknown keys and preserves the input, not exported shapes',()=>{
  const data={format:'fretflint/1',...F.demo,extra:'ignore'};A.deepEqual(F.session(data),F.demo);
  for(const x of [{format:null},{raw:4},{fret:-1},{fret:8},{max:12},{max:'7'},{spelling:'???'},{shift:-13},{title:'x'.repeat(101)}])A.throws(()=>F.session({...data,...x}));
  for(const [shift,max] of [[1.5,2],[13,2],[0,12],[0,-1]])A.throws(()=>F.positions(F.parseSong(''),shift,max));
  A.throws(()=>F.parseSong('a'.repeat(30001)));A.throws(()=>F.parseSong('[C]'.repeat(1201)));A.throws(()=>F.parseSong('\n'.repeat(400)));A.equal(F.parseSong('[C]'.repeat(1200)).keys,1200);
});
T('verified shape-sheet text keeps words, rests, sections, terminal newline and documents missing diagrams',()=>{
  const data={...F.demo,raw:'[Intro]\n[A♭]  hello [G♭/B♭]x [N.C.]\n'};const s=F.parseSong(data.raw);const out=F.playText(data,s,1);
  A.ok(out.includes('[Intro]\n[G]  hello [F/A]x [N.C.]'));A.ok(out.includes('F/A  no diagram  |  sounds Gb/Bb'));A.ok(out.endsWith('\n'));A.throws(()=>F.parseSong(out));A.throws(()=>F.playText(data,F.parseSong('Words only'),1));
});
T('raw source text never implicitly parses English lyrics as chords or treats unsupported symbols as simple major',()=>{
  for(const raw of ['Am I?','Dancing and singing','[Verse 1]\nDo not change C or D.','{title:Song}'])A.equal(F.parseSong(raw).keys,0);
  for(const s of ['H','Cbanana','a','C//G','A<script>','C/Ez','E##','C/','8'])A.equal(chord(s),null);
  const s=F.parseSong('[C13]');A.equal(s.warnings.length,0);A.equal(F.positions(s,0,0)[0].unmapped,1);A.equal(F.voicing(chord('C13')),null);
});
