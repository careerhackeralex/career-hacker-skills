// Trusted local builds only. Pass a release folder and optionally a compact file name.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');

const {audit}=require('../skills/create-work-slides/scripts/check_slides.cjs');

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const url = pathToFileURL(path.resolve(process.argv[2],process.argv[3]||'slides.html')).href;
    const page = await browser.newPage({offline:true,reducedMotion:'reduce'});
    const errors = [];
    page.setDefaultTimeout(3500);
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.on('pageerror',e=>errors.push(String(e)));
    assert.equal(await audit(page,url,errors),105);
    const verify=async n=>{
      assert.equal(await page.textContent('#count'),n+' / 5');
      assert.equal(await page.evaluate(()=>document.querySelector('select').selectedIndex),n-1);
      assert.equal(new URL(page.url()).hash,'#'+n);
      assert.equal(await page.locator('section:not([hidden])').count(),1);
    };
    await page.setViewportSize({width:1280,height:720});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto('about:blank');
    await page.goto(url+'#4');
    await verify(4);
    const active=()=>page.evaluate(()=>document.getAnimations().filter(a=>
      a.playState==='running' && isFinite(a.effect.getTiming().iterations) &&
      a.effect.target?.closest('section,#stage')).length);
    assert.equal(await active(),0);
    await page.click('[data-n="6444"]');
    await page.keyboard.press('Home');
    await verify(1);
    await page.keyboard.press('End');
    await verify(5);
    await page.selectOption('select',{index:1});
    await verify(2);
    assert.equal(await active(),0);
    await page.locator('select').blur();
    await page.keyboard.press('ArrowRight');
    assert.ok(await page.evaluate(()=>document.getAnimations().some(a=>a.id==='delivery-cost')));
    for (const key of ['ArrowLeft','ArrowRight','ArrowRight']) await page.keyboard.press(key);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForTimeout(110);
    await verify(4);
    assert.match(await page.textContent('#delta'),/4,000원 적/);
    assert.equal(await active(),0);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(1450);
    await verify(2);
    assert.equal(await active(),0);
    await page.goto(url+'#99');
    await page.waitForFunction(()=>location.hash==='#1');
    await verify(1);
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('section:visible').count(),5);
    assert.deepEqual(errors,[]);
    console.log('Navigation, interruption, motion preference and print passed');
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1});
