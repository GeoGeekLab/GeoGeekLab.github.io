# GeoGeek desktop edition

The Pages workflow runs the shared build and quality checks before
`scripts/overlay-next-home.mjs` assembles the desktop edition and the legacy
homepage. Use the repository root for all commands. Run `npm ci` before building.
Standalone copies of this directory lack the generated font and geodesic assets.

## Loading behavior

- The build embeds the homepage styles and desktop font definitions in the
  HTML. Font files remain separate and share URLs with the rest of the site.

- Below 768 CSS pixels the two entry documents offer the legacy edition.
  The home gate uses system fonts. Desktop-only images and interactions stay idle.
- The desktop homepage paints the static hero first. The Commons module, map
  and geodesic library load near the viewport or on direct navigation.
- Both #now and #commons target the current desktop sections. Existing frame
  fragments remain valid. The legacy homepage stays at /legacy/.
- The SVG stores one land geometry for fill and boundary rendering. The
  independent 177-region hit layer is deliberately preserved.
- The map has a retry control. Geolocation still requires a secure origin and
  a user gesture. If GeographicLib is unavailable, distance uses the existing
  spherical fallback.
- Source-only artwork stays in originals/. Published files are under assets/.
  See THIRD-PARTY-NOTICES.md for attribution.

## Verification

After the pre-overlay build, run `npm run qa`. Then run
`node scripts/overlay-next-home.mjs`, `node scripts/check-links.mjs` and
`node scripts/verify-next-home.mjs` in order. The browser checks require
Playwright Chromium. Rebuild before applying another overlay.
