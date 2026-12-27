# GeoGeek shared visual system

Use the variables in [design-tokens.css](../site/design-tokens.css) for public navigation and document components. The final build embeds these definitions into the desktop home and logo documents. Archive pages load the same sheet directly. The mark lives in [assets/brand](../site/assets/brand).

## Type and surfaces

| Role | Treatment |
| --- | --- |
| Wordmark, navigation, headings, interface | Instrument Sans via `--font-sans`. Desktop brand 20 px / 700, navigation 18 px / 650. |
| Editorial introductions | Newsreader italic via `--font-serif`. Use upright text for long passages. |
| Record identifiers, dates, filters, instrument actions | IBM Plex Mono via `--font-mono`. Keep Chinese fallbacks and existing scientific notation. |
| Reading surface and header | White `#ffffff` throughout, including initial load and browser theme colour. Use the black version of the mark on white. |
| Text | Graphite `#161616` headings, `#262626` body, `#464646` supporting copy and `#626262` metadata. |
| Dividers | Solid `#dedede` for section rules and `#ebebeb` for quiet separators. |
| Interaction | Blue 60 `#0f62fe` for the current rule and keyboard focus, Blue 70 `#0043ce` for links, Blue 10 `#edf5ff` for light feedback. |
| Inverse controls | Graphite footer and phone dock with white text. Use Blue 40 `#78a9ff` for focus on graphite. |
| Photographic scenes | The landing and logo pages keep their dark imagery, transparent header, ivory and copper. |

The reading theme follows [Geist's use of neutral surfaces and solid separators](https://vercel.com/geist/colors) and the [IBM blue scale](https://www.ibm.com/design/language/color/). Limit blue to interactions so instrument imagery carries the colour of the collection.

## Component states

- The shared brand and mobile Home links go directly to `/`. Only explicit archive links go to `/legacy/`. Preserve document order and current-page semantics. Show a single blue rule under the current destination. Preserve keyboard focus and reduced-motion behavior.
- The archive header keeps its 72 px desktop and 64 px phone heights. Shorten spacing below 360 px. Keep the existing mobile dock and its shape cues.
- Use filled graphite for the primary instrument action, quieter text for record links and a filled state for the selected filter. Use a 3 px control radius for document controls. The Atlas segmented control retains its dividers.
- Use the same mark for the archive, Origin and stories. Keep Origin's language controls and the homepage's desktop gate.
- Scope these styles to the document surface. Workbench plots, status semantics and data scales stay under their existing owners.

## Checks

Render document navigation and layout in the HTML response. Readiness markers must never hide content, intercept links or paint a second header. Keep the Atlas fallback available if scripting fails.

Run the shared navigation and visual tests before the homepage overlay. Verify the compiled homepage, logo and legacy links after the overlay. Review changes at 320, 390, 768 and 1440 px.
