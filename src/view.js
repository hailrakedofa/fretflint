(() => {
  'use strict';
  const F=Fretflint,$=id=>document.getElementById(id);
  const e=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;};
  const svgEl=(tag,a={})=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);return n;};
  let state={...F.demo},song=null,rank=[],recommended=0,fret=0,page=0,dirty=false;
  const totals=s=>s+' chord cue'+(s===1?'':'s');
  const showChord=(c,n=0)=>F.pretty(F.format(F.transpose(c,n),state.spelling));
  const tell=t=>{$('message').textContent=t;};
  const opt=(sel,val,txt)=>{const a=e('option','',txt);a.value=val;sel.append(a);};
  for(let n=-12;n<=12;n++)opt($('shift'),n,n===0?'No change':(n>0?'+':'')+n+(Math.abs(n)===1?' semitone':' semitones'));
  for(let n=0;n<=11;n++)opt($('max'),n,n===0?'No capo':'Fret '+n);
  function sync(){for(const [id,key] of Object.entries({titleInput:'title',chartInput:'raw',shift:'shift',max:'max',spelling:'spelling'}))$(id).value=state[key];}
  function edit(open){
    $('editor').hidden=!open;$('editBtn').setAttribute('aria-expanded',String(open));$('editBtn').lastChild.textContent=open?' Hide editor':' Edit song';
    if(open)$('chartInput').focus({preventScroll:true});else $('editBtn').focus({preventScroll:true});
  }
  $('editBtn').addEventListener('click',()=>edit($('editor').hidden));$('doneBtn').addEventListener('click',()=>edit(false));
  $('guideLink').addEventListener('click',()=>{$('guide').open=true;});
  function board(v,name){
    const start=Math.max(1,Math.min(...v.frets.filter(x=>x>0)));const high=Math.max(...v.frets);const first=high<=4?1:start;
    const rows=Math.max(4,high-first+1),cell=10,x0=22,dx=10,y0=16;
    const svg=svgEl('svg',{class:'gdiagram',viewBox:'0 0 94 '+(y0+rows*cell+6),role:'img','aria-label':name+' shape, low E to high e: '+F.fingering(v).replaceAll('×','mute')+'. Relative to capo.'});
    for(let i=0;i<6;i++){const x=x0+dx*i;svg.append(svgEl('line',{x1:x,x2:x,y1:y0,y2:y0+rows*cell,stroke:'currentColor','stroke-opacity':'.55','stroke-width':i<3?'1.1':'.8'}));}
    for(let j=0;j<=rows;j++){const y=y0+j*cell;svg.append(svgEl('line',{x1:x0,x2:x0+5*dx,y1:y,y2:y,stroke:'currentColor','stroke-opacity':j===0?'1':'.55','stroke-width':j===0&&first===1?2.6:.85}));}
    if(first>1){const n=svgEl('text',{x:x0-5,y:y0+8,fill:'currentColor','text-anchor':'end','font-size':'8','font-family':'monospace'});n.textContent=first;svg.append(n);}
    v.frets.forEach((f,i)=>{const x=x0+dx*i;
      if(f===-1){svg.append(svgEl('path',{d:'M'+(x-2.2)+' 6l4.4 4.4m0-4.4L'+(x-2.2)+' 10.4',stroke:'currentColor','stroke-width':1.15,fill:'none'}));}
      else if(!f)svg.append(svgEl('circle',{cx:x,cy:8,r:2.2,stroke:'currentColor','stroke-width':1.1,fill:'none'}));
      else svg.append(svgEl('circle',{cx:x,cy:y0+cell*(f-first+.5),r:3.4,fill:'currentColor'}));
    });return svg;
  }
  function card(entry,print=false){
    const c=F.transpose(entry.chord,state.shift-fret),name=F.pretty(F.format(c,state.spelling)),v=F.voicing(c);
    const box=e('div',print?'printcell':'diag');box.append(e('h3','',name),e('p','','sounds '+showChord(entry.chord,state.shift)));
    if(v)box.append(board(v,name));else box.append(e('div','nodg','No diagram'));return box;
  }
  function fillRack(){
    const maxPage=Math.max(0,Math.ceil(song.unique.length/4)-1);page=Math.max(0,Math.min(page,maxPage));
    const nodes=song.unique.slice(page*4,page*4+4).map(x=>card(x));
    $('rack').replaceChildren(...(nodes.length?nodes:[e('p','emptyrack','No chord shapes yet. Open the editor and add a chord in brackets.')]));
    $('rackLegend').hidden=!song.unique.length;
    const n=song.unique.length;$('rackMeta').textContent=n+' unique shape'+(n===1?'':'s');
    $('pages').hidden=maxPage===0;$('pageLabel').textContent=(page+1)+' / '+(maxPage+1);
    $('rackPrev').disabled=page===0;$('rackNext').disabled=page===maxPage;
  }
  $('rackPrev').addEventListener('click',()=>{if(page>0){page--;fillRack();if($('rackPrev').disabled)$('rackNext').focus();}});
  $('rackNext').addEventListener('click',()=>{if(page*4+4<song.unique.length){page++;fillRack();if($('rackNext').disabled)$('rackPrev').focus();}});
  function lyrics(){
    const fragment=document.createDocumentFragment();
    for(const row of song.lines){
      if(row.kind==='section'){fragment.append(e('div','sectionname',row.text));continue;}
      const line=e('div','lyrow'+(row.parts.length?'':' gap'));
      for(const p of row.parts){if(p.kind==='text')line.append(document.createTextNode(p.text));
        else if(p.kind==='chord')line.append(e('span','chordtext',showChord(p.chord,state.shift-fret)));
        else line.append(e('span',p.kind==='unknown'?'unk':'restlabel',p.text));}
      fragment.append(line);
    }return fragment;
  }
  function renderRail(){
    const active=document.activeElement, keep=active?.matches?.('.fretchoice');
    const buttons=rank.map(p=>{
      const b=e('button','fretchoice');b.type='button';b.dataset.fret=p.fret;
      b.setAttribute('aria-pressed',String(p.fret===fret));
      b.setAttribute('aria-label',(p.fret?'Capo fret '+p.fret:'Fret 0, no capo')+', '+p.open+' of '+song.keys+' open chord cues'+(p.fret===recommended?', recommended':''));
      const well=e('span','barwell');well.setAttribute('aria-hidden','true');const bar=e('i');bar.style.setProperty('--score',(song.keys?100*p.open/song.keys:0)+'%');well.append(bar);
      b.append(well,e('span','',p.fret));return b;
    });
    $('fretRail').replaceChildren(...buttons);
    if(keep)buttons[fret]?.focus({preventScroll:true});
  }
  function choose(n){state.fret=n;dirty=true;page=0;render();$('fretRail').querySelector('[data-fret="'+fret+'"]')?.focus({preventScroll:true});}
  $('fretRail').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b)choose(Number(b.dataset.fret));});
  $('fretRail').addEventListener('keydown',ev=>{if(!ev.target.closest('button'))return;const next=({ArrowLeft:fret-1,ArrowRight:fret+1,Home:0,End:state.max})[ev.key];if(next===undefined)return;ev.preventDefault();choose(Math.max(0,Math.min(state.max,next)));});
  function shiftText(){return state.shift===0?'Original pitch preserved':(state.shift>0?'Up ':'Down ')+Math.abs(state.shift)+' semitone'+(Math.abs(state.shift)===1?'':'s');}
  function render(){
    let err='';try{song=F.parseSong(state.raw);rank=F.positions(song,state.shift,state.max);recommended=F.best(rank).fret;fret=state.fret===null?recommended:state.fret;}catch(ex){err=ex.message;song=null;}
    $('invalid').hidden=!err;$('invalid').textContent=err;$('results').hidden=!!err;
    if(err){$('printArea').replaceChildren();return;}
    const blank=!song.keys,position=rank[fret],ok=!blank&&!song.warnings.length;
    $('fretNum').textContent=blank?'··':String(fret).padStart(2,'0');
    $('modeWord').textContent=blank?'AWAITING CHART':state.fret===null?'RECOMMENDED':'YOUR POSITION';$('stageHint').textContent=shiftText();
    fillRack();renderRail();
    $('openScore').textContent=position.open+' / '+song.keys;
    $('scoreLine').textContent=blank?'Bracket a chord to compare positions.':[position.closed+' closed',position.movable+' movable',position.unmapped+' without a diagram'].join(' · ');
    $('autoBtn').disabled=state.fret===null||blank;$('autoBtn').textContent=blank?'No position selected':state.fret===null?'Recommended position in use':'Use recommended position';
    $('sheetTitle').textContent=state.title.trim()||'Untitled chart';$('sheetTag').textContent=blank?'NO CHORDS':fret?'CAPO '+fret:'NO CAPO';
    $('sheetSub').textContent=blank?'Concert chart input':shiftText()+' · '+totals(song.keys);
    $('lyrics').replaceChildren(...(!state.raw.trim()?[e('p','emptyhint','Your play sheet will appear here.')]:[lyrics()]));
    $('issues').hidden=!song.warnings.length;
    if(song.warnings.length){const note=e('div','','Edit the source to resolve '+song.warnings.length+' chart warning'+(song.warnings.length===1?'':'s')+' before exporting.');const ul=e('ul');
      for(const x of song.warnings.slice(0,5))ul.append(e('li','','Line '+x.line+': '+x.message));if(song.warnings.length>5)ul.append(e('li','',(song.warnings.length-5)+' more.'));$('issues').replaceChildren(note,ul);}
    else $('issues').replaceChildren();
    $('printBtn').disabled=!ok;$('textBtn').disabled=!ok;
  }
  function printView(){
    const area=$('printArea');area.replaceChildren();
    if(!song||!song.keys||song.warnings.length){area.append(e('p','pEmpty','No printable chart. Add recognized chords and resolve warnings first.'));return;}
    const top=e('h1','',state.title.trim()||'Untitled chart'),meta=e('p','printmeta','Capo '+fret+' · '+shiftText()+' · Play shapes relative to capo');
    const shapes=e('div','printRack');for(const x of song.unique)shapes.append(card(x,true));
    area.append(top,meta,lyrics(),e('h2','','Shape guide'),shapes,e('p','prnote','Strings: low E to high e. × muted · ○ open · dots relative to capo. Fretflint.'));
  }
  window.addEventListener('beforeprint',printView);$('printBtn').addEventListener('click',()=>{printView();window.print();});
  $('autoBtn').addEventListener('click',()=>{state.fret=null;dirty=true;page=0;render();$('fretRail').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});tell('Recommended position selected.');});
  for(const [id,key] of Object.entries({titleInput:'title',chartInput:'raw'}))$(id).addEventListener('input',()=>{state[key]=$(id).value;dirty=true;page=0;tell('');render();});
  for(const key of ['shift','max','spelling'])$(key).addEventListener('change',()=>{state[key]=key==='spelling'?$(key).value:Number($(key).value);if(state.fret!==null&&state.fret>state.max)state.fret=null;dirty=true;page=0;tell('');render();});
  const filename=()=>(state.title.trim()||'untitled').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,68)||'chart';
  function download(content,name,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=e('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  $('textBtn').addEventListener('click',()=>{if(!song||!song.keys||song.warnings.length)return;download(F.playText(state,song,fret),filename()+'-capo-'+fret+'.txt','text/plain;charset=utf-8');tell('Play sheet prepared for download.');});
  $('saveFile').addEventListener('click',()=>{if(!song){tell('Resolve the chart size or format error before saving a session.');return;}download(JSON.stringify({format:'fretflint/1',...state},null,2)+'\n',filename()+'.fretflint.json','application/json');dirty=false;tell('Editable session prepared for download.');});
  const canReplace=()=>!dirty||window.confirm('Replace the chart and settings in this tab? Save a session first if you want to keep them.');
  $('openFile').addEventListener('click',()=>$('importFile').click());
  $('importFile').addEventListener('change',async()=>{
    const file=$('importFile').files[0];$('importFile').value='';if(!file)return;
    try{if(file.size>F.limits.bytes)throw Error('Local files must be 200,000 bytes or smaller.');
      const raw=await file.text();let next;
      if(/\.json$/i.test(file.name)){try{next=F.session(JSON.parse(raw));}catch{throw Error('Invalid Fretflint JSON session. Your current chart is unchanged.');}}
      else{F.parseSong(raw);next={...F.demo,title:file.name.replace(/\.[^.]+$/,'').slice(0,100),raw};}
      if(!canReplace())return;state=next;dirty=false;page=0;sync();render();tell('Opened '+file.name+'.');
    }catch(ex){tell(ex.message);}
  });
  $('demoBtn').addEventListener('click',()=>{if(!canReplace())return;state={...F.demo};dirty=false;page=0;sync();render();tell('Example concert chart restored.');});
  sync();render();
})();
