// Publish the same type families on all routes, with no CDN dependency.
// Keep Fontsource's unicode-range rules so each page fetches only the subsets it uses.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const packages = [
  ['@fontsource-variable/instrument-sans', ['wght']],
  ['@fontsource/newsreader', ['400', '400-italic', '500', '500-italic']],
  ['@fontsource/ibm-plex-mono', ['400', '500', '600', '700', '400-italic']],
];

export async function publishFonts(dist) {
  const target = path.join(dist, 'assets/fonts');
  await fs.mkdir(target, {recursive: true});
  const sheets = [];
  for (const [pkg, variants] of packages) {
    const source = fileURLToPath(new URL('../node_modules/' + pkg + '/', import.meta.url));
    await fs.copyFile(path.join(source, 'LICENSE'), path.join(target, path.basename(pkg) + '-LICENSE.txt'));
    for (const variant of variants) {
      const css = await fs.readFile(path.join(source, variant + '.css'), 'utf8');
      const files = [...css.matchAll(/url\(\.\/files\/([\w.-]+\.woff2)\)/g)];
      if (!files.length) throw new Error('Missing WOFF2 files for ' + pkg + '/' + variant);
      for (const [,name] of files) {
        await fs.copyFile(path.join(source, 'files', name), path.join(target, name));
      }
      const local = css.replaceAll('./files/', '').replaceAll(" Variable'", "'");
      // Preserve the original weight stops. An intermediate request such as 650
      // should still match 700. All four faces share one file per subset.
      if (variant === 'wght') {
        if (!local.includes('font-weight: 400 700;')) throw new Error('Unexpected Instrument Sans range');
        for (const weight of [400, 500, 600, 700]) {
          sheets.push(local.replaceAll('font-weight: 400 700;', 'font-weight: ' + weight + ';'));
        }
      } else {
        sheets.push(local);
      }
    }
  }
  const css = sheets.join('\n').replace(/\s+/g, ' ').replace(/ *([{}:;,]) */g, '$1');
  await fs.writeFile(path.join(target, 'site.css'), css);
  await fs.writeFile(path.join(target, 'workbench.css'), css.replaceAll('font-display:swap', 'font-display:optional'));
}
