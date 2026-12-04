// Conservative change routing: unknown or shared paths require the full suite.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const groups = [
  ['home', /^next\//, 'home-coordinates-ai-age|quality[.]spec|repair[.]spec'],
  ['water', /^site\/water\/workbench-v10-2\//, 'water-|lab-award|lab-entry|quality[.]spec|repair[.]spec'],
  ['orbit', /^site\/orbital\//, 'orbit-|data-supply|lab-|quality[.]spec|repair[.]spec'],
  ['flow', /^site\/flow\//, 'flow-|lab-|quality[.]spec|repair[.]spec'],
  ['pulse', /^site\/pulse\//, 'pulse-|lab-|quality[.]spec|repair[.]spec'],
  ['play', /^site\/play\/(?:bound|connect|light|orient|project|swath)\//, 'play-|bound-|connect-|light-|orient-|project-|swath-|quality[.]spec|repair[.]spec']
];
export function classify(paths, forceFull = false) {
  if (forceFull || paths.length === 0) return { scope: 'full', pattern: '' };
  const matches = paths.map(path => groups.find(([, matcher]) => matcher.test(path)));
  if (matches.some(match => !match) || new Set(matches.map(match => match[0])).size !== 1)
    return { scope: 'full', pattern: '' };
  return { scope: matches[0][0], pattern: matches[0][2] };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let result = classify([], true);
  const { CI_BASE, CI_HEAD, CI_FORCE_FULL, GITHUB_OUTPUT } = process.env;
  if (CI_FORCE_FULL !== 'true' && CI_BASE && CI_HEAD && /^[a-f0-9]{40}$/.test(CI_BASE) && /^[a-f0-9]{40}$/.test(CI_HEAD)) {
    try {
      const paths = execFileSync('git', ['diff','--name-only','--no-renames','-z',CI_BASE+'...'+CI_HEAD], { encoding: 'utf8' }).split('\0').filter(Boolean);
      result = classify(paths);
    } catch (error) { console.warn('Change detection unavailable; use full QA:', error.message); }
  }
  appendFileSync(GITHUB_OUTPUT, 'scope='+result.scope+'\npattern='+result.pattern+'\n');
  console.log('CI scope:', result.scope);
}
