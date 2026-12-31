# Quiet X Feed

In Chrome, open `chrome://extensions`, enable Developer mode, choose Load unpacked and select this directory. Reload X. Disable the extension and reload to restore the feed.

Hides posts labeled as ads independently of the author. Also hides posts when X reports Chinese (zh or zh-*), a blue check and an explicit false follow status. Missing follow information leaves ordinary posts visible. The rule applies across X, including replies and profiles.

The extension reads X timeline responses in the tab. It sends no requests and saves nothing to disk. X can change its markup or omit fields, so some posts may remain visible. Follow changes may require a refresh.

Run `node --test filter.test.cjs` for simulated timeline checks.
