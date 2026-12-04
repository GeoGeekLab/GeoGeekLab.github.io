# GeoGeek v1.0.0 · Layout refinement

Source baseline: user-approved GeoGeek V19 / v1.0.0, plus the preceding Logo-page revision.

## Deploy

Upload `index.html`, `about-logo.html` and the complete `assets/` folder into the site root.
The two pages use relative asset paths. Do not upload only the HTML files.

## Changes

1. Homepage Profile: reduced desktop body typography from the previous 20–24px role to 19–21.5px, limited the reading measure to 62 characters / 900px, increased paragraph spacing and leading. The text, background, map and behavior remain unchanged.
2. Both pages: desktop navigation uses Instrument Sans 18px / 650 and the same four external destinations: Lab, Field Notes, Atlas, Elsewhere.
3. About page: removed `Back to Observatory`, replaced it with the shared navigation. Preserved the native GeoGeek home link and its hover feedback. Added an accessible mobile navigation toggle.
4. About hero: shifted the two original logo illustrations 34px to the left on wider desktops (18px at narrower desktops); mobile keeps them centered.
5. About story: reduced body text to 19–22px / 1.60 leading. Merged the former third-screen coda into the second editorial reading section, retaining all text.
6. About instruments: SITE, POSITION and COLLECTION still activate across the hero, reading and conclusion; the right-hand draggable FIELD slider and bottom X/Y/DEPTH remain operative.

## Files

- `index.html` — Observatory, Profile, Commons
- `about-logo.html` — About the Logo, now two editorial sections
- `assets/site.css`, `assets/site.js`, `assets/commons.js` — Observatory styles and scripts
- `assets/about-logo.css`, `assets/about-chrome.js` — About styles, chrome and mobile navigation
- `assets/` images — logo, the Wei Ji original, favicon, hero imagery

## Notes

The Observatory remains desktop-first on screens up to 767px. The About page remains mobile-readable. Google Fonts loads when the browser has network access; the browser has fallbacks. Browser geolocation still requires HTTPS and explicit user permission.

Not deployed to GitHub Pages.

## Typography refinement — 2026-11-17

- About page manifesto is now one unbroken line on desktop and small screens: “Geo to see. Geek to build.” The italic emphasis remains.
- Homepage Profile line measure is increased from 62ch (about 666px on the 1830px test viewport) to 84ch (about 903px), with a 1080px content ceiling. Font sizes, original copy, and inter-paragraph spacing are unchanged.
- All other site features, assets, and map logic are unchanged.
- Verified layout at desktop widths 1830, 1440, 1024 and About widths 1830, 1440, 1024, 390, 320. Actual downloadable page uses web fonts when available; screenshots in the local test environment render fallback fonts.

## Country names (post-release UI refinement)

The label below the country selector now shows only the country's name. Countries with a distinct local-language name use `English, native` (for example, `China, 中国`), while `Zambia` stays `Zambia`. There are 177 map countries/regions in this dataset. The 30-city map and its filters are unchanged. The names are bundled locally from CountryInfo (MIT). See `THIRD-PARTY-NOTICES.md`.
