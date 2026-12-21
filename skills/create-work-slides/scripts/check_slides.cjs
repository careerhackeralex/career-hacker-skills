// Trusted local builds only. Pass a single trusted HTML file made from the slide template.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');

function inspect() {
  const slide = document.querySelector('section:not([hidden])');
  const errors = [];
  const count=selector=>[...[...slide.querySelectorAll(selector)]
    .filter(el=>el.getClientRects().length && getComputedStyle(el).visibility!=='hidden')
    .map(el=>el.innerText).join(' ').trim().replace(/\s+/gu,' ')].length;
  const title=count('h1,h2'), body=count('p,figcaption,[data-copy]');
  if(!slide.dataset.copyReason?.trim() && (title>26 || body>42 || title+body>60))
    errors.push('copy limit '+title+' + '+body);

  if (document.documentElement.scrollWidth > innerWidth + 1 || slide.scrollWidth > slide.clientWidth + 2)
    errors.push('horizontal overflow');
  for (const el of slide.querySelectorAll('h1,h2,p,figcaption,[data-copy]')) {
    // Measure the rendered lines of each intentionally separated phrase.
    const parts = [[]];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode());) {
      if (node.nodeName === 'BR') parts.push([]);
      if (node.nodeType !== 3 || node.parentElement.closest('a,code,pre')) continue;
      const range = document.createRange();
      for (let i = 0; i < node.length; i++) {
        if (/\s/.test(node.data[i])) continue;
        range.setStart(node,i);
        range.setEnd(node,i+1);
        const box = range.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        if (box.left < -1 || box.right > innerWidth+1) errors.push('clipped '+el.innerText);
        const lines = parts.at(-1);
        if (!lines.length || Math.abs(box.top-lines.at(-1).top) > box.height*.35)
          lines.push({top:box.top,text:''});
        lines.at(-1).text += node.data[i];
      }
    }
    for (const lines of parts) {
      if (lines.length<2) continue;
      const last = lines.at(-1).text;
      const count = (last.match(/[가-힣]/g)||[]).length;
      if (count && count<=4) errors.push('short line '+last+' / '+el.innerText);
    }
  }
  return [...new Set(errors)];
}

async function audit(page,url,errors=[]) {
    await page.goto(url);
    await page.evaluate(()=>document.fonts.ready);
    const count=await page.locator('section').count();
    assert.ok(count && await page.locator('select option').count()===count,'Expected one index entry per slide');
    const control=page.locator('.palette-switch');
    const themes=await control.isVisible()?['paper','silver','ink']:[await page.getAttribute('html','data-palette')];
    let turns=0;
    if(themes.length>1)while(themes[0]!==await page.getAttribute('html','data-palette')) {
      await control.click();
      if(++turns>3)throw Error('Palette control did not cycle');
    }
    let checked=0;
    for (const [width,height] of [[1920,1080],[1440,900],[1280,720],[1024,768],[768,1024],[390,844],[360,800]]) {
      await page.setViewportSize({width,height});
      for (const theme of themes) {
        assert.equal(await page.getAttribute('html','data-palette'),theme);
        for (let index=0;index<count;index++) {
          await page.selectOption('select',{index});
          assert.equal(await page.locator('section:not([hidden])').count(),1);
          assert.equal(await page.locator('section').nth(index).isVisible(),true);
          await page.evaluate(()=>document.fonts.ready);
          errors.push(...(await page.evaluate(inspect)).map(s=>[width,theme,index+1,s]));
          checked++;
        }
        if(themes.length>1)await control.click();
      }
    }
    console.log(checked,'views, findings:',errors.length,errors.slice(0,6));
    assert.deepEqual(errors,[]);
    return checked;
}
module.exports={audit};

if(require.main===module)(async()=>{
  assert.ok(process.argv[2],'Usage: node check_slides.cjs slide-file.html');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage({offline:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    await audit(page,pathToFileURL(path.resolve(process.argv[2])).href,errors);
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1});
