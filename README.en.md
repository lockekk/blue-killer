<p align="center">
  <img src="icons/128.png" width="96" height="96" alt="blue-killer ninja">
</p>

<h1 align="center">blue-killer</h1>

<p align="center"><a href="README.md">简体中文</a> · English</p>

<p align="center">A Chrome and Firefox extension for reviewing posts and hiding distractions on X.</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-blue?style=flat-square" alt="GPL-3.0"></a>
  <a href="https://ko-fi.com/lockekk"><img src="https://img.shields.io/badge/Ko--fi-Buy%20me%20a%20coffee-FF5E5B?style=flat-square&logo=kofi&logoColor=white" alt="Buy me a coffee on Ko-fi"></a>
</p>

Set rules for blue tags, follow status, Chinese posts, ads and keywords. See why a post matched, open the original and review saved links later. The popup defaults to **简体中文**. Choose **English** at the top to switch languages. Your choice is saved.

## Install in Chrome

Requires Chrome 130 or later.

1. Open [blue-killer in the Chrome Web Store](https://chromewebstore.google.com/detail/blue-killer/jnlciflnjglkhahjdikegbbbndkgkjca).
2. Click **Add to Chrome**, then **Add extension**.
3. Refresh any open X tabs. Pin **blue-killer** from Chrome’s Extensions menu.

## Install in Firefox

Requires desktop Firefox 144 or later. Version 0.2.3 has been submitted to Firefox Add-ons. Once published, search for `blue-killer` there, click **Add to Firefox**, confirm and refresh X.

To try it before publication, extract the source code and run `python3 build_firefox.py` in the repository root with Python 3.9 or later. Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, select the ZIP ending in `-firefox.zip` in `dist/` and refresh X. Firefox removes temporary extensions on restart. For a permanent installation, Firefox requires a signed package.

### Firefox for Android preview

We tested a temporary build on a Pixel 9. The screenshots show the updated settings for x.com in Firefox. This build is not yet available on Firefox Add-ons. The extension works in the browser only.

<p align="center">
  <img src="docs/screenshots/en-filters.png" height="400" alt="Firefox for Android with Hide on X enabled and the keyword field empty">
  <img src="docs/screenshots/en-rules.png" height="400" alt="Default rules for blue-tagged authors you don’t follow and for ads">
</p>

## Upgrade notes

Direct hiding is now on by default for new installations and older settings or backups that lack this option. An explicitly saved off setting stays off. To preview direct rule and keyword matches, turn off **Posts and replies matching rules or keywords** and click **Save**.

## What gets hidden?

By default, filtering skips X History, Lists and Notifications, including individual lists. To filter these pages too, uncheck **Skip X History, Lists and Notifications** under **Filters** and save. This setting also applies to older installations without importing anything.

On filtered pages, blue-killer hides the **Live on X** panel and the mobile broadcast row above the feed. A post mentioning “live” stays subject to your usual rules.

**Hide on X** at the top of the popup is on by default. Turn it off to show hidden content across all open X tabs and stop saving new matches. Turn it back on to resume your saved filters. The switch takes effect immediately and stays set in this browser profile, even when you reset or import rules.

**Opening a thread keeps the selected post visible.** Replies and other posts in the thread still follow your filters. This also applies to links from Saved matches. Returning to the feed restores normal filtering.

| Match | What happens |
| --- | --- |
| An author or term matches **Exceptions** in the post or quote | The whole post stays visible. Exceptions take priority. |
| A listed @author writes the post or its quote | The whole post is hidden. |
| A post or reply matches a rule or keyword directly | It is hidden by default. For preview only, turn off **Posts and replies matching rules or keywords** under **Filters**. |
| A quoted post matches a rule or keyword | The entire post containing the quote is hidden. |
| A post mentions Grok or calls @grok | The post is hidden. Grok tools and navigation are hidden separately. |
| A Premium subscription prompt appears | The prompt is hidden, including posts containing “Subscribe to Premium”. |

The Grok and Premium options are on by default. Turn either off under **Filters**. A Grok button or display name alone won’t hide an ordinary post. Grok detection uses text patterns and can misread ordinary English uses of the word.

## Set your rules

Open **Filters**, choose the conditions and click **Save**. Changes apply to open X tabs.

- **Within a rule**, every checked condition must match. An empty rule does nothing.
- **Across rules**, any one rule can match. By default, the first rule matches posts in any language from blue-tagged authors you don’t follow. The second looks for ads.
- **Keywords** match independently. Enter words or phrases separated by commas or newlines. Matching ignores case and includes partial words.

To limit the first rule to Chinese posts, check **Chinese posts**. An unknown follow status won’t satisfy **I don’t follow**.

X can omit data or change its page layout. An ad placement marker alone is inconclusive, so the report labels it as unconfirmed.

## Authors, exceptions and upgrades

Under **Filters**, enter exact handles such as `@example` or text phrases, separated by commas or newlines. Handles match the author regardless of case. Mentioning an account does not count as being its author. A listed author is hidden directly, including when quoted. Plain keywords follow the direct hiding setting.

**Exceptions** take priority. If the author or text of a post or its quote matches an exception, the whole post stays visible and no new match is saved. Existing history remains available.

Click **Save**. Settings persist in local extension storage when updating the same extension in the same browser profile. Before removing the extension, moving it or changing profiles, use **Export settings** to download your saved filters and language. **Import settings** validates the file and asks before replacing settings. The JSON contains private handles and terms in plain text. It excludes history.

## Review matches and privacy

The badge is blank at zero and counts unique saved post URLs across tabs and refreshes. The popup also shows how many currently loaded posts matched. **Saved matches** lets you open posts and quotes, copy history or clear it. Clearing history resets the badge and keeps your preferences.

The extension reads content X already loaded on `x.com` and `twitter.com`. It makes no additional requests to analyze posts. Your browser stores preferences and match history locally. Outside incognito, each matched post with an available ID gets one entry containing its URL, latest match time, reasons and any available matching quote link.

Saved matches shows 40 entries per page, newest first. Closing the panel releases its rows and index. Copy and clear apply to all pages. Copying a large history temporarily needs memory for the full text.

New history writes pause when the next batch would take local storage above 8 MiB. This leaves space for settings. Copy and clear saved matches to resume recording.

**Copy summary** omits URLs, post text and keyword values. **Copy history** includes URLs and matched keywords, so review it before sharing.

## Development

See [Debug blue-killer on real browsers](docs/dev-notes.md) for Chrome, desktop Firefox and Firefox on Android.

Chrome loads the repository root directly. Firefox needs a background script in place of Chrome’s service worker. Run `python3 build_firefox.py` after changes to generate the Firefox ZIP and a matching source ZIP in `dist/`. The root manifest stays unchanged.

Run `node --test filter.test.cjs counts.test.cjs` for filtering and storage tests. To check toolbar popup sizing in both languages and exercise a simulated thread in Chromium, run the following from the repository root.

```sh
npm install --no-save --package-lock=false playwright-core
npx playwright-core install chromium
node history.browser.cjs
node popup.browser.cjs
node replies.browser.cjs
```

Run `python3 firefox.browser.py` with desktop Firefox and Selenium 4.55.0 installed to check filtering, history, the badge and pausing on a local feed in a disposable profile.

### Debug the popup before publishing

1. In a separate Chrome profile, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
2. Pin blue-killer and open it from the toolbar. A regular tab gives `report.html` the tab's width and can mask popup sizing bugs.
3. Right-click inside the popup and choose **Inspect**. In the Console, check `[innerWidth, document.body.offsetWidth]`. At default zoom, expect `[388, 356]`. Check that the switch label fits on one line in English and Simplified Chinese.
4. After editing the popup, close and reopen it. For content script changes, reload the extension on `chrome://extensions` and refresh X.

## Support

If blue-killer makes your feed easier to read, [buy me a coffee on Ko-fi](https://ko-fi.com/lockekk).

## License

[GNU General Public License v3.0](LICENSE)
