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
          post.insertAdjacentHTML('beforeend', '<div data-testid="User-Name">@example' + i +
            '</div><div data-testid="tweetText">' + (i === 0 ? '今天的新闻' : label) +
            '</div><a href="/example/status/' + (i+2) + '"><time></time></a>');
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
    const visible = () => page.locator('article:visible span').allTextContents();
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
    const popup = await context.newPage();

    // A separate test tab takes focus, so direct the popup query back to the fixture.
    await page.bringToFront();
    await popup.goto(new URL('/report.html', worker.url()).href);
    console.log(await popup.locator('body').innerText());
    await popup.bringToFront();
    await popup.locator('h1').waitFor({timeout:3000});
    assert.equal(await popup.locator('h1').textContent(), '2 hidden of 5 loaded');
    assert.match(await popup.locator('main').innerText(), /今天的新闻/);
    assert.match(await popup.locator('main').innerText(), /Ad label/);
    if (process.env.REPORT) await popup.locator('body').screenshot({path: process.env.REPORT});
    await popup.click('main summary');
    assert.match(await popup.locator('main details').innerText(), /Language not marked Chinese/);
    await popup.evaluate(() => {
      Object.defineProperty(navigator.clipboard, 'writeText', {value: async text => {window.copied = text;}});
    });
    await popup.click('header button');
    const copied = await popup.evaluate(() => window.copied);
    assert.match(copied, /Ad label: 1/);
    assert.doesNotMatch(copied, /@example|今天/);
    async function apply(expected) {
      await popup.click('[type=submit]');
      await popup.locator('h1').filter({hasText:expected + ' hidden'}).waitFor({timeout:3000});
      assert.equal((await visible()).length, 5 - expected);
      await popup.click('#menu summary');
    }
    await popup.click('#menu summary');
    if (process.env.REPORT) await popup.locator('#menu').screenshot({path: process.env.REPORT});
    await popup.uncheck('[value=chinese] >> nth=0');
    await apply(3);
    await popup.locator('select').first().selectOption('any');
    await apply(5);
    await popup.locator('fieldset button').first().click();
    await apply(1);
    await popup.locator('fieldset button').first().click();
    await apply(0);
    await popup.click('#new');
    await popup.check('[value=chinese]');
    await apply(4);
    const stored = await worker.evaluate(async () => (await chrome.storage.local.get('groups')).groups);
    assert.deepEqual(stored, [{mode:'all',keys:['chinese']}]);
    await popup.click('#reset');
    await apply(2);
    await popup.close();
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
