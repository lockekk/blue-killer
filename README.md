<p align="center">
  <img src="icons/128.png" width="96" height="96" alt="blue-killer ninja">
</p>

<h1 align="center">blue-killer</h1>

<p align="center">A Chrome extension for reviewing posts and hiding distractions on X.</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-blue?style=flat-square" alt="GPL-3.0"></a>
  <a href="https://ko-fi.com/lockekk"><img src="https://img.shields.io/badge/Ko--fi-Buy%20me%20a%20coffee-FF5E5B?style=flat-square&logo=kofi&logoColor=white" alt="Buy me a coffee on Ko-fi"></a>
</p>

Set rules for blue tags, follow status, Chinese posts, ads and keywords. See why a post matched, open the original and review saved links later. The popup is available in **English** and **简体中文**.

## Upgrade notes

Direct hiding is now on by default for new installations and older settings or backups that lack this option. An explicitly saved off setting stays off. To preview direct rule and keyword matches, turn off **Posts and replies matching rules or keywords** and click **Save**.

## Install in Chrome

Requires Chrome 130 or later.

1. Open [blue-killer in the Chrome Web Store](https://chromewebstore.google.com/detail/blue-killer/jnlciflnjglkhahjdikegbbbndkgkjca).
2. Click **Add to Chrome**, then **Add extension**.
3. Refresh any open X tabs. Pin **blue-killer** from Chrome’s Extensions menu.

### Install from source

1. Download the repository using **Code → Download ZIP** and unzip it, or clone it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Refresh any open X tabs. Pin **blue-killer** from Chrome’s Extensions menu.

No build step is required. To update, replace the files in the same folder, reload the extension and refresh X.

## What gets hidden?

**Opening a thread keeps the selected post visible.** Replies and other posts in the thread still follow your filters. This also applies to links from Saved matches. Returning to the feed restores normal filtering.

| Match | What happens |
| --- | --- |
| An author or term matches **Exceptions** in the post or quote | The whole post stays visible. Exceptions take priority. |
| A listed @author writes the post or its quote | The whole post is hidden. |
| A post or reply matches a rule or keyword directly | It is hidden by default. For preview only, turn off **Posts and replies matching rules or keywords** under **Hide on X**. |
| A quoted post matches a rule or keyword | The entire post containing the quote is hidden. |
| A post mentions Grok or calls @grok | The post is hidden. Grok tools and navigation are hidden separately. |
| A Premium subscription prompt appears | The prompt is hidden, including posts containing “Subscribe to Premium”. |

The Grok and Premium options are on by default. Turn either off under **Filters → Hide on X**. A Grok button or display name alone won’t hide an ordinary post. Grok detection uses text patterns and can misread ordinary English uses of the word.

## Set your rules

Open **Filters**, choose the conditions and click **Save**. Changes apply to open X tabs.

- **Within a rule**, every checked condition must match. An empty rule does nothing.
- **Across rules**, any one rule can match. By default, the first rule looks for Chinese posts from blue-tagged authors you don’t follow. The second looks for ads.
- **Keywords** match independently. Enter words or phrases separated by commas or newlines. Matching ignores case and includes partial words.

To review blue-tagged authors you don’t follow in any language, clear **Chinese posts** in the first rule. An unknown follow status won’t satisfy **I don’t follow**.

X can omit data or change its page layout. An ad placement marker alone is inconclusive, so the report labels it as unconfirmed.

## Authors, exceptions and upgrades

Under **Filters**, enter exact handles such as `@example` or text phrases, separated by commas or newlines. Handles match the author regardless of case. Mentioning an account does not count as being its author. A listed author is hidden directly, including when quoted. Plain keywords follow the direct hiding setting.

**Exceptions** take priority. If the author or text of a post or its quote matches an exception, the whole post stays visible and no new match is saved. Existing history remains available.

Click **Save**. Settings persist in Chrome local storage when updating the same extension in the same browser profile. For unpacked upgrades keep the same folder and use Reload. Before removing the extension, moving it or changing profiles, use **Export settings** to download your saved filters and language. **Import settings** validates the file and asks before replacing settings. The JSON contains private handles and terms in plain text. It excludes history.

## Review matches and privacy

The badge is blank at zero and counts unique saved post URLs across tabs and refreshes. The popup also shows how many currently loaded posts matched. **Saved matches** lets you open posts and quotes, copy history or clear it. Clearing history resets the badge and keeps your preferences.

The extension reads content X already loaded on `x.com` and `twitter.com`. It makes no additional requests to analyze posts. Chrome stores preferences and match history locally. Outside incognito, each matched post with an available ID gets one entry containing its URL, latest match time, reasons and any available matching quote link.

New history writes pause when the next batch would take local storage above 8 MiB. This leaves space for settings. Copy and clear saved matches to resume recording.

**Copy summary** omits URLs, post text and keyword values. **Copy history** includes URLs and matched keywords, so review it before sharing.

## Development

Run `node --test filter.test.cjs counts.test.cjs` for filtering and storage tests. To exercise the unpacked extension against a simulated thread in Chromium, run the following from the repository root.

```sh
npm install --no-save --package-lock=false playwright-core
npx playwright-core install chromium
node replies.browser.cjs
```

## Support

If blue-killer makes your feed easier to read, [buy me a coffee on Ko-fi](https://ko-fi.com/lockekk).

## License

[GNU General Public License v3.0](LICENSE)
