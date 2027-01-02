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
  } finally {
    await context.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
