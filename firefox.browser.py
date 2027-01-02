"""Run with Python, Selenium 4 and desktop Firefox in a disposable profile."""
import json
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from zipfile import ZipFile

from selenium import webdriver
from selenium.webdriver.support.ui import WebDriverWait

# Chrome rejects unpacked extensions with a top-level __pycache__ directory.
sys.dont_write_bytecode = True
from build_firefox import FILES, firefox_files


class Feed(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.end_headers()
        self.wfile.write(b"""<article data-testid="tweet">
          <div data-testid="tweetText">Fixture</div>
          <a href="/example/status/42"><time></time></a></article>
          <script>document.querySelector('article').__reactFiber$test = {
            memoizedProps:{tweet:{id_str:'42',user:{is_blue_verified:true,following:false}}}
          };</script>""")


root = Path(__file__).resolve().parent
source = {name: (root / name).read_bytes() for name in FILES}
chrome = json.loads(source['manifest.json'])
assert chrome['background'] == {'service_worker': 'status.js'}
files = firefox_files(source)
manifest = json.loads(files.pop('manifest.json'))
assert manifest['background'] == {'scripts': ['status.js']}
assert 'minimum_chrome_version' not in manifest
assert manifest['browser_specific_settings'] == chrome['browser_specific_settings']
options = webdriver.FirefoxOptions()
options.add_argument('-headless')
with tempfile.TemporaryDirectory() as tmp, HTTPServer(('127.0.0.1', 0), Feed) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    package = Path(tmp) / 'fixture.xpi'
    # Restrict the test copy to the local feed. Leave the shipping manifest intact.
    for script in manifest['content_scripts']:
        script['matches'] = ['http://127.0.0.1/*']
    manifest['background']['scripts'].append('fixture.js')
    manifest['content_scripts'][1]['js'].append('result.js')
    with ZipFile(package, 'w') as archive:
        archive.writestr('result.js', """
            browser.runtime.onMessage.addListener(message => {
                if (message.testResult) document.body.dataset.result = message.testResult;
            });
        """)
        archive.writestr('fixture.js', """
            browser.storage.onChanged.addListener(async changes => {
                if (!changes['match:42']?.newValue) return;
                await new Promise(resolve => setTimeout(resolve, 1000));
                const [tab] = await browser.tabs.query({active:true, currentWindow:true});
                const result = await browser.tabs.sendMessage(tab.id, {type:'snapshot'});
                if (result.posts.length !== 1 || result.saveError) return;
                for (let i = 0; i < 50; i++) {
                    if (await browser.action.getBadgeText({}) === '1') {
                        await browser.storage.local.set({enabled:false});
                        await new Promise(resolve => setTimeout(resolve, 500));
                        await browser.action.openPopup();
                        return;
                    }
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
            });
        """)
        # Exercise the real Firefox popup and its separate import tab with synthetic data.
        files['report.html'] = files['report.html'].replace(
            b'</html>', b'<script src="actions.js"></script></html>')
        archive.writestr('actions.js', """
            (async () => {
                const find = selector => document.querySelector(selector);
                const click = selector => find(selector).click();
                async function until(check, stage) {
                    for (let i = 0; i < 80; i++) {
                        if (await check()) return;
                        await new Promise(resolve => setTimeout(resolve, 40));
                    }
                    throw Error(stage);
                }
                if (!location.hash) {
                    await until(() => !find('#enabled').disabled, 'popup');
                    click('#history summary');
                    await until(() => !find('#clear').disabled, 'history');
                    click('#clear');
                    if (document.activeElement.id !== 'cancel') throw Error('default focus');
                    click('#cancel');
                    await new Promise(resolve => setTimeout(resolve, 100));
                    if (!(await browser.storage.local.get('match:42'))['match:42']) throw Error('cancel');
                    click('#clear');
                    click('#approve');
                    await until(async () => !(await browser.storage.local.get('match:42'))['match:42'], 'clear');
                    click('#menu summary');
                    click('#import');
                    return;
                }
                await until(() => find('#importFile').offsetHeight, 'import tab');
                const data = {format:'blue-killer-1', language:'en', groups:[], keywords:['fixture'],
                    exceptions:[], grok:true, premium:true};
                const files = new DataTransfer();
                files.items.add(new File([JSON.stringify(data)], 'test.json'));
                for (const action of ['cancel', 'approve']) {
                    find('#backup').files = files.files;
                    const pending = find('#backup').onchange();
                    await until(() => find('dialog').open, 'confirm');
                    click('#' + action);
                    await pending;
                    const saved = await browser.storage.local.get('keywords');
                    if (saved.keywords?.[0] !== (action === 'approve' ? 'fixture' : undefined))
                        throw Error('import ' + action);
                }
                return 'passed';
            })().catch(error => error.message).then(async testResult => {
                if (!testResult) return;
                const [feed] = await browser.tabs.query({url:'http://127.0.0.1/*'});
                await browser.tabs.sendMessage(feed.id, {testResult});
            });
        """)
        archive.writestr('manifest.json', json.dumps(manifest))
        for name, content in files.items():
            archive.writestr(name, content)
    with webdriver.Firefox(options=options) as driver:
        driver.install_web_extension(str(package), permanent=False)
        wait = WebDriverWait(driver, 10)
        driver.get(f'http://127.0.0.1:{server.server_port}/notifications?test=1')
        def skipped(d):
            return d.execute_script('return document.documentElement.hasAttribute("data-quiet-x-paused")')
        wait.until(skipped)
        assert driver.find_element('css selector', 'article').is_displayed()
        driver.execute_script("history.pushState({}, '', '/i/lists/123')")
        assert skipped(driver)
        driver.execute_script("history.replaceState({}, '', '/home')")
        wait.until(lambda d: not d.find_element('css selector', 'article').is_displayed())
        wait.until(lambda d: d.find_element('css selector', 'article').is_displayed())
        print('Firefox', driver.capabilities['browserVersion'], 'filter, history, badge and pause passed')
        result = wait.until(lambda d: d.find_element('css selector', 'body').get_attribute('data-result'))
        assert result == 'passed', result
        print('Firefox popup clear and tab import passed, including cancellation')
