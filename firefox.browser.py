"""Run with Python, Selenium 4 and desktop Firefox in a disposable profile."""
import json
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from zipfile import ZipFile

from selenium import webdriver
from selenium.webdriver.support.ui import WebDriverWait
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
    with ZipFile(package, 'w') as archive:
        archive.writestr('fixture.js', """
            browser.storage.onChanged.addListener(async changes => {
                if (!changes['match:42']) return;
                await new Promise(resolve => setTimeout(resolve, 1000));
                const [tab] = await browser.tabs.query({active:true, currentWindow:true});
                const result = await browser.tabs.sendMessage(tab.id, {type:'snapshot'});
                if (result.posts.length !== 1 || result.saveError) return;
                for (let i = 0; i < 50; i++) {
                    if (await browser.action.getBadgeText({}) === '1') {
                        await browser.storage.local.set({enabled:false});
                        return;
                    }
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
            });
        """)
        archive.writestr('manifest.json', json.dumps(manifest))
        for name, content in files.items():
            archive.writestr(name, content)
    with webdriver.Firefox(options=options) as driver:
        driver.install_web_extension(str(package), permanent=False)
        wait = WebDriverWait(driver, 10)
        driver.get(f'http://127.0.0.1:{server.server_port}/home')
        wait.until(lambda d: not d.find_element('css selector', 'article').is_displayed())
        wait.until(lambda d: d.find_element('css selector', 'article').is_displayed())
        print('Firefox', driver.capabilities['browserVersion'], 'filter, history, badge and pause passed')
