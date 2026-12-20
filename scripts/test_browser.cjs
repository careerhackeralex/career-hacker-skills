// Optional maintainer check. Run on trusted release files in a local build folder.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');

// Ignore colour and labels. Measure the painted outline after normalising position and size.
async function silhouette(page) {
  const filter = await page.addStyleTag({content:`
    body {background:#000!important}
    #setting, main > :not(.stage-window) {visibility:hidden!important}
    #stage::before, #stage::after {display:none!important}
    #stage img {filter:brightness(0) invert(1)!important}
  `});
  try {
    const frame = await page.screenshot();
    return await page.evaluate(async raw => {
      const image = new Image();
      image.src = 'data:image/png;base64,'+raw;
      await image.decode();
      const canvas = document.createElement('canvas');
      const w = canvas.width = image.width, h = canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image,0,0);
      const pixels = ctx.getImageData(0,0,w,h).data;
      let l=w, r=0, t=h, b=0;
      for (let y=0; y<h; y++) for(let x=0; x<w; x++) {
        if(pixels[4*(w*y+x)] < 128) continue;
        l=Math.min(l,x); r=Math.max(r,x); t=Math.min(t,y); b=Math.max(b,y);
      }
      if(r-l<48 || b-t<48) throw Error('Missing or tiny model');
      const size = Math.max(r-l,b-t) + 1;
      ctx.fillStyle='black';
      ctx.fillRect(0,0,48,48);
      ctx.drawImage(image,(l+r-size)/2,(t+b-size)/2,size,size,0,0,48,48);
      return Array.from(ctx.getImageData(0,0,48,48).data.filter((_,i)=>i%4===0),n=>n>127);
    }, frame.toString('base64'));
  } finally {
    await filter.evaluate(el=>el.remove());
  }
}

async function test(browser, folder) {
  const page = await browser.newPage({offline:true, reducedMotion:'reduce', viewport:{width:1440,height:900}});
  const errors = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  const open = async name => {
    await page.goto(pathToFileURL(path.resolve(folder, name + '.html')).href);
    await page.evaluate(() => document.fonts.ready);
  };
  // The chosen palette must reach the displayed page, its prompt and a saved copy.
  const scheme = (target) => target.locator("html").evaluate(el=>{
    const css=el.ownerDocument.defaultView.getComputedStyle(el);
    return [el.dataset.palette,...["bg","fg","accent-text","accent-display-band"].map(k=>css.getPropertyValue("--"+k).trim().toLowerCase())];
  });
  const paper = ["paper","#f4f3ee","#1a1a17","#556300","#d4f527"];
  const silver = ["silver","#edf2f6","#142437","#225a95","transparent"];
  const ink = ["ink","#0a0a0a","#fafafa","#d4f527","transparent"];
  for (const name of ["slides","report","market","design"]) {
    await open(name);
    assert.deepEqual(await scheme(page),paper,name);
    const data = await page.innerText('main');
    await page.keyboard.press("p");
    assert.deepEqual(await scheme(page),silver,name);
    if (name==="design") {
      assert.match(await page.innerText('.metric'),/주문 수.*\+30%/s);
      assert.match(await page.innerText('.orders'),/5,000.*6,500/s);
      const prompt=await page.inputValue('textarea');
      assert.ok(prompt.includes("#225A95") && !prompt.includes("라임"));
      await page.click('[data-mode="ink"]');
    } else await page.click(".palette-switch");
    assert.deepEqual(await scheme(page),ink,name);
    await page.keyboard.press("p");
    assert.deepEqual(await scheme(page),paper,name);
    if (name!=="design") assert.equal(await page.innerText('main'),data);
    if (name==="report"){
      await page.locator('#count').focus();
      await page.keyboard.press("p");
      assert.deepEqual(await scheme(page),paper);
    }
  }
  await open('report');
  assert.match(await page.innerText('#march'),/6,445/);
  assert.match(await page.innerText('#april'),/5,778/);
  for (const [count, delta] of [[6444,'−4,000원'], [6445,'+5,000원']]) {
    await page.fill('#count', String(count));
    assert.equal(await page.innerText('#difference'), delta);
  }
  const pdf = await page.pdf({format:'A4', preferCSSPageSize:true});
  assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length, 1);
  await open('slides');
  for (let n = 1; n <= 5; n++) {
    assert.equal(await page.innerText('#count'), n + ' / 5');
    await page.keyboard.press('n');
    assert.ok((await page.innerText('dialog p')).trim().length);
    await page.keyboard.press('Escape');
    if (n !== 5) await page.keyboard.press('ArrowRight');
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await open('slides');
  const pose = () => page.evaluate(() => {
    const style = el => getComputedStyle(document.querySelector(el));
    return [style('#stage').transform, style('.mesh').transform];
  });
  const settle = () => page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await Promise.allSettled(document.getAnimations().map(a=>a.finished));
  });
  // A fast presenter may advance while the opening turn is still running.
  for (const ms of [150,400]) {
    await open('slides');
    const before = await page.locator('.mesh').evaluate((el,time)=>{
      const turn = el.getAnimations()[0];
      if(!turn) return false;
      turn.pause();
      turn.currentTime=time;
      return getComputedStyle(el).transform;
    },ms);
    assert.ok(before);
    await page.keyboard.press('ArrowRight');
    assert.ok(await page.locator('.mesh').evaluate(el=>
      el.getAnimations().some(a=>a.transitionProperty==='transform')), 'Lost rotation at '+ms+'ms');
    await page.keyboard.press('ArrowLeft');
  }
  await settle();
  const landscape = () => page.locator('#setting .ridge,#setting .field').evaluateAll(nodes =>
    nodes.map(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41));
  const textures = await page.locator('#setting .ridge,#setting .field').evaluateAll(nodes =>
    Promise.all(nodes.map(async el => {
      const img = new Image();
      img.src = getComputedStyle(el).backgroundImage.slice(5,-2);
      await img.decode();
      return img.src.startsWith('data:image/webp;base64,') && img.naturalWidth >= 1600;
    })));
  assert.deepEqual(textures, [true,true]);
  const firstScene = await landscape();
  assert.equal(firstScene.length,2);
  const first = await pose();
  const heroes = page.locator('#stage img:not([hidden])');
  assert.deepEqual(await heroes.evaluateAll(imgs=>Promise.all(imgs.map(async img=>{
    await img.decode();
    return img.naturalWidth >= 1400 && img.naturalHeight >= 1080;
  }))),[true,true,true,true]);
  const sky = () => page.locator('canvas.atmosphere').evaluate(c=>c.toDataURL('image/jpeg',.7));
  for (const index of [1,2,3,4,0]) {
    await page.selectOption('select',{index});
    await settle();
    // Test after the crossfade so a static scene cannot pass on transition alone.
    await page.waitForTimeout(650);
    const before = await sky();
    await page.waitForTimeout(450);
    assert.ok((await sky())!==before, 'No ambient motion on slide '+(index+1));
  }
  await page.click('#motion');
  const still = await sky();
  await page.waitForTimeout(300);
  assert.ok((await sky())===still, 'Backdrop still playing after pause');
  await page.click('#motion');
  await page.locator('[data-object=coffee]').click();
  await page.locator('#detail img').click();
  assert.equal(await page.locator('#detail.large:visible').count(),1);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#detail:visible').count(),0);
  assert.match(first[1], /^matrix/);
  const mesh = await page.locator('.mesh').elementHandle();
  await page.keyboard.press('ArrowRight');
  // Stop both transitions in mid-flight. Real transforms must move on the same model.
  const changes = await page.locator('#stage,.mesh').evaluateAll(items=>items.map(el=>{
    const turn=el.getAnimations().find(a=>a.transitionProperty==='transform');
    if(!turn) return false;
    turn.pause();
    turn.currentTime=turn.effect.getTiming().duration/2;
    return true;
  }));
  assert.deepEqual(changes,[true,true]);
  const mid = await pose();
  await page.evaluate(()=>document.getAnimations().forEach(a=>a.finish()));
  const second = await pose();
  const secondScene = await landscape();
  const drift = firstScene.map((x,i)=>Math.abs(x-secondScene[i]));
  assert.ok(drift[0] > 1 && drift[1] > drift[0], 'Near scenery must travel farther than the ridge');
  for(const i of [0,1]) {
    assert.notEqual(first[i],mid[i]);
    assert.notEqual(second[i],mid[i]);
    assert.notEqual(first[i],second[i]);
  }
  assert.ok(await mesh.evaluate(el=>el===document.querySelector('.mesh')));
  await page.keyboard.press('ArrowLeft');
  await settle();
  assert.deepEqual(await pose(),first);
  assert.deepEqual(await landscape(),firstScene);
  for(const key of ['ArrowRight','ArrowLeft','ArrowRight','ArrowRight']) await page.keyboard.press(key);
  await settle();
  assert.equal(await page.locator('.flow .step:visible').count(),5);
  await page.keyboard.press('ArrowRight');
  await settle();
  const tilts = [];
  for(const [n,expected] of [[6444,'4,000원 적'],[6445,'5,000원 많'],[6500,'500,000원 많']]) {
    await page.click('[data-n="'+n+'"]');
    assert.ok((await page.innerText('#delta')).includes(expected));
    assert.equal(await page.locator('.edge .selected').count(),Number(n!==6500));
    await settle();
    const target = [0,12,14][tilts.length];
    await page.waitForSelector('[data-frame="'+target+'"]:not([hidden])');
    // Compare the actual rendered pan heights, ignoring their central post.
    tilts.push(await page.locator('[data-frame]:not([hidden])').evaluate(img=>{
      const c=document.createElement('canvas'); c.width=140; c.height=108;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0,140,108);
      const px=ctx.getImageData(0,0,140,108).data;
      function bottom(x0,x1){
        for(let y=107;y>=0;y--) for(let x=x0;x<x1;x++) if(px[4*(140*y+x)+3]>128)return y;
        throw Error("Missing pan");
      }
      return bottom(0,45)-bottom(95,140);
    }));
  }
  assert.ok(tilts[0]*tilts[1]<0, 'The balance should reverse when one order changes the decision');
  await page.selectOption('select',{index:4});
  assert.equal(await page.locator('.fork:visible .route').count(),4);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForSelector('#motion:disabled',{state:'attached'});
  assert.equal(await page.locator('#motion:visible').count(),0);
  const models = ['coffee','truck','','balance','switch'];
  const outlines = new Map();
  for (const [width,height] of [[390,844],[1280,720],[1440,900]]) {
    await page.setViewportSize({width,height});
    for(const index of [0,1,2,3,4]) {
      await page.selectOption('select',{index});
      await page.evaluate(()=>new Promise(requestAnimationFrame));
      assert.equal(await page.locator('section:visible').count(),1);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      assert.equal(await page.evaluate(()=>document.getAnimations().length),0);
      if (width>1000) assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1));
      const copy = await page.locator('section:visible').evaluate(section => {
        const count = s => [...s.trim().replace(/\s+/gu,' ')].length;
        const title = count(section.querySelector('h1').innerText);
        const body = count([...section.querySelectorAll('p,figcaption,[data-copy]')]
          .filter(el => el.getClientRects().length)
          .map(el => el.innerText).join(' '));
        return {title, body, reason: section.dataset.copyReason?.trim()};
      });
      assert.ok(copy.reason || (copy.title<=26 && copy.body<=42 && copy.title+copy.body<=60),
        'Slide '+(index+1)+' exceeds the copy limit '+JSON.stringify(copy));
      const key = models[index];
      assert.equal(await page.getAttribute('#setting','data-plot'), ['opening','dial','vault','trace','fork'][index]);
      assert.equal(await page.getAttribute('#setting','data-still'), 'true');
      const visible = page.locator('#stage [data-model]:not([hidden])');
      assert.deepEqual(await visible.evaluateAll(els=>els.map(el=>el.dataset.model)),key?[key]:[]);
      if (width===1440 && key) {
        const mask = await silhouette(page);
        for(const [prev, other] of outlines) {
          const changed = mask.filter((on,j)=>on!==other[j]).length / mask.length;
          assert.ok(changed>.10,prev+' and '+key+' outlines are too alike: '+changed);
        }
        outlines.set(key,mask);
      }
      const view = await page.evaluate(() => {
        const active = document.querySelector('section:not([hidden])');
        const setting = document.querySelector('#setting .ridge');
        const stage = document.querySelector('#stage');
        const slot = active.querySelector('[data-pose]');
        // Bound the active geometry, including edges and moving parts.
        const faces = Array.from(stage.querySelectorAll('[data-model]:not([hidden]) img:not([hidden])'),el=>el.getBoundingClientRect());
        const min = key=>Math.min(...faces.map(box=>box[key]));
        const max = key=>Math.max(...faces.map(box=>box[key]));
        const width = max('right')-min('left'), height = max('bottom')-min('top');
        return {
          scenery: setting.getBoundingClientRect().width >= innerWidth &&
            setting.getBoundingClientRect().height >= innerHeight && +getComputedStyle(setting).opacity > .15,
          model: !!slot && stage.dataset.active===slot.dataset.object && getComputedStyle(stage).visibility==='visible' &&
            +getComputedStyle(stage).opacity===1 && Math.min(width,height)>32 &&
            min('left')>=0 && max('right')<=innerWidth && min('top')>=0 && max('bottom')<=innerHeight,
          chartOnly: !!active.dataset.chartOnly && active.querySelectorAll('.flow .step').length===5
        };
      });
      assert.deepEqual(view, {scenery:true,model:index!==2,chartOnly:index===2}, 'Scene on slide '+(index+1));
      if (index===4) assert.equal(await page.locator('.fork:visible').count(),1);
    }
  }
  await page.emulateMedia({media:'print'});
  assert.ok(await page.locator('section').evaluateAll(pages=>pages.length===5 &&
    pages.every(slide=>slide.scrollHeight<=slide.clientHeight+2)));
  const print = await page.pdf({preferCSSPageSize:true,printBackground:true});
  assert.equal(print.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,5);
  await page.emulateMedia({media:"screen"});
  await page.setViewportSize({width:1440,height:900});
  await open('market');
  const basis = await page.innerText('#cost');
  await page.fill('#rate', '1800');
  assert.notEqual(await page.innerText('#cost'), basis);
  await page.click('#reset');
  assert.equal(await page.innerText('#cost'), basis);

  await open('start');
  const visible = page.locator('iframe:visible').contentFrame();
  const choose = i => page.selectOption('select', String(i));
  await choose(4);
  await visible.locator('[data-mode="silver"]').click();
  await page.click('#request');
  assert.match(await page.inputValue("textarea"), /#225A95.*5,000.*6,500/s);
  await page.keyboard.press("Escape");
  for(const i of [0,1,2]){
    await choose(i);
    await visible.locator(".palette-switch").click();
    assert.deepEqual(await scheme(visible),silver);
    await page.click('#request');
    assert.ok((await page.inputValue("textarea")).includes("#225a95"));
    await page.keyboard.press('Escape');
    const [file]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
    const saved = await page.context().browser().newPage({offline:true, reducedMotion:"reduce"});
    try {
      const html = require("node:fs").readFileSync(await file.path(),"utf8");
      await saved.setContent(html);
      assert.deepEqual(await scheme(saved),silver);
    } finally {await saved.close()}
  }
  await choose(5);
  for(const [key,theme] of [[1,silver],[0,paper]]){
    await visible.locator('#presets button').nth(key).click();
    for(const [idx,id] of ['background','text','accent'].entries()){
      assert.equal(await visible.locator('#'+id).inputValue(),theme[idx+1]);
    }
    await page.click('#apply');
    await visible.locator('#stage').waitFor({state:'attached'});
    const state=await scheme(visible);
    assert.deepEqual(state.slice(1),theme.slice(1));
    assert.ok(await visible.locator('.palette-switch').isHidden());
    await page.click('#restore');
    await choose(5);
  }

  const theme = {version:1,name:'연습',background:'#ffffff',text:'#222222',accent:'#ffff00',
    font:'korean',spacing:1.2,radius:6,theme:'light'};
  await visible.locator('#load').setInputFiles({name:'practice.json', mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify(theme))});
  await visible.locator('#fix').waitFor({state:'visible'});
  assert.equal(await visible.locator('#name').inputValue(), theme.name);
  assert.ok(await visible.locator('#css').isDisabled());
  await visible.locator('#fix').click();
  const color = await visible.locator('#accent').inputValue();
  assert.notEqual(color, theme.accent);
  await page.click('#apply');
  for (const i of [0,1]) {
    if (i) await choose(i);
    assert.equal(await visible.locator('body').evaluate(b=>getComputedStyle(b).getPropertyValue('--accent').trim()), color);
    if (!i) assert.ok(await visible.locator('#setting').evaluate(el=>+getComputedStyle(el).opacity<.4));
    await page.click('#request');
    assert.ok((await page.inputValue('textarea')).includes(color));
    await page.keyboard.press('Escape');
  }
  await page.click('#restore');
  await visible.locator('.palette-switch').waitFor();
  await page.click('#request');
  assert.ok(!(await page.inputValue('textarea')).includes(color));
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:390,height:844});
  for (let i = 0; i < 9; i++) {
    await choose(i);
    assert.ok(await visible.locator('body').evaluate(async b => {
      const doc=b.ownerDocument;
      await doc.fonts.ready;
      return b.innerText.trim().length > 0 && doc.documentElement.scrollWidth <= doc.documentElement.clientWidth + 1;
    }), 'Narrow layout at ' + i);
  }
  assert.deepEqual(errors, []);
  console.log('OK · offline examples, A4, thresholds, four distinct silhouettes, balance reversal, render continuity, background motion and pause, zoom, copy limits, embedded textures, scene depth, chart states, diagrams, notes, palette changes, saved copies, theme import and 9 mobile views');
}

(async () => {
  assert.ok(process.argv[2], 'Usage: node scripts/test_browser.cjs BUILD_FOLDER');
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  try { await test(browser, process.argv[2]); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
