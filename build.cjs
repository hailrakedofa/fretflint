'use strict';
const fs=require('node:fs'), path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'src',name),'utf8').trim();
const files={'@@STYLE@@':read('style.css'),'@@CORE@@':read('core.js'),'@@VIEW@@':read('view.js')};
const page=read('layout.html').replace(/@@(?:STYLE|CORE|VIEW)@@/g,k=>files[k])+'\n';
fs.writeFileSync(path.join(__dirname,'fretflint.html'),page);
