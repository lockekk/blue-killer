// Run with playwright-core and its Chromium installed.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

(async () => {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true, viewport: { width: 600, height: 300 },
    args: ['--disable-extensions-except=' + __dirname, '--load-extension=' + __dirname]
  });
  try {
    const page = await context.newPage();
    page.on('console', msg => console.log(msg.text()));
    await page.route('**/*', route => route.fulfill({
      contentType: 'text/html',
      body: '<button>Open replies</button><main></main>'
    }));
    await page.goto('https://x.com/home');
    await page.evaluate(() => {
      document.querySelector('button').onclick = () => {
        history.pushState({}, '', '/example/status/1');
        const main = document.querySelector('main');
        main.innerHTML = '<h2>Thread</h2>';
        for (const [i, label] of ['Unfollowed Chinese blue check','Followed Chinese blue check','Unknown follow status','Ad','English reply'].entries()) {
          const post = document.createElement('article');
          post.dataset.testid = 'tweet';
          post.innerHTML = '<span>' + label + '</span>';
          post.__reactFiber$fixture = { return: { memoizedProps: { tweet: {
            id_str: String(i+2), lang: i === 4 ? 'en' : 'zh',
            user: { is_blue_verified: true, following: [false,true,undefined,false,false][i] }
          } } } };
          main.append(post);
        }
      };
    });
    await page.click('button');
    await page.waitForSelector('article:last-child[data-quiet-x-reason]', {timeout: 4000});
    const visible = () => page.locator('article:visible').allTextContents();
    console.log('Visible', await visible());
    assert.deepEqual(await visible(), ['Followed Chinese blue check','Unknown follow status','English reply']);
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    await page.waitForTimeout(800);
    const summary = await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
      const tabId = tab.id;
      return [await chrome.action.getBadgeText({tabId}), await chrome.action.getTitle({tabId})];
    });
    console.log(summary);
    assert.equal(summary[0], '2');
    assert.match(summary[1], /follow status is unknown: 1/);
    if (process.env.ARTIFACT) await page.screenshot({path: process.env.ARTIFACT});
    await page.evaluate(() => {
      const post = document.querySelector('article');
      post.__reactFiber$fixture.return.memoizedProps.tweet.user.following = true;
      post.textContent = 'Now followed';
    });
    await page.waitForSelector('article:first-of-type:visible', {timeout: 3000});
  } finally {
    await context.close();
  }
})();
