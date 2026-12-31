# Quiet X Feed

In Chrome, open `chrome://extensions`, enable Developer mode, choose Load unpacked and select this directory. Reload X. Disable the extension and reload to restore the feed.

Hides posts labeled as ads independently of the author. Also hides posts when X reports Chinese (zh or zh-*), a blue check and an explicit false follow status. Missing follow information leaves ordinary posts visible. The rule applies across X, including replies and profiles.

The extension reads X timeline responses in the tab. It sends no requests and saves nothing to disk. X can change its markup or omit fields, so some posts may remain visible. Follow changes may require a refresh.

Run `node --test filter.test.cjs` for simulated timeline checks.

## Checking an opened thread

Reload Quiet X Feed in chrome://extensions and refresh the X tab. In DevTools Console enable Info and filter for `[Quiet X]`. Look for `active 0.2.1` on refresh. Open a post and expand replies. Each new or changed decision shows a reason and source. `page` means in-memory tweet data was available, `network` means a matching response was found, and `markup` means neither matched. Inspect any article's `data-quiet-x-reason` in Elements for its current decision. Logs contain no handles, IDs or post text.

Run `node replies.browser.cjs` with playwright-core and its Chromium installed to load the unpacked extension against a simulated thread in an isolated browser.

Pin Quiet X Feed from Chrome's Extensions menu. Its badge shows how many currently loaded posts are hidden. Click the icon on X for a summary. A zero means no matches, … means waiting for posts, and ? means open X and refresh the tab. Counts stay in Chrome.

The popup shows a snapshot of currently loaded posts. Expand the visible group to check individual decisions. Copy summary includes counts and reasons only. Select text manually to copy a preview. Previews are local and disappear when the popup closes. Reload the unpacked extension and refresh X after updating.
