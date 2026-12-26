function isIntentionalSyncBootstrap(src) {
  return /(?:^|\/)ux-preinit\.js(?:[?#].*)?$/i.test(src);
}

export function addDeferToClassicLocalScripts(html) {
  return html.replace(/<script\b([^>]*)><\/script>/gi, (match, attrs) => {
    const source = attrs.match(/(?:^|\s)src\s*=\s*(['"])([^'"]+)\1/i);
    if (!source) return match;
    const src = source[2];
    // Critical non-module scripts that export globals consumed by a subsequent
    // inline boot entrypoint must execute in parser order, not after parsing.
    // This escape hatch is explicit; all other classic local scripts stay deferred.
    if (/\bdata-geogeek-sync-dependency(?:\s|=|$)/i.test(attrs)) return match;
    if (/\bdata-idle-src\s*=/i.test(attrs)) return match;
    if (/\b(?:defer|async)\b/i.test(attrs) || /\btype\s*=\s*(['"])module\1/i.test(attrs)) return match;
    if (/^(?:https?:)?\/\//i.test(src)) return match;
    if (isIntentionalSyncBootstrap(src)) return match;
    return match.replace(/><\/script>$/i, ' defer></script>');
  });
}

function executableScripts(html) {
  return [...html.matchAll(/<script\b([^>]*)><\/script>/gi)].flatMap(match => {
    const attrs = match[1];
    const source = attrs.match(/(?:^|\s)src\s*=\s*(['"])([^'"]+)\1/i);
    return source ? [{ attrs, src: source[2] }] : [];
  });
}

export function isDeclaredWaterV102SyncDependency(attrs, src) {
  const declared=attrs.match(/\bdata-geogeek-sync-dependency\s*=\s*(['"])water-v102-(physics|atm-sensor|analysis|uncertainty)\1/i);
  return Boolean(declared && new RegExp('(?:^|/)v102-'+declared[2]+'-views\\.js(?:[?#].*)?$','i').test(src));
}

export function accidentalBlockingLocalScripts(html) {
  return executableScripts(html).filter(({ attrs, src }) =>
    !/^(?:https?:)?\/\//i.test(src) &&
    !isIntentionalSyncBootstrap(src) &&
    !isDeclaredWaterV102SyncDependency(attrs, src) &&
    !/\b(?:defer|async)\b/i.test(attrs) &&
    !/\btype\s*=\s*(['"])module\1/i.test(attrs)
  );
}
