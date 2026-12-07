const {chromium}=require('playwright');const fs=require('fs');
const G=JSON.parse(fs.readFileSync('guion.json'));
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.goto('file://'+process.cwd()+'/cards.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);
for(const id of ['intro','outro']){await p.evaluate(i=>show(i),id);await p.waitForTimeout(150);await p.screenshot({path:`caps/${id}.png`});}
for(const k of Object.keys(G)){if(k==='END')continue;await p.evaluate(([t])=>show('cap',t),[G[k]]);await p.screenshot({path:`caps/${k}.png`,omitBackground:true});}
await b.close()})();
