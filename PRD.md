# PRD: rishan-site (v1.0)

## 1. Purpose

A small personal site to send people to when it's needed (recruiters, applications, collaborators).
In five seconds a visitor should know **who Rishan is, what they have built, and how to reach them**.
It is not a full website. It's a few quiet pages of text.

## 2. Principles

- **Text only.** No pictures, cards, icon grids or résumé dumps. Type, space and colour carry everything.
- **Soft on the eyes.** No pure white or black. Low-glare grounds, tinted inks, generous leading.
- **Glide.** Inertial smooth scrolling, staggered entrances and page-to-page transitions where the name and nav stay put. Nothing blocks reading.
- **One idea, done well:** the colour follows the time in Atlanta. Everything else stays quiet.
- **The résumé informs the content but isn't reproduced.** Write in plain human sentences: no bullet metrics, GPA, phone number or résumé PDF.

## 3. The idea

> On this site, **the hour it is in Atlanta right now** becomes **the page's whole colour field**.

- Keyframe colours through the day (America/New_York): night, blue hour, first light, sunrise, morning, midday, afternoon, golden hour, sunset, dusk.
- The ground is interpolated in **OKLCH** minute by minute. At any instant the page is one flat colour, so the gradient runs through time, not space.
- Ink and muted colours are **derived** from the ground and pushed until contrast is ≥ 4.5:1. The ground skips the narrow mid-lightness band where no ink can reach 4.5:1.
- The colour updates live with a slow cross-fade. If you leave the tab open at sunset, you watch it change.
- A quiet live line on the home page: "It's 7:42 pm in Atlanta." It explains the colour without a word of explanation.
- `?t=HH:MM` previews any moment (for testing, and later perhaps a scrub control).
- No-JS fallback: a static midday palette.
- `scripts/check-contrast.mjs` samples all 1,440 minutes and fails if any text pair drops below 4.5:1.

## 4. Pages

| Page | Contents |
| --- | --- |
| **Home** `/` | Name (h1), one line: "CS at Georgia Tech.", a short intro, the live time line, and two short lists: Projects (3–4) and Experience (4), one line each. The links are email, GitHub, LinkedIn, X and Instagram. |
| **Projects** `/projects/` | Each project as a short paragraph: what it is, why, what it's made with, year and link. |
| **About** `/about/` | A short first-person letter: studies, what draws them, past work in prose, and how to reach them. |

Nav: the name at left, then Projects, About. Writing is dropped because there are no posts planned.

## 5. Content (from the résumé, rewritten)

Projects: DriveQwest (teen driving safety app, 2024–), SchemaPilot (local text-to-SQL, 2026), Cascade (LLM error-detection probe, 2026), GT RMP (Rate My Professors on OSCAR, browser extension).
Experience: Nomi with Big Data Big Impact (2026–), Space-comms research with UIUC (2025), Bazar (2025), Frostbyte rover with GT STEP (2025).

## 6. Visual system

- **Direction:** "The quiet instrument" (taste-skill, seed 267288632). A single column, its left edge at about 22% of the viewport, placed left of centre. Precision over decoration. Sections are separated only by space.
- **Type:** Newsreader (display serif, the name and page titles only) + Clash Grotesk (everything else). Four size steps: display, heading, body 17–19px, small 14px.
- **Lists:** "quiet ledger" rows: name in ink at left, kind of work in muted at 55%, year right-aligned with tabular figures. Nothing is drawn between rows. Hovering one row dims the others to muted.
- **Links:** ink text with an accent underline that thickens on hover.
- **House rules:** no eyebrows, monospace, 01/02 numbering, hairlines, shadows, glass, emoji or styled accent words, and at most two typefaces.

## 7. Accessibility

Body ≥ 17px and contrast ≥ 4.5:1 at every minute. Visible focus, a skip link, semantic headings, `prefers-reduced-motion` (no smooth scroll, no travel) and keyboard-only navigation.

## 8. Tech

Static HTML/CSS/JS, no build. Fonts from Google Fonts + Fontshare. Smooth scroll via Lenis (CDN, pinned), skipped under reduced motion. Cross-document View Transitions. Hosting: GitHub Pages from `main`.

## 9. Out of scope

Writing/blog, photos, contact form, analytics, theme toggle (time handles it).

## 10. Later

Signature extras: scrub-through-the-day control, expanding project rows, custom domain.
