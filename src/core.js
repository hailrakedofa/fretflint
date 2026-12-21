/* Fretflint: pure chord-sheet, voicing, and capo arithmetic. */
const Fretflint = (() => {
  'use strict';
  const flat = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
  const sharp = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const base = {C:0,D:2,E:4,F:5,G:7,A:9,B:11};
  const mod = n => ((n % 12) + 12) % 12;
  const pitch = (letter, accidental='') => mod(base[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0));
  const normal = s => s.replaceAll('♭','b').replaceAll('♯','#').replaceAll('−','-').replaceAll('Δ','maj').replaceAll('ø','m7b5').replaceAll('°','dim');
  const aliases = new Map(Object.entries({'':'',maj:'',M:'',m:'m',min:'m','-':'m','7':'7',maj7:'maj7',M7:'maj7',m7:'m7',min7:'m7',sus:'sus4',sus2:'sus2',sus4:'sus4',add9:'add9','6':'6',m6:'m6','9':'9',m9:'m9',maj9:'maj9','11':'11','13':'13','5':'5',dim:'dim',dim7:'dim7',aug:'aug','+':'aug',m7b5:'m7b5','7sus4':'7sus4','7b9':'7b9','7#9':'7#9','7b5':'7b5','7#5':'7#5'}));
  const limits = Object.freeze({chars:30000,lines:400,tokens:1200,bytes:200000});
  function parseChord(raw) {
    const m = /^([A-G])([#b]?)([^/]*?)(?:\/([A-G])([#b]?))?$/.exec(normal(raw.trim()));
    if (!m || !aliases.has(m[3])) return null;
    return {root:pitch(m[1],m[2]),quality:aliases.get(m[3]),bass:m[4] ? pitch(m[4],m[5]) : null};
  }
  const transpose = (c, n) => ({root:mod(c.root+n), quality:c.quality, bass:c.bass===null ? null : mod(c.bass+n)});
  const code = c => c.root+':'+c.quality+':'+(c.bass===null ? '' : c.bass);
  const format = (c,spelling='flat') => {const n=spelling==='sharp'?sharp:flat;return n[c.root]+c.quality+(c.bass!==null?'/'+n[c.bass]:'');};
  const pretty = s => s.replaceAll('b','♭').replaceAll('#','♯');
  const heading = /^(?:verse|chorus|pre[- ]?chorus|post[- ]?chorus|bridge|intro|outro|interlude|instrumental|refrain|solo|tag|coda|break|vamp|hook|turnaround)(?:\s+[\w -]{1,35})?$/i;
  function parseSong(raw) {
    if(typeof raw!=='string') throw Error('The chart must be plain text.');
    if(raw.length>limits.chars) throw Error('Keep the chart under 30,001 characters.');
    if(raw.trimStart().startsWith('FRETFLINT PLAY SHEET')) throw Error('This is an exported play sheet. Open the original concert chart or a saved session instead.');
    const rows=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
    if(rows.length>limits.lines) throw Error('Use at most 400 lines per chart.');
    const warnings=[],lines=[],unique=new Map();
    let marks=0,keys=0;
    rows.forEach((row,i)=>{
      const addWarning=(message)=>warnings.push({line:i+1,message});
      const group=/^\s*\[([^[\]]+)\]\s*$/.exec(row);
      if(group && heading.test(group[1].trim())) {lines.push({kind:'section',text:group[1].trim()});return;}
      const parts=[];let pos=0;
      for(const m of row.matchAll(/\[([^[\]]*)\]/g)){
        const start=m.index,end=start+m[0].length;
        if(start>pos)parts.push({kind:'text',text:row.slice(pos,start)});
        if(++marks>limits.tokens)throw Error('Use at most 1,200 bracketed entries per chart.');
        const chord=parseChord(m[1]);
        if(chord){parts.push({kind:'chord',chord});keys++;const id=code(chord),record=unique.get(id);if(record)record.count++;else unique.set(id,{chord,count:1});}
        else if(/^(?:N\.?C\.?)$/i.test(m[1].trim()))parts.push({kind:'rest',text:'N.C.'});
        else {parts.push({kind:'unknown',text:m[0]});addWarning('Unrecognized '+m[0].slice(0,50));}
        pos=end;
      }
      if(pos<row.length)parts.push({kind:'text',text:row.slice(pos)});
      if(parts.some(p=>p.kind==='text'&&/[[\]]/.test(p.text)))addWarning('Check unmatched brackets.');
      if(/^\s*\{[^}]*\}/.test(row))addWarning('Use a [Verse] heading or plain text, not a ChordPro directive.');
      lines.push({kind:'line',parts});
    });
    return {lines,unique:[...unique.values()],warnings,keys};
  }
  // Strings run from the low E to the high e. -1 = mute; 0 = open.
  const library=new Map();
  function put(name,frets,kind='open'){const c=parseChord(name);library.set(code(c),{frets,kind});}
  const open={
    C:'x32010',A:'x02220',G:'320003',E:'022100',D:'xx0232',
    Am:'x02210',Em:'022000',Dm:'xx0231',A7:'x02020',B7:'x21202',C7:'x32310',D7:'xx0212',E7:'020100',G7:'320001',
    Cmaj7:'x32000',Amaj7:'x02120',Dmaj7:'xx0222',Fmaj7:'xx3210',Emaj7:'021100',Gmaj7:'320002',
    Am7:'x02010',Em7:'022030',Dm7:'xx0211',Asus2:'x02200',Asus4:'x02230',Dsus2:'xx0230',Dsus4:'xx0233',Esus4:'022200',
    Cadd9:'x32033',A6:'x02222',E6:'022120','C/G':'332010','G/B':'x20033','D/F#':'2x0232','D/A':'x00232','C/E':'032010','Am/E':'002210','G/D':'xx0003'
  };
  for(const [name,f] of Object.entries(open))put(name,Array.from(f,c=>c==='x'?-1:Number(c)));
  const forms={
    '':[[0,2,2,1,0,0],[-1,0,2,2,2,0]],m:[[0,2,2,0,0,0],[-1,0,2,2,1,0]],
    '7':[[0,2,0,1,0,0],[-1,0,2,0,2,0]],m7:[[0,2,0,0,0,0],[-1,0,2,0,1,0]],
    maj7:[[0,-1,1,1,0,-1],[-1,0,2,1,2,0]],
    '5':[[0,2,2,-1,-1,-1],[-1,0,2,2,-1,-1]]};
  for(const [q,banks] of Object.entries(forms))for(let pc=0;pc<12;pc++){
    const chord={root:pc,quality:q,bass:null},id=code(chord);if(library.has(id))continue;
    const x=mod(pc-4),y=mod(pc-9),k=x<=y?0:1,offset=k===0?x:y;
    const kind=q==='5'?'movable':offset===0?'open':'closed';
    const arr=banks[k].map(f=>f<0?-1:f+offset);
    // Keep each family in its lower reachable position.
    library.set(id,{frets:arr,kind});
  }
  function voicing(chord){return library.get(code(chord.bass===chord.root?{...chord,bass:null}:chord))||null;}
  function positions(song,shift=0,max=7) {
    if(!Number.isInteger(shift)||shift < -12||shift > 12||!Number.isInteger(max)||max<0||max>11)throw Error('Invalid transposition or fret limit.');
    const out=[];
    for(let fret=0;fret<=max;fret++){
      const item={fret,open:0,closed:0,movable:0,unmapped:0,total:song.keys,weight:0};
      for(const {chord,count} of song.unique){const v=voicing(transpose(chord,shift-fret));const k=v?v.kind:'unmapped';item[k]+=count;item.weight+=({open:0,movable:1,closed:2,unmapped:4})[k]*count;}
      out.push(item);
    }
    return out;
  }
  const best = positions => positions.reduce((a,b)=>b.weight<a.weight?b:a);
  const fingering = v => v.frets.map(f=>f<0?'×':String(f)).join(' ');
  function convertRow(line,shift,fret,spelling){
    if(line.kind==='section')return '['+line.text+']';
    return line.parts.map(p=>p.kind==='chord'?'['+format(transpose(p.chord,shift-fret),spelling)+']':p.kind==='rest'?'[N.C.]':p.text).join('');
  }
  const demo=Object.freeze({title:'Low Winter Sun',raw:'[Verse 1]\n[Ab]Keys in the bowl, [Eb]boots by the door,\n[Fm]Low winter sun on the [Db]kitchen floor.\n\n[Chorus]\n[Ab]Hold that note till the [Eb]streetlights glow,\n[Fm]Count me in and [Db]take it slow.',shift:0,max:7,spelling:'flat',fret:null});
  function session(data) {
    if(!data||data.format!=='fretflint/1'||typeof data.title!=='string'||data.title.length>100||typeof data.raw!=='string')throw Error('Not a valid Fretflint session.');
    const {title,raw,shift,max,spelling,fret}=data;
    if(!Number.isInteger(shift)||shift < -12||shift>12||!Number.isInteger(max)||max<0||max>11||!['flat','sharp'].includes(spelling)||(fret!==null&&(!Number.isInteger(fret)||fret<0||fret>max)))throw Error('The session contains invalid capo or display settings.');
    parseSong(raw);
    return {title,raw,shift,max,spelling,fret};
  }
  function playText(data,song,fret){
    if(!song.keys||song.warnings.length)throw Error('Resolve the chart before exporting a play sheet.');
    const shift=data.shift,spelling=data.spelling,title=data.title.trim()||'Untitled chart';
    return ['FRETFLINT PLAY SHEET',title,'Capo: '+fret+' | Sounding shift: '+(shift>0?'+':'')+shift+' semitone(s)','Chord symbols below are shapes relative to the capo.','',...song.lines.map(l=>convertRow(l,shift,fret,spelling)),'','SHAPE GUIDE  ·  low E to high e, relative to capo',...song.unique.map(({chord})=>{
      const c=transpose(chord,shift-fret),v=voicing(c);
      return format(c,spelling)+'  '+(v?fingering(v):'no diagram')+'  |  sounds '+format(transpose(chord,shift),spelling);
    })].join('\n')+'\n';
  }
  return {limits,flat,sharp,mod,parseChord,transpose,code,format,pretty,parseSong,voicing,positions,best,fingering,convertRow,demo,session,playText};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Fretflint;
