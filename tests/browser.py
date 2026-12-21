"""Offline end-to-end QA. Requires Playwright, Pillow, PyMuPDF and Chromium.
Pass a local axe-core file for accessibility checks; no test needs a network.
"""
import argparse, io, json, tempfile
from pathlib import Path
from PIL import Image
import fitz
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
ap=argparse.ArgumentParser()
ap.add_argument('--chromium',help='Path to Chromium; defaults to the Playwright installation.')
ap.add_argument('--axe',help='Path to an existing axe.min.js (not included).')
ap.add_argument('--capture',action='store_true',help='Refresh the published desktop, mobile and play-sheet examples.')
ap.add_argument('--review-dir',type=Path,help='Optional directory for visual review material.')
args=ap.parse_args()
checks=0; audits=[]; network=[]; errors=[]
def check(value, detail):
    global checks
    checks+=1
    if not value:raise AssertionError(detail)
def match(a,b,name):check(a==b,f'{name}: {a!r} != {b!r}')
def view(pg,w,h=850):pg.set_viewport_size(dict(width=w,height=h))
def grab(pg,path,width=None):
    im=Image.open(io.BytesIO(pg.screenshot(animations='disabled'))).convert('RGB')
    if width:im.thumbnail((width,width*2))
    im.save(path,format='WEBP',quality=86,method=5)
def auditscan(pg,label):
    if not args.axe:return
    if not pg.evaluate('typeof axe !== "undefined"'):pg.add_script_tag(path=args.axe)
    r=pg.evaluate("""async () => (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}})).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({el:n.target,summary:n.failureSummary}))}))""")
    check(not r,label+' axe: '+str(r)[:1800]);audits.append(label)
def run(pg,temp):
    pg.set_default_timeout(4500);root=(ROOT/'fretflint.html').as_uri()
    pg.on('request',lambda req:network.append(req.url) if req.url.startswith(('http:','https:','ws:','wss:')) else None)
    pg.on('websocket',lambda ws:network.append(ws.url));pg.on('pageerror',lambda err:errors.append(str(err)))
    pg.on('dialog',lambda d:d.accept())
    pg.add_init_script('window.__printCalls=0;window.print=()=>{window.__printCalls++;};')
    pg.goto(root,wait_until='load')
    L=lambda id:pg.locator('#'+id)
    text=lambda id:L(id).inner_text()
    def click(id):L(id).click()
    def rendered():pg.wait_for_function("document.querySelector('#rack h3')!==null")
    def editor():
        if L('editor').is_hidden():click('editBtn')
    def closeedit():
        if L('editor').is_visible():click('doneBtn')
    def demo():
        editor();click('demoBtn');closeedit()
    def dl(id):
        with pg.expect_download() as d:click(id)
        return d.value.suggested_filename,Path(d.value.path()).read_bytes()
    def local(name,buf,mime='text/plain'):
        editor()
        with pg.expect_file_chooser() as fc:click('openFile')
        fc.value.set_files({'name':name,'mimeType':mime,'buffer':buf})
        pg.wait_for_timeout(45)
    def print_to(path,size='A4'):
        pg.pdf(path=str(path),format=size,print_background=True,display_header_footer=False)
        with fitz.open(path) as doc:return [' '.join(p.get_text().split()) for p in doc]
    rendered();match(text('fretNum'),'01','demo recommends 1')
    match(L('rack').locator('h3').all_text_contents(),['G','D','Em','C'],'four demo shapes')
    match(text('openScore'),'8 / 8','open changes');match(text('sheetTitle'),'Low Winter Sun','demo title')
    check(L('rack').locator('svg[role=img]').count()==4,'four real diagrams');check(not L('textBtn').is_disabled(),'export available');check(L('editor').is_hidden(),'editor initially collapsed')
    view(pg,1440,970);auditscan(pg,'desktop demo')
    if args.capture:grab(pg,ROOT/'docs/workbench.webp')
    if args.review_dir:grab(pg,args.review_dir/'desktop.webp',1000)
    widths=[280,320,350,360,375,390,412,479,540,629,630,631,680,720,768,800,801,900,1024,1280,1440]
    for w in widths:
        view(pg,w,830)
        dims=pg.evaluate("""() => ({doc:document.documentElement.scrollWidth,view:innerWidth,r:[...document.querySelectorAll('#rack .diag')].map(x=>x.getBoundingClientRect().width),rack:document.querySelector('#rack').scrollWidth,client:document.querySelector('#rack').clientWidth})""")
        check(dims['doc']<=w+1,f'horizontal overflow at {w}: {dims}')
        check(all(x>=47 for x in dims['r']),f'four diagrams fit at {w}')
        check(dims['rack']<=dims['client']+1,f'rack overflow at {w}')
    view(pg,390,844);auditscan(pg,'mobile demo')
    pg.evaluate('window.scrollTo({top:0,behavior:"instant"})')
    if args.capture:grab(pg,ROOT/'docs/pocket.webp')
    if args.review_dir:grab(pg,args.review_dir/'mobile.webp')
    view(pg,1200);L('fretRail').locator('[data-fret="0"]').click()
    match(text('fretNum'),'00','manual position');match(text('openScore'),'0 / 8','no capo is harder')
    match(text('modeWord'),'YOUR POSITION','manual badge')
    pg.keyboard.press('ArrowRight');match(text('fretNum'),'01','keyboard next position')
    pg.keyboard.press('End');match(text('fretNum'),'07','keyboard last');pg.keyboard.press('Home');match(text('fretNum'),'00','keyboard first')
    click('autoBtn');match(text('fretNum'),'01','auto reset');check(L('autoBtn').is_disabled(),'auto reset inactive when selected')
    L('max').select_option('0');match(L('fretRail').locator('button').count(),1,'capo limit 0');match(text('fretNum'),'00','range clamps')
    L('max').select_option('11');match(L('fretRail').locator('button').count(),12,'all twelve positions')
    L('fretRail').locator('[data-fret="11"]').click();L('max').select_option('3');check(int(text('fretNum'))<=3,'out-of-range manual selection becomes automatic')
    demo();editor();match(pg.evaluate('document.activeElement.id'),'chartInput','editor focuses source');auditscan(pg,'expanded source editor')
    raw='[Verse 1]\n[Ab]Hold  this lyric; [Db/Gb]leave the [N.C.] rest.\n[Chorus]\n[C13]No diagram is better than a wrong one.\n'
    L('titleInput').fill('Night / rehearsal');L('chartInput').fill(raw)
    L('max').select_option('11');L('shift').select_option('2');L('spelling').select_option('sharp')
    closeedit();L('fretRail').locator('[data-fret="3"]').click()
    match(text('stageHint'),'Up 2 semitones','intentional sounding transposition')
    match(L('rack').locator('h3').all_text_contents(),['G','C/F','B13'],'shape arithmetic with slash bass')
    match(L('rack').locator('p').all_text_contents(),['sounds A♯','sounds D♯/G♯','sounds D13'],'concert labels')
    match(L('rack').locator('.nodg').count(),2,'unmapped shapes explicitly shown')
    name,out=dl('textBtn');match(name,'night-rehearsal-capo-3.txt','safe export filename')
    out=out.decode('utf8');check('[G]Hold  this lyric; [C/F]leave the [N.C.] rest.' in out,'lyric spacing and rest preserved')
    check('C/F  no diagram  |  sounds D#/G#' in out,'slash bass report accurate')
    click('printBtn');match(pg.evaluate('window.__printCalls'),1,'native print requested');check(L('printArea').locator('.printcell').count()==3,'all printable diagrams')
    editor();name,session=dl('saveFile');match(name,'night-rehearsal.fretflint.json','session name');payload=json.loads(session);match(payload['fret'],3,'manual fret serialized');match(payload['raw'],raw,'session stores concert input');match(payload['format'],'fretflint/1','schema ID')
    pg.reload();rendered();local(name,session,'application/json');match(L('chartInput').input_value(),raw,'actual file picker round trip')
    match(text('fretNum'),'03','restored manual fret');match(L('shift').input_value(),'2','restored shift');match(L('spelling').input_value(),'sharp','restored note names')
    local('broken.json',b'{"format":"unexpected"}','application/json');check('Invalid' in text('message'),'bad JSON explained');match(L('chartInput').input_value(),raw,'malformed file does not replace chart')
    local('large.txt',b'X'*200001);check('200,000' in text('message'),'oversize file veto');match(L('chartInput').input_value(),raw,'oversize import leaves data')
    local('shapes.txt',out.encode());check('original concert' in text('message'),'cannot silently reinterpret exported shapes');match(L('chartInput').input_value(),raw,'reimport safeguard unchanged')
    local('original-song.txt',b'[Bridge]\r\n[Db]Hello [Gb]again.');check('Opened original-song' in text('message'),'source file opened');match(text('sheetTitle'),'original-song','filename title');check('[Db]Hello' in L('chartInput').input_value(),'browser populated raw chart')
    L('chartInput').fill('[Verse]\n[C] <em data-fretflint-sentinel>plain</em> [Not a chord]\n[Dm')
    check(L('issues').is_visible(),'bad symbols cause warnings');check('Line 2' in text('issues') and 'Line 3' in text('issues'),'warnings point to affected lines')
    check(L('printBtn').is_disabled() and L('textBtn').is_disabled(),'no exporting ambiguous charts');match(pg.locator('[data-fretflint-sentinel]').count(),0,'markup displayed as text')
    check('<em' in text('lyrics'),'literal markup preserved');auditscan(pg,'warnings')
    L('chartInput').fill('[Verse 1]\nJust lyrics, no chord symbols.');match(text('fretNum'),'··','no chords');check(L('textBtn').is_disabled(),'no false exports')
    L('chartInput').fill('\n'*401);check(L('invalid').is_visible(),'size threshold displayed');check(L('results').is_hidden(),'no stale result for invalid input')
    L('chartInput').fill('[C][D][E][F][G][A][B][C7][A7]');check(L('invalid').is_hidden(),'recovers after correcting size')
    closeedit();match(text('pageLabel'),'1 / 3','diagram pagination');click('rackNext');match(text('pageLabel'),'2 / 3','next diagrams');click('rackNext');match(L('rack').locator('h3').count(),1,'last page of diagrams');click('rackPrev');match(text('pageLabel'),'2 / 3','previous diagrams')
    demo();name,out=dl('textBtn')
    if args.capture:(ROOT/'examples/low-winter-sun-play-sheet.txt').write_bytes(out)
    path=temp/'sample.pdf';pages=print_to(path)
    match(len(pages),1,'example is one A4 page');check('Low Winter Sun' in pages[0] and 'Capo 1' in pages[0] and 'Shape guide' in pages[0],'PDF includes plan and shapes');check('Edit song' not in pages[0] and 'Compare positions' not in pages[0],'PDF excludes workbench chrome')
    if args.capture:(ROOT/'examples/low-winter-sun.pdf').write_bytes(path.read_bytes())
    if args.review_dir:
        with fitz.open(path) as doc:doc[0].get_pixmap(matrix=fitz.Matrix(1,1)).save(str(args.review_dir/'print.png'))
    editor();L('titleInput').fill('Long concert');L('chartInput').fill('[Verse 1]\n'+'\n'.join('[C]Rehearsal line '+str(n) for n in range(160))+'\n[G]Last note on page set.')
    closeedit();longpages=print_to(temp/'long.pdf','Letter');check(len(longpages)>1,'long chart paginates');alltext=' '.join(longpages);check('Last note on page set.' in alltext and 'Shape guide' in alltext,'last line and shape guide survive pagination')
    click('guideLink');check(L('guide').evaluate('(x)=>x.open'),'field notes link opens guide')
    demo();view(pg,320,700);editor();auditscan(pg,'narrow editor');check(pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'source editor fits 320px')
    match(network,[],'no network requests or websockets');match(errors,[],'no uncaught JS errors')
    return dict(viewports=len(widths),example_pages=len(pages),long_pages=len(longpages))
if args.review_dir:args.review_dir.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='fretflint-qa-') as d,sync_playwright() as p:
    b=p.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--renderer-process-limit=1','--disable-extensions','--disable-background-networking','--disable-site-isolation-trials','--no-zygote'])
    try:
        ctx=b.new_context(offline=True,viewport={'width':1280,'height':900},reduced_motion='reduce',accept_downloads=True)
        try:stats=run(ctx.new_page(),Path(d))
        finally:ctx.close()
        mobile=b.new_context(**p.devices['Pixel 7'],offline=True,reduced_motion='reduce',accept_downloads=True)
        try:
            mp=mobile.new_page();mp.set_default_timeout(4500)
            mp.on('request',lambda r:network.append(r.url) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
            mp.on('websocket',lambda ws:network.append(ws.url));mp.on('pageerror',lambda err:errors.append(str(err)))
            mp.goto((ROOT/'fretflint.html').as_uri(),wait_until='load')
            check(mp.evaluate('navigator.maxTouchPoints')>0,'touch-capable device emulation')
            mp.locator('#editBtn').tap();check(mp.locator('#editor').is_visible(),'touch editor opens')
            mp.locator('#chartInput').fill('[Db]Rehearsal [Ab]line');mp.locator('#doneBtn').tap()
            mp.locator('#fretRail [data-fret="1"]').tap()
            match(mp.locator('#rack h3').all_text_contents(),['C','G'],'touch capo selection')
            with mp.expect_download() as dwn:mp.locator('#textBtn').tap()
            check('[C]Rehearsal [G]line' in Path(dwn.value.path()).read_text(),'actual mobile-emulated download')
            mp.set_viewport_size({'width':844,'height':390})
            check(mp.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'mobile landscape layout')
            mp.locator('#guideLink').tap();check(mp.locator('#guide').evaluate('(x)=>x.open'),'touch guide navigation')
            auditscan(mp,'touch landscape')
        finally:mobile.close()
        match(network,[],'all contexts offline');match(errors,[],'all contexts no page errors')
        print(json.dumps(dict(**stats,assertions=checks,axe=audits,touch_device='Pixel 7 (emulated)',http_or_ws=network,page_errors=errors),indent=2))
    finally:b.close()
