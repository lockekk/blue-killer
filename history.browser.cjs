// Disposable Chromium profile. No real X requests or system clipboard writes.
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');

(async () => {
  const context = await chromium.launchPersistentContext('', {
    channel:'chromium', headless:true, viewport:{width:388,height:600},
    args:['--disable-extensions-except='+__dirname,'--load-extension='+__dirname]
  });
  try {
    context.setDefaultTimeout(10000);
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const page = context.pages()[0];
    await page.goto(new URL('/report.html', worker.url()).href);
    await page.waitForSelector('#enabled:enabled');
    await page.evaluate(async () => {
      const data = {language:'en'};
      for (let i=1; i<=2001; i++) data['match:'+i] = {
        time:1700000000000 + Math.floor(i/2), url:'https://x.com/i/status/'+i,
        label:i === 2001 ? 'Keyword “長いキーワード・週末の東京と横浜のイベント情報”' : 'Ad'
      };
      await chrome.storage.local.set(data);
      window.maxRead = 0;
      const get = api.storage.local.get.bind(api.storage.local);
      api.storage.local.get = keys => {
        window.maxRead = Math.max(window.maxRead, keys?.length ?? Infinity);
        return get(keys);
      };
      Object.defineProperty(navigator.clipboard,'writeText',{value:async data=>{window.copied = data;}});
    });
    const toggle = () => page.click('#history summary');
    await toggle();
    await page.waitForSelector('#next:enabled');
    const rows = page.locator('#records article');
    assert.equal(await rows.count(),40);
    const peak = await page.evaluate(()=>window.maxRead);
    console.log('Maximum storage read in records',peak);
    assert.ok(peak > 0 && peak <= 200);
    assert.equal(await page.locator('#pages span').textContent(),'1–40 / 2001');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),388);
    if (process.env.HISTORY_SCREENSHOT) await page.screenshot({path:process.env.HISTORY_SCREENSHOT,fullPage:true});
    await page.locator('#next').press('Enter');
    await page.waitForSelector('#previous:enabled');
    assert.equal(await page.locator('#pages span').textContent(),'41–80 / 2001');
    assert.equal(await rows.count(),40);
    await page.click('#previous');
    await page.waitForSelector('#next:enabled');
    await page.click('#copy');
    await page.waitForFunction(()=>window.copied);
    const urls = await page.evaluate(()=>window.copied.split('\n').map(row=>row.split('\t')[1]));
    assert.equal(new Set(urls).size,2001);
    assert.equal(urls.at(-1),'https://x.com/i/status/1');
    await toggle();
    await page.waitForFunction(()=>!historyKeys.length && !records.childElementCount);
    await toggle();
    await page.waitForSelector('#clear:enabled');
    await page.click('#clear');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog', {state:'hidden'});
    assert.equal((await page.evaluate(()=>api.storage.local.getKeys())).length,2002);
    await page.click('#clear');
    await page.click('#approve');
    await page.waitForSelector('#records > p:only-child');
    assert.deepEqual(await page.evaluate(()=>api.storage.local.getKeys()),['language']);
  } finally {
    await context.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
