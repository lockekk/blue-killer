// Run with playwright-core and its Chromium installed.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

(async () => {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true, viewport: null,
    args: ['--disable-extensions-except=' + __dirname, '--load-extension=' + __dirname]
  });
  try {
    context.setDefaultTimeout(5000);
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    // An extension tab can inspect the real toolbar popup without giving it a tab's width.
    const observer = context.pages()[0];
    await observer.goto(new URL('/report.html', worker.url()).href);
    await observer.waitForSelector('#enabled:enabled');
    assert.equal(await observer.inputValue('#language'), 'zh');
    await observer.click('#menu summary');
    const download = observer.waitForEvent('download');
    await observer.click('#export');
    const file = await (await download).path();
    assert.equal(JSON.parse(require('node:fs').readFileSync(file, 'utf8')).language, 'zh');
    await observer.click('#menu summary');
    for (const language of ['zh', 'en']) {
      await worker.evaluate(async language => {
        await chrome.storage.local.set({language});
        await chrome.action.openPopup();
      }, language);
      await observer.waitForFunction(language => {
        const [popup] = chrome.extension.getViews({type:'popup'});
        const doc = popup?.document;
        return doc?.querySelector('#language')?.value === language &&
          doc.querySelector('#enabled:enabled') && popup.innerWidth >= 388;
      }, language);
      const layout = await observer.evaluate(() => {
        const [popup] = chrome.extension.getViews({type:'popup'});
        const doc = popup.document;
        const label = doc.querySelector('.master strong');
        const version = doc.querySelector('#version');
        // Allow for the extra button shown when X has posts to summarize.
        const copy = doc.querySelector('header button');
        copy.hidden = false;
        const center = el => el.offsetTop + el.offsetHeight / 2;
        const result = {
          version: version.innerText,
          headerFits: version.offsetWidth > 0 && Math.abs(center(version) - center(copy)) < 4,
          width: popup.innerWidth, content: doc.body.offsetWidth,
          lines: Math.round(label.offsetHeight / parseFloat(popup.getComputedStyle(label).lineHeight)),
          overflow: doc.documentElement.scrollWidth > popup.innerWidth
        };
        popup.close();
        return result;
      });
      console.log(language, layout);
      assert.deepEqual(layout, {
        version: 'v' + require('./manifest.json').version, headerFits:true,
        width:388, content:356, lines:1, overflow:false
      });
      await observer.waitForFunction(() => !chrome.extension.getViews({type:'popup'}).length);
    }
    // Android displays the document in a tab-sized overlay. Exercise the mobile viewport
    // as well as touch hit areas, including the longest translated labels.
    const client = await context.newCDPSession(observer);
    await client.send('Emulation.setTouchEmulationEnabled', {enabled:true});
    for (const width of [320, 414]) {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width, height:800, deviceScaleFactor:2.625, mobile:true
      });
      for (const language of ['zh','en']) {
        await worker.evaluate(language => chrome.storage.local.set({language}), language);
        await observer.reload();
        await observer.waitForSelector('#enabled:enabled');
        assert.equal(await observer.inputValue('#language'), language);
        await observer.click('#menu summary');
        const mobile = await observer.evaluate(() => {
          document.querySelector('header button').hidden = false;
          const controls = document.querySelectorAll('header button, select, label, summary, form button');
          return {
            width:innerWidth, content:document.documentElement.scrollWidth,
            minHeight:Math.min(...Array.from(controls, el => el.offsetHeight)),
            font:parseFloat(getComputedStyle(document.body).fontSize)
          };
        });
        console.log(language, mobile);
        assert.equal(mobile.width, width);
        assert.equal(mobile.content, width);
        assert.ok(mobile.minHeight >= 48 && mobile.font >= 16);
      }
    }
  } finally {
    await context.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
