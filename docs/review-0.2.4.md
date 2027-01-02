# 0.2.4 review decisions

Claude approved the changes through `d1bc191` with no blockers. The owner marked all findings **no fix** on 2027-01-02. These are closed decisions, including the coverage gaps.

| Finding | Decision |
| --- | --- |
| Returning from an excluded page without the Navigation API remains unverified on Firefox 144–146. Firefox 144 timed out during startup. | No fix |
| Grok and Premium text matching may affect ordinary text outside posts, including bios and direct messages. | No fix |
| Live hiding stays automatic. The Pixel broadcast row uses `role="tablist"`, so skipping every tablist would leave it visible. Mobile layout changes and Chinese Live headings remain coverage risks. | No fix |
| Chrome native file selection and the full desktop Firefox import and confirmation flow have limited manual coverage. | No fix |
| Concurrent writes can exceed the 8 MiB soft storage limit. | No fix |
| A closing curly quote in a keyword can affect translated reason labels. | No fix |
| Python bytecode prevention stays in place. No additional ignore rule for `__pycache__/` is planned. | No fix |

## Publish 0.2.4 to the Chrome Web Store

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
