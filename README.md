# Quiet X Feed

In Chrome, open `chrome://extensions`, enable Developer mode, choose Load unpacked and select this directory. Reload X. Disable the extension and reload to restore the feed.

By default, hides posts labeled as ads independently of the author. Also hides posts when X reports Chinese (zh or zh-*), a blue check and an explicit false follow status. Missing follow information leaves ordinary posts visible. The rule applies across X, including replies and profiles.

The extension reads X timeline responses in the tab. It sends no requests. Only filter preferences are saved in Chrome local storage. X can change its markup or omit fields, so some posts may remain visible. Follow changes may require a refresh.

Run `node --test filter.test.cjs` for simulated timeline checks.

## Checking an opened thread

Reload Quiet X Feed in chrome://extensions and refresh X after updating. Open the toolbar popup and select **Filters**. Each rule matches all checked conditions (AND) or any checked condition (OR). Any matching rule hides the post. Missing information never satisfies a condition. Empty rules are ignored. Remove all rules and apply to show everything.

To hide blue checks you do not follow in every language, clear Chinese in the first rule, keep All selected and click Apply. Keep the separate Ad rule to hide ads independently. Changes apply across open X tabs, including replies. Reset defaults takes effect when you click Apply.

Run `node replies.browser.cjs` with playwright-core and its Chromium installed to load the unpacked extension against a simulated thread in an isolated browser.

Pin Quiet X Feed from Chrome's Extensions menu. Its badge shows how many currently loaded posts are hidden. Click the icon on X for a summary. A zero means no matches, … means waiting for posts, and a blank badge may mean you need to refresh X. Counts stay in Chrome.

The popup shows a snapshot of currently loaded posts. Expand the visible group to check individual decisions. Copy summary includes counts and reasons only. Select text manually to copy a preview. Previews are local and disappear when the popup closes. Reload the unpacked extension and refresh X after updating.
