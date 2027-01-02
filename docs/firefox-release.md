# Firefox release handoff for 0.2.4

Last updated 2027-01-02. The owner requested local preparation only. Nothing in this handoff authorizes a submission, push, or merge.

1. **Wait for 0.2.3 approval.** The owner submitted the desktop version to Mozilla. Leave that submission and its platform settings alone. Check the existing listing in [Developer Hub](https://addons.mozilla.org/developers/) for approval or reviewer feedback before proceeding.
2. **Finish checking 0.2.4 locally.** Branch `bugfix/0102-mobile-popup` includes the touch layout and Chinese default (`29c1350`), README screenshots (`ec77e33`), version bump (`deb5993`), and Firefox for Android 144+ declaration (`ef49144`). The UI was tested on a Pixel 9 with Firefox 162 and on desktop Chrome 159 and Firefox 162 before the version bump. The Firefox-specific 0.2.4 package passed local lint with zero warnings or errors. Rebuild the final extension and matching source ZIPs from the release revision, compare their contents, and smoke-test that exact build on Android and desktop. Firefox 144 remains untested.
3. **Submit only after approval and owner authorization.** Upload 0.2.4 as a new version of the same add-on (`blue-killer@lockekk`). Verify desktop and Android compatibility, attach the matching source archive, and confirm publication before updating both READMEs with installation links.

For packaging, reuse the previous source archive’s `build.py` with current sources. It removes `minimum_chrome_version` and `background.service_worker` from the Firefox copy while retaining `background.scripts`. Keep `browser_specific_settings.gecko_android` in that copy. The 0.2.3 archives belong to the pending submission.
