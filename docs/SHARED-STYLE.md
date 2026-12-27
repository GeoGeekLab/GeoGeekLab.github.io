# GeoGeek shared visual system

Use the variables in [design-tokens.css](../site/design-tokens.css) for public navigation and document components. The final build embeds these definitions into the desktop home and logo documents. Archive pages load the same sheet directly. The mark lives in [assets/brand](../site/assets/brand).

## Type and surfaces

| Role | Treatment |
| --- | --- |
| Wordmark, navigation, headings, interface | Instrument Sans via `--font-sans`. Desktop brand 20 px / 700, navigation 18 px / 650. |
| Editorial introductions | Newsreader italic via `--font-serif`. Use upright text for long passages. |
| Record identifiers, dates, filters, instrument actions | IBM Plex Mono via `--font-mono`. Keep Chinese fallbacks and existing scientific notation. |
| Navigation and footer | Ink `#07110e`, ivory `#f2eee5`, secondary labels `#c5d0c9`. The homepage keeps its transparent header over the Earth image. |
| Reading surfaces | Paper `#f6f4ee` with ink headings, muted copy `#53645c` and oxide links `#934522`. |
| Accent | Copper `#c87b56` for indicators on ink. Use `--gg-focus-dark` on dark surfaces and `--gg-focus-light` on paper. |

## Component states

- Keep each page's existing navigation destinations, document order and current-page semantics. Show a single copper rule under the current destination. Preserve keyboard focus and reduced-motion behavior.
- The archive header keeps its 72 px desktop and 64 px phone heights. Shorten spacing below 360 px. Keep the existing mobile dock and its shape cues.
- Use filled ink for the primary instrument action, quieter text for record links and a filled state for the selected filter. Use a 3 px control radius for document controls. The Atlas segmented control retains its dividers.
- Use the same mark for the archive, handoff, Origin and stories. Keep Origin's language controls and the homepage's desktop gate.
- Scope these styles to the document surface. Workbench plots, status semantics and data scales stay under their existing owners.

## Checks

Run the shared navigation and visual tests before the homepage overlay. Verify the compiled homepage, logo and legacy links after the overlay. Review changes at 320, 390, 768 and 1440 px.
