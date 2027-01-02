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
    await page.route('**/*', route => route.fulfill({
      contentType: 'text/html',
      body: '<button>Open replies</button><main></main>'
    }));
    await page.goto('https://x.com/home');
    const setup = () => page.evaluate(() => {
      document.querySelector('button').onclick = () => {
        history.pushState({}, '', '/example/status/1');
        const main = document.querySelector('main');
        main.innerHTML = '<h2>Thread</h2>';
        for (const [i, label] of ['Unfollowed Chinese blue tag','Followed Chinese blue tag','Unknown follow status','Ad','English reply'].entries()) {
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
          if (i === 0 || i === 4) {
            const media = document.createElement('div');
            media.dataset.testid = 'tweetPhoto';
            media.append(document.createElement('img'));
            post.append(media);
          }
          main.append(post);
        }
      };
    });
    await setup();
    await page.click('button');
    await page.waitForSelector('article:last-child[data-quiet-x-hidden]', {state:'attached',timeout:4000});
    const visible = () => page.locator('article:visible span').allTextContents();
    await page.waitForSelector('article[data-quiet-x-hidden]', {state:"attached",timeout:3000});
    assert.deepEqual(await visible(), ['Followed Chinese blue tag','Unknown follow status']);
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    await page.waitForTimeout(800);
    const summary = await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
      const tabId = tab.id;
      return [await chrome.action.getBadgeText({tabId}), await chrome.action.getTitle({tabId})];
    });
    assert.equal(summary[0], '3');
    assert.match(summary[1], /已保存 3 条匹配记录/);
    await page.reload();
    await setup();
    await page.click('button');
    await page.waitForSelector('article:last-child[data-quiet-x-hidden]', {state:'attached',timeout:4000});
    assert.equal(await worker.evaluate(() => chrome.action.getBadgeText({})), '3');
    // Both posts match. Only the one opened by URL should remain visible.
    const first = page.locator('article').first();
    const promoted = page.locator('article').nth(3);
    const navigate = path => page.evaluate(url => history.pushState({}, '', url), path);
    await page.evaluate(() => document.body.insertAdjacentHTML('afterbegin', `
      <div id="live-fixture">
        <div data-testid="TopNavBar" style="height:100px">For you</div>
        <div id="broadcast"><div role="grid"><nav><button data-testid="pill-contents-container">Live</button></nav></div></div>
        <header role="banner"><div style="height:153px"></div></header>
        <aside id="live"><h2>Live on X</h2></aside>
        <div data-testid="sidebarColumn">
          <div id="desktop-live"><div><h2>Live on X</h2></div>
            <div data-testid="placementTracking"><button><div data-testid="pill-contents-container">Broadcast</div></button></div>
          </div>
          <div id="neighbor"><div><h2>Trends</h2></div></div>
        </div>
        <aside id="other"><h2>Other</h2><p>Live on X</p></aside>
      </div>`));
    await page.waitForFunction(() => document.querySelector('#live-fixture header').offsetHeight === 100);
    assert.equal(await page.locator('#broadcast:visible,#live:visible').count(),0);
    assert.equal(await page.locator('#desktop-live').isVisible(),false);
    assert.equal(await page.locator('#neighbor').isVisible(),true);
    assert.equal(await page.locator('#other:visible,[data-testid=TopNavBar]:visible').count(),2);
    for (const path of ['/i/history?tab=all', '/i/lists/', '/i/lists/123', '/notifications', '/notifications/mentions?tab=all']) {
      await navigate(path);
      await page.waitForSelector('html[data-quiet-x-paused]', {state:'attached',timeout:3000});
      assert.equal((await visible()).length, 5);
      assert.equal(await page.locator('#broadcast:visible,#live:visible').count(),2);
      assert.equal(await page.locator('#desktop-live').isVisible(),true);
      assert.equal(await page.locator('#live-fixture header').evaluate(el => el.offsetHeight),153);
    }
    await navigate('/notifications-extra');
    await first.waitFor({state:'hidden',timeout:3000});
    await navigate('/i/lists-extra');
    await first.waitFor({state:'hidden',timeout:3000});
    await page.evaluate(() => document.querySelector('#live-fixture').remove());
    await navigate('/i/status/2');
    await first.waitFor({state:'visible',timeout:3000});
    await promoted.waitFor({state:'hidden',timeout:3000});
    await navigate('/example/status/5');
    await first.waitFor({state:'hidden',timeout:3000});
    await promoted.waitFor({state:'visible',timeout:3000});
    await navigate('/home');
    await promoted.waitFor({state:'hidden',timeout:3000});
    await navigate('/example/status/1');
    const popup = await context.newPage();

    // A separate test tab takes focus, so direct the popup query back to the fixture.
    await page.bringToFront();
    await popup.goto(new URL('/report.html', worker.url()).href);
    await popup.bringToFront();
    await popup.locator('main > details > summary').waitFor({timeout:3000});
    assert.equal(await popup.inputValue('#language'), 'zh');
    assert.equal(await popup.locator('main > details > summary').textContent(), '已加载 5 条，匹配 3 条');
    await popup.selectOption('#language', 'en');
    await popup.getByText('3 matched of 5 loaded').waitFor({timeout:3000});
    const master = popup.getByRole('switch', {name:'Hide on X'});
    assert.equal(await master.isChecked(), true);
    const other = await context.newPage();
    await other.route('**/*', route => route.fulfill({
      contentType:'text/html',
      body:'<a href="/i/grok">Grok</a><button>Subscribe to Premium</button>' +
        '<article data-testid="tweet"><span>Ad</span><a href="/example/status/5"><time></time></a></article>'
    }));
    await other.goto('https://x.com/home');
    const filtered = other.locator('body > a, button, article');
    await other.locator('article[data-quiet-x-hidden]').waitFor({state:'attached',timeout:3000});
    assert.equal(await other.locator('body > :visible').count(),0);
    await popup.bringToFront();
    await popup.click('#menu summary');
    assert.equal(await popup.isChecked('#skipHistoryLists'), true);
    await navigate('/notifications');
    await first.waitFor({state:'visible',timeout:3000});
    await popup.uncheck('#skipHistoryLists');
    await popup.click('[type=submit]');
    await first.waitFor({state:'hidden',timeout:3000});
    await popup.click('#menu summary');
    await popup.check('#skipHistoryLists');
    await popup.click('[type=submit]');
    await popup.getByText('Filtering skipped on this page.').waitFor({timeout:3000});
    await first.waitFor({state:'visible',timeout:3000});
    await navigate('/example/status/1');
    await first.waitFor({state:'hidden',timeout:3000});
    await popup.click('#menu summary');
    await popup.fill('#words','unsaved');
    await master.press('Space');
    await popup.getByText('Filters off', {exact:true}).waitFor({timeout:3000});
    assert.equal(await popup.inputValue('#words'),'unsaved');
    assert.equal(await popup.locator('header button').isVisible(),false);
    await first.waitFor({state:'visible',timeout:3000});
    assert.equal((await visible()).length,5);
    await other.locator('article').waitFor({state:'visible',timeout:3000});
    assert.deepEqual(await filtered.allTextContents(),['Grok','Subscribe to Premium','Ad']);
    assert.equal(await other.locator('body > :visible').count(),3);
    await other.reload();
    await other.locator('html[data-quiet-x-paused]').waitFor({state:'attached',timeout:3000});
    await other.evaluate(() => document.body.insertAdjacentHTML('beforeend',
      '<article data-testid="tweet"><span>Ad</span><a href="/example/status/111"><time></time></a></article>'));
    await page.bringToFront();
    await popup.reload();
    await popup.getByText('Filters off',{exact:true}).waitFor({timeout:3000});
    await popup.bringToFront();
    assert.equal(await master.isChecked(),false);
    await popup.click('#menu summary');
    assert.equal(await popup.inputValue('#words'),'');
    await popup.click('[type=submit]');
    await popup.waitForSelector('#menu:not([open])');
    assert.equal(await other.locator('body > :visible').count(),4);
    assert.deepEqual(await worker.evaluate(() => chrome.storage.local.get(['enabled','match:111'])),{enabled:false});
    // Rebuild the thread while paused. The first resumed summary needs fresh facts.
    await page.click('button');
    assert.equal(await page.locator('article[data-quiet-x-facts]').count(),0);
    await master.check();
    await popup.getByText('3 matched of 5 loaded').waitFor({timeout:3000});
    await other.locator('article').last().waitFor({state:'hidden',timeout:3000});
    assert.equal(await other.locator('body > :visible').count(),0);
    await other.close();
    await worker.evaluate(() => chrome.storage.local.remove('match:111'));
    assert.deepEqual(await visible(), ['Followed Chinese blue tag','Unknown follow status']);
    assert.equal(await popup.locator('main article').first().isVisible(),false);
    await popup.click('main > details > summary');
    assert.match(await popup.locator('main').innerText(), /今天的新闻/);
    assert.match(await popup.locator('main').innerText(), /Ad label/);
    assert.equal(await popup.inputValue('#language'), 'en');
    assert.equal(await popup.locator('#preview').count(), 0);
    await popup.click('#menu summary');
    const chinese = popup.locator('[value=chinese]').first();
    assert.equal(await chinese.isChecked(), false);
    await chinese.check();
    await popup.click('[type=submit]');
    await popup.getByText('2 matched of 5 loaded').waitFor({timeout:3000});
    await popup.click('#menu summary');
    await popup.fill('#words', 'draft');
    await popup.uncheck('#premium');
    await popup.selectOption('#language', 'zh');
    await popup.getByText('已加载 5 条，匹配 2 条').waitFor({timeout:3000});
    assert.equal(await popup.inputValue('#words'), 'draft');
    assert.equal(await popup.isChecked('#premium'), false);
    assert.match(await popup.locator('#menu').innerText(), /中文推/);
    await popup.click('#history summary');
    await popup.locator('#records').getByText(/广告标签/).first().waitFor({timeout:3000});
    await page.bringToFront();
    await popup.reload();
    await popup.locator('main > details > summary').waitFor({timeout:3000});
    await popup.bringToFront();
    assert.equal(await popup.inputValue('#language'), 'zh');
    assert.equal(await popup.getByRole('switch',{name:'在 X 上隐藏'}).isChecked(),true);
    assert.equal(await chinese.isChecked(), true);
    assert.equal(await popup.locator('main article').first().isVisible(),false);
    await popup.click('main > details > summary');
    assert.equal(await popup.locator('main article').first().isVisible(),true);
    assert.equal(await popup.isChecked('#premium'), true);
    await popup.selectOption('#language', 'en');
    await popup.getByText('2 matched of 5 loaded').waitFor({timeout:3000});
    assert.match(await popup.locator('main').innerText(), /Chinese posts/);
    await popup.click('main details details summary');
    assert.match(await popup.locator('main > details').innerText(), /Language not marked Chinese/);
    await popup.evaluate(() => {
      Object.defineProperty(navigator.clipboard, 'writeText', {value: async text => {window.copied = text;}});
    });
    await popup.click('header button');
    const copied = await popup.evaluate(() => window.copied);
    assert.match(copied, /Ad label: 1/);
    assert.doesNotMatch(copied, /@example|今天/);
    async function apply(expected) {
      await popup.click('[type=submit]');
      await popup.waitForSelector('#menu:not([open])');
      await popup.locator('main > details > summary').filter({hasText:expected + ' matched'}).waitFor({timeout:3000});
      assert.equal((await visible()).length, 5);
      await popup.click('#menu summary');
    }
    await popup.click('#menu summary');
    assert.equal(await popup.isChecked('#grok'), true);
    assert.equal(await popup.isChecked('#premium'), true);
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend',
      '<nav><a href="/i/grok">Grok</a><a href="/home">Home</a></nav><aside aria-label="Subscribe to Premium"><span>Subscribe to Premium</span><button>Subscribe</button></aside>'));
    await page.locator('aside').waitFor({state:'hidden',timeout:3000});
    await page.locator('nav a').first().waitFor({state:'hidden',timeout:3000});
    assert.equal(await page.locator('nav a').last().isVisible(), true);
    assert.equal(await popup.isChecked('#hideDirect'),true);
    await popup.uncheck('#hideDirect');
    await popup.uncheck('#grok');
    await popup.uncheck('#premium');
    await apply(2);
    await page.locator('aside').waitFor({state:'visible',timeout:3000});
    await page.locator('nav a').first().waitFor({state:'visible',timeout:3000});
    await chinese.uncheck();
    await apply(3);
    await popup.check('#hideDirect');
    await popup.click('[type=submit]');
    await page.locator('article').last().waitFor({state:'hidden',timeout:3000});
    assert.deepEqual(await visible(), ['Followed Chinese blue tag','Unknown follow status']);
    assert.equal(await page.locator('[data-testid="tweetPhoto"]:visible').count(),0);
    await popup.click('#menu summary');
    await popup.uncheck('#hideDirect');
    await apply(3);
    await popup.uncheck('[value=unfollowed] >> nth=0');
    await apply(5);
    await popup.locator('fieldset button').first().click();
    await apply(1);
    await popup.locator('fieldset button').first().click();
    await apply(0);
    await popup.click('#new');
    await popup.check('[value=chinese]');
    await apply(4);
    const stored = await worker.evaluate(async () => (await chrome.storage.local.get('groups')).groups);
    assert.deepEqual(stored, [{keys:['chinese']}]);
    await popup.fill('#words', 'no such phrase，ENGLISH REPLY\n今天');
    await apply(5);
    await popup.locator('fieldset button').first().click();
    await apply(2);
    await popup.locator('main article').filter({hasText:'Keyword “ENGLISH REPLY”'}).first().waitFor({timeout:3000});
    await popup.click('#history summary');
    await popup.locator('#records a').first().waitFor({timeout:3000});
    assert.equal(await popup.locator('#records a').count(), 5);
    await popup.click('#copy');
    assert.match(await popup.evaluate(() => window.copied), /https:\/\/x.com\/i\/status\/6/);
    await popup.click('#history summary');
    await popup.click('#reset');
    assert.equal(await popup.isChecked('#hideDirect'),true);
    assert.equal(await chinese.isChecked(),false);
    await chinese.check();
    await popup.uncheck('#hideDirect');
    await apply(2);
    await popup.click('#history summary');
    await popup.locator('#records a').first().waitFor({timeout:3000});
    await popup.click('#clear');
    await popup.click('#cancel');
    assert.equal(await popup.locator('#records a').count(),5);
    await popup.click('#clear');
    await popup.click('#approve');
    await popup.getByText('No saved matches yet.').waitFor({timeout:3000});
    await page.waitForTimeout(200);
    assert.equal(await worker.evaluate(() => chrome.action.getBadgeText({})), '');
    popup.setDefaultTimeout(4000);
    await popup.click('#history summary');
    if (!await popup.isVisible('#words')) await popup.click('#menu summary');
    await popup.fill('#words','@EXAMPLE4, reply');
    await popup.fill('#exceptions','Reply');
    await popup.click('[type=submit]');
    await popup.locator('main > details').getByText('Exception').first().waitFor({state:'attached',timeout:3000});
    assert.equal((await visible()).length,5);
    await popup.click('#menu summary');
    const download = popup.waitForEvent('download',{timeout:3000});
    await popup.click('#export');
    const file = await (await download).path();
    const backup = JSON.parse(require('node:fs').readFileSync(file,'utf8'));
    assert.equal(backup.language,'en');
    assert.equal(backup.skipHistoryLists,true);
    assert.deepEqual(backup.exceptions,['Reply']);
    assert.deepEqual(backup.keywords,['@EXAMPLE4','reply']);
    assert.ok(!Object.keys(backup).some(k => k.startsWith('match:')));
    await popup.fill('#exceptions','@other');
    await popup.click('[type=submit]');
    await page.locator('article').last().waitFor({state:'hidden',timeout:3000});
    await popup.setInputFiles('#backup',file);
    await popup.click('#cancel');
    assert.deepEqual(await worker.evaluate(async () => (await chrome.storage.local.get('exceptions')).exceptions),['@other']);
    await popup.setInputFiles('#backup',file);
    await popup.click('#approve');
    await page.locator('article').last().waitFor({state:'visible',timeout:3000});
    await worker.evaluate(() => chrome.storage.local.set({keywords:[],exceptions:[]}));
    await popup.close();
    await page.evaluate(() => {
      const post = document.querySelector('article');
      post.__reactFiber$fixture.return.memoizedProps.tweet.user.following = true;
      post.textContent = 'Now followed';
    });
    await page.waitForSelector('article:first-of-type:visible', {timeout: 3000});
    const outer = page.locator('article').last();
    await outer.evaluate(post => {
      post.__reactFiber$fixture.return.memoizedProps.tweet.quoted_status = {
        id_str:'900', lang:'zh', user:{is_blue_verified:true,following:false}
      };
      post.insertAdjacentHTML('beforeend','<div role="link"><div data-testid="tweetText">中文</div></div>');
    });
    await outer.waitFor({state:'hidden',timeout:3000});
    await page.waitForTimeout(250);
    const saved = await worker.evaluate(() => chrome.storage.local.get('match:6'));
    assert.equal(saved['match:6'].quoteUrl, 'https://x.com/i/status/900');
    assert.match(saved['match:6'].label, /Hidden · Quoted post/);
    await outer.evaluate(post => {
      post.__reactFiber$fixture.return.memoizedProps.tweet.quoted_status.user.following = true;
      post.lastChild.firstChild.textContent = 'Changed';
    });
    await outer.waitFor({state:'visible',timeout:3000});
    await worker.evaluate(() => chrome.storage.local.set({keywords:['changed']}));
    await outer.waitFor({state:'hidden',timeout:3000});
    await outer.evaluate(post => {
      delete post.__reactFiber$fixture.return.memoizedProps.tweet.quoted_status;
      post.lastChild.remove();
    });
    await outer.waitFor({state:'visible',timeout:3000});
    await outer.evaluate(post => post.insertAdjacentHTML('beforeend','<button aria-label="Ask Grok">AI</button>'));
    await outer.locator('button').waitFor({state:'hidden',timeout:3000});
    assert.equal(await outer.isVisible(),true);
    const body = outer.locator('[data-testid="tweetText"]');
    await outer.evaluate(post => {
      post.querySelector('[data-testid="User-Name"]').textContent = 'Grok Fan @example4';
      post.querySelector('[data-testid="tweetText"]').textContent = 'I grok this';
    });
    await page.waitForTimeout(150);
    assert.equal(await outer.isVisible(),true);
    for (const text of ['@grok explain', '请问Grok是什么', 'Subscribe to Premium']) {
      await body.evaluate((el,text) => el.textContent = text, text);
      await outer.waitFor({state:'hidden',timeout:3000});
      await body.evaluate(el => el.textContent = '@grokker');
      await outer.waitFor({state:'visible',timeout:3000});
    }
    await outer.evaluate(post => post.insertAdjacentHTML('beforeend','<div role="link"><div data-testid="tweetText">@GROK verify</div></div>'));
    await outer.waitFor({state:'hidden',timeout:3000});
    await worker.evaluate(() => chrome.storage.local.set({grok:false}));
    await outer.waitFor({state:'visible',timeout:3000});
    await worker.evaluate(() => chrome.storage.local.set({keywords:['@example4'],exceptions:['@EXAMPLE4'],grok:true}));
    await outer.waitFor({state:'visible',timeout:3000});
    await worker.evaluate(() => chrome.storage.local.set({keywords:['@example4'],exceptions:['@example40'],grok:false}));
    await outer.waitFor({state:'hidden',timeout:3000});
    await outer.evaluate(post => {
      post.querySelector('[data-testid="User-Name"]').textContent = '@other';
      post.querySelector('[data-testid="tweetText"]').textContent = 'Mention @example4';
    });
    await outer.waitFor({state:'visible',timeout:3000});
    await outer.evaluate(post => {
      post.__reactFiber$fixture.return.memoizedProps.tweet.quoted_status = {
        id_str:'990', user:{screen_name:'Example4'}
      };
      post.lastChild.firstChild.textContent = 'quoted text';
    });
    await outer.waitFor({state:'hidden',timeout:3000});
    await worker.evaluate(() => chrome.storage.local.set({exceptions:['quoted text']}));
    await outer.waitFor({state:'visible',timeout:3000});
    // English outer post, followed quote, then an unfollowed blue-tagged author.
    await worker.evaluate(() => chrome.storage.local.set({
      groups:[{keys:['blue','unfollowed']},{keys:['ad']}],keywords:[],exceptions:[]
    }));
    await outer.evaluate(post => {
      const tweet = post.__reactFiber$fixture.return.memoizedProps.tweet;
      tweet.quoted_status = {id_str:'801',lang:'en',user:{is_blue_verified:true,following:true},
        quoted_status:{id_str:'802',lang:'en',user:{is_blue_verified:true,following:false}}};
      post.lastChild.firstChild.textContent = 'First quote';
      post.lastChild.insertAdjacentHTML('beforeend','<div role="link"><div data-testid="tweetText">Second quote</div></div>');
    });
    await outer.waitFor({state:'hidden',timeout:3000});
    await page.waitForTimeout(250);
    const match = await worker.evaluate(async () => (await chrome.storage.local.get('match:6'))['match:6']);
    assert.equal(match.quoteUrl, 'https://x.com/i/status/802');
    assert.match(match.label, /#2 · Rule 1/);
    await worker.evaluate(() => chrome.storage.local.set({exceptions:['second quote']}));
    await outer.waitFor({state:'visible',timeout:3000});
    await outer.evaluate(post => {
      delete post.__reactFiber$fixture.return.memoizedProps.tweet.quoted_status.quoted_status.user.following;
      post.lastChild.lastChild.firstChild.textContent = 'Unknown relationship';
    });
    await worker.evaluate(() => chrome.storage.local.set({exceptions:[]}));
    await page.waitForTimeout(200);
    assert.equal(await outer.isVisible(),true);
    await worker.evaluate(() => chrome.storage.local.set({groups:[],keywords:['deep match'],exceptions:[]}));
    await outer.evaluate(post => {
      const tweet = post.__reactFiber$fixture.return.memoizedProps.tweet;
      tweet.quoted_status = {id_str:'803',quoted_status:{id_str:'804'}};
      post.lastChild.innerHTML = '<div data-testid="User-Name">@media</div><img alt="photo">' +
        '<div role="link"><div data-testid="User-Name">@deep</div><div data-testid="tweetText">deep match</div></div>';
    });
    await outer.waitFor({state:'hidden',timeout:3000});
    await page.waitForTimeout(200);
    const entry = await worker.evaluate(async () => (await chrome.storage.local.get('match:6'))['match:6']);
    assert.equal(entry.quoteUrl, 'https://x.com/i/status/804');
    await navigate('/example/status/6');
    await outer.waitFor({state:'visible',timeout:3000});
    await navigate('/home');
    await outer.waitFor({state:'hidden',timeout:3000});
  } finally {
    await context.close();
  }
})();
