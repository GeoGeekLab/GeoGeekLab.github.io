// Extract actual HTML href/src attributes, not JavaScript strings or data-href.
export function* htmlLinkAttributes(html) {
  const tokens = /<!--[\s\S]*?-->|<(script|style|textarea|title)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|<[a-z][\w:-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
  for (const token of html.matchAll(tokens)) {
    if (token[0].startsWith('<!--')) continue;
    const start = token[0].match(/^<[a-z][\w:-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>/i)?.[0];
    if (!start) continue;
    const attrs = start.replace(/^<[a-z][\w:-]*/i, '').replace(/\/?>$/, '');
    const pattern = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+)))?/g;
    for (const match of attrs.matchAll(pattern)) {
      if (!/^(?:href|src)$/i.test(match[1])) continue;
      const value = match[2] ?? match[3] ?? match[4];
      if (value !== undefined) yield value;
    }
  }
}
