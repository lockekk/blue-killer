# Debugging and releasing blue-killer

[Browser setup](#prepare-once) · [Live X checks](#live-x-checks) · [Chrome publishing](#chrome-web-store) · [Firefox release](#firefox-release-checklist) · [Review decisions](#review-decisions)

## Debug on real browsers

Run from the checkout root on macOS. Start with the browser where the problem appeared. For changes shared by browsers, check all three targets on the same revision. Use an existing signed-in X Home tab when authorized. Keep the user's profile, tabs, language, filters and history intact. Normal upgrades need no settings import.

| Target | Load | What to verify |
| --- | --- | --- |
| Chrome desktop 130+ | Checkout root | Developer Mode errors, service worker, popup and live sidebar |
| Firefox desktop 144+ | Generated Firefox ZIP | Toolbar popup, live sidebar, file picker and confirmations |
| Firefox for Android 144+ on Pixel | Same Firefox build through ADB | Mobile Live row, touch layout, current tab and import handoff |

Record the exact browser versions. Chrome 130 and 159 and Firefox 162 are useful regression targets. Firefox 144 is the declared minimum. Its earlier automation session timed out before startup, so verify it separately before claiming coverage.

## Prepare once

Check the checkout and build the Firefox package. Keep generated test profiles and tools outside the repository. Run any Python browser checks **before the final Chrome load**.

```sh
git status --short --branch
git rev-parse --short HEAD
python3 -B build_firefox.py
version=$(python3 -B -c 'import json; print(json.load(open("manifest.json"))["version"])')
firefox_zip="$PWD/dist/blue-killer-$version-firefox.zip"
unzip -tq "$firefox_zip"
shasum -a 256 "$firefox_zip"
find . -maxdepth 1 -name '_*' -print
```

Use Python 3.9 or later. For 0.2.4 the installable file is `dist/blue-killer-0.2.4-firefox.zip`. Keep the source ZIP for reproducible builds. The [builder](../build_firefox.py) converts Chrome’s service worker to Firefox background scripts and preserves Android support. Rebuild after edits even when the version stays the same.

Stage the generated extension in a fresh directory for either Firefox target. Run these commands in the same shell as the build.

```sh
stage=$(mktemp -d)
unzip -q "$firefox_zip" -d "$stage"
web-ext lint --source-dir "$stage" --warnings-as-errors
```

## Desktop Chrome

1. In `chrome://extensions`, enable Developer mode. For a first load, select **Load unpacked** and choose the checkout root. For an existing unpacked copy, click its reload button. Check the path if another copy is installed.
2. Refresh the X tab. Open the extension from the toolbar. Check **Errors** and inspect the service worker for new failures. Inspect the popup itself to check sizing. At default zoom on desktop, `[innerWidth, document.body.offsetWidth]` should be `[388, 356]`.
3. If Chrome rejects `__pycache__`, inspect the directory and move only the generated cache outside the checkout. Git ignore rules do not affect Chrome. Use `python3 -B` for Python helpers. If Chrome reports `background.scripts`, check that the root [manifest](../manifest.json) uses only `background.service_worker`.

## Desktop Firefox

1. For a disposable profile with `web-ext` installed, after staging, run `web-ext run --target firefox-desktop --source-dir "$stage"`. A fresh profile may lack the signed-in X feed.
2. For an existing signed-in window, open `about:debugging#/runtime/this-firefox`. Choose **Load Temporary Add-on** and select the generated Firefox ZIP. On macOS use **Shift–Command–G** and the absolute path printed by the builder. For a replaced ZIP, reload the temporary add-on and verify the new behavior. Firefox removes temporary installations on restart.
3. Refresh X. Use **Inspect** on the add-on for background errors. Open **Filters → Import settings** from the toolbar. A regular tab should show **Choose JSON file**. Open the picker and cancel. The tab must remain usable. Test replacing settings and clearing history only in a disposable profile with synthetic data. Verify both cancellation and approval.

## Pixel with Firefox for Android

Use the shared-device lock where required. Record the original debugging settings. Use an already paired device when available. Enable **Remote debugging via USB** in Firefox settings for the session. Use Android platform tools and Mozilla’s `web-ext` CLI.

Run `adb devices -l`. Set `device` to the connected Pixel identifier from the first column. Do not save the identifier in the repository.

```sh
web-ext run --target firefox-android --adb-device "$device" \
  --firefox-apk org.mozilla.firefox --source-dir "$stage"
```

Keep the runner active during testing. In Firefox, open X Home, then **Menu → Extensions → blue-killer**. Check that the popup fills the available width, the switch works, and **Import settings** opens the file-selection tab above the feed. Cancel the picker. Stop the runner, restore debugging settings, remove any test forwards you created and release the device lock.

## Live X checks

| Check | Expected result |
| --- | --- |
| Desktop Home with a live broadcast | The **Live on X** card disappears. Neighboring sidebar cards remain. Inspect the plain card under `[data-testid="sidebarColumn"]` with a heading and broadcast buttons. |
| Pixel Home with a live broadcast | The broadcast row below `TopNavBar` disappears. The feed starts directly below the toolbar with no empty strip. Timeline tabs still work. |
| Excluded pages | Visit `/i/history`, `/i/lists/`, a list detail page, and `/notifications` from Home. Filtering and new match recording pause by default. Return to Home without reloading and verify filtering resumes. One **Skip X History, Lists and Notifications** checkbox controls all three. |
| Popup and saved matches | Compare the current tab’s matched count with loaded posts. Saved matches count distinct URLs across tabs and may differ. Canceling a clear prompt must preserve them. |

Verify a Live card actually exists before calling the check passed. With permission, briefly switch **Hide on X** off and back on, restoring the original state. Alternatively, inspect the card’s computed height and its neighbors. A missing broadcast, a logged-out page, a fixture, or a resized mobile browser cannot establish a desktop live-page pass.

## Keep the handoff short

Use the focused checks in the [development guide](../README.en.md#development) for regressions. Report the revision, browser versions, live checks, simulated checks and gaps separately. If window access is blocked, finish independent checks first. Ask for one specific action only when necessary, such as loading the already-built ZIP. Keep personal screenshots, post text, account names, device IDs and exported settings out of reports. Debugging does not require publishing a build.

## Chrome Web Store

1. Open the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).
2. Select the existing **blue-killer** listing.
3. Choose **Package → Upload new package**.
4. Select `dist/blue-killer-0.2.4-chrome.zip` from the checkout. On this Mac, press **⌘⇧G** in the file picker, paste the following path, and press **Return**.

   ```text
   /Volumes/Ext/checkouts/blue-killer/dist/blue-killer-0.2.4-chrome.zip
   ```

5. Verify that the dashboard shows version **0.2.4**.
6. Click **Submit for review**, keep automatic publishing enabled, and confirm.

Check the dashboard for review status. With automatic publishing enabled, Google publishes the update after approval.

See [Google’s guide to updating a Chrome Web Store item](https://developer.chrome.com/docs/webstore/update).

## Firefox release checklist

Last updated 2027-01-02. Version 0.2.4 is tagged as `v0.2.4` on `main`. Submission to Mozilla still requires separate authorization.

1. **Wait for 0.2.3 approval.** The owner submitted the desktop version to Mozilla. Leave that submission and its platform settings alone. Check the existing listing in [Developer Hub](https://addons.mozilla.org/developers/) for approval or reviewer feedback before proceeding.
2. **Finish checking 0.2.4 locally.** The update includes the touch layout and Chinese default (`29c1350`), README screenshots (`ec77e33`), version bump (`deb5993`), and Firefox for Android 144+ declaration (`ef49144`). The UI was tested on a Pixel 9 with Firefox 162 and on desktop Chrome 159 and Firefox 162 before the version bump. The Firefox-specific 0.2.4 package passed local lint with zero warnings or errors. Follow [Prepare once](#prepare-once) on the release revision. Extract the source ZIP into a clean directory, run `python3 -B build_firefox.py` there and compare the rebuilt Firefox ZIP with the original. Smoke-test that exact build on Android and desktop.
3. **Submit only after approval and owner authorization.** Upload 0.2.4 as a new version of the same add-on (`blue-killer@lockekk`). Verify desktop and Android compatibility, attach the matching source archive, and confirm publication before updating both READMEs with installation links.

Preserve the pending submission’s archives. The 0.2.3 builder would omit the background script with the new manifest.

## Review decisions

For 0.2.4, Claude approved the changes through `d1bc191` with no blockers. The owner marked all findings **no fix** on 2027-01-02. These are closed decisions, including the coverage gaps.

| Finding | Decision |
| --- | --- |
| Returning from an excluded page without the Navigation API remains unverified on Firefox 144–146. Firefox 144 timed out during startup. | No fix |
| Grok and Premium text matching may affect ordinary text outside posts, including bios and direct messages. | No fix |
| Live hiding stays automatic. The Pixel broadcast row uses `role="tablist"`, so skipping every tablist would leave it visible. Mobile layout changes and Chinese Live headings remain coverage risks. | No fix |
| Chrome native file selection and the full desktop Firefox import and confirmation flow have limited manual coverage. | No fix |
| Concurrent writes can exceed the 8 MiB soft storage limit. | No fix |
| A closing curly quote in a keyword can affect translated reason labels. | No fix |
| Python bytecode prevention stays in place. No additional ignore rule for `__pycache__/` is planned. | No fix |
