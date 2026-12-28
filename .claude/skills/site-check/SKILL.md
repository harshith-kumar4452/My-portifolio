---
name: site-check
description: Check public website pages against 20 layout, navigation, content and usability points in Chrome at seven widths. Use for a site QA report or /site-check URL.
---

From a directory containing Playwright and with Chrome installed, run `node <skill-folder>/check.cjs URL report-directory`. Run `node <skill-folder>/fixture.cjs` to verify the checks. Use a fresh output directory. Add extra starting paths after the directory for unlinked pages.

Open index.html for the summary and expandable screenshot evidence. Review report.json for the raw results. The four outcomes are pass, fail, manual and N/A. Report the failing addresses and widths. Review manual entries with the keyboard and screenshots, including overlaps, link destinations, the menu and the custom 404. Check form behavior only on a local disposable copy. Never submit forms or send messages on a live site. Do not use authenticated sessions or follow action links. The crawler reads public same-origin links, with a 100-page guard by default (set PAGE_LIMIT as needed). Disclose skipped URLs, external links, and routes outside discovery. Image budget is 500 KiB each by default. Use IMAGE_KB to override.
