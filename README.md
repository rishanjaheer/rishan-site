# rishan-site

Rishan Jaheer's personal site. A few quiet pages of text whose colour follows the time of day in Atlanta.

- Plain HTML, CSS and a little JavaScript. No build step.
- Open `index.html` in a browser, or serve the folder with any static server.
- Preview any time of day with `?t=HH:MM`, for example `index.html?t=19:30`.
- `npm run contrast` checks text contrast for every minute of the day.
- `npm run check` drives the site in Playwright (clock, splash, navigation, reduced motion, no-JS, layout at three widths) and saves screenshots to `.taste-skill/shots/`. Run `npm install && npx playwright install chromium` first.
- Before pushing, run `python3 scripts/stamp.py` so browsers fetch the new files instead of cached ones.
- Preview the splash with `?splash=1`, or skip it with `?splash=0`.

See `PRD.md` for the plan.
