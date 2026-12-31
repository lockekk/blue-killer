# blue-killer

Open chrome://extensions, enable Developer mode and load this directory unpacked. After updating, reload the extension and refresh X tabs. Pin the extension for quick access.

## Reviewing matches

A matching quoted post hides the entire enclosing post or reply. Direct matches stay visible for review. Each post is evaluated separately. The badge counts unique saved post URLs across tabs and refreshes. Clearing saved matches resets the total. The popup also shows matches currently loaded. Click the icon to review the reasons. A placement marker is only a possible ad. Copy summary omits URLs, post text and keyword values.

Open **Filters**. Each rule requires every checked condition. Any rule can match independently. Empty rules and unknown conditions never trigger a match on their own. Previous rules set to Any become separate rules. Keywords are independent, case-insensitive substrings of the loaded post text. Enter words or phrases separated by commas or newlines. Click Save to update open tabs. Reset defaults also clears keywords once saved.

## Saved matches

Outside incognito, matches with a post ID are saved in Chrome local storage with the URL, time and reasons, including matched keywords. Repeated matches update the entry for that post. Open Saved matches to view, copy or clear the history. Clearing leaves preferences intact. Revisiting a post can log it again. History stays on this device until cleared or uninstalled, subject to Chrome storage limits. Copies include potentially sensitive URLs and terms.

Detection uses the page and responses X already loaded. No extra network requests are made by the filter. X can omit data or change its markup.

Run `node --test filter.test.cjs` for simulated inputs. With playwright-core and its Chromium installed, run `node replies.browser.cjs` for a simulated thread and popup.

## Hide on X

Filters includes two independent options, enabled by default for new and existing users. The Grok option hides posts, replies and quotes mentioning Grok or calling @grok, plus Grok navigation and tools. The Premium option hides subscription prompts and posts containing “Subscribe to Premium”. Both take effect immediately on Save. A tool button alone does not hide the post. Page controls do not count toward saved matches.

Choose English (default) or 简体中文 in the popup header. The language is saved on this device independently of filter edits.
