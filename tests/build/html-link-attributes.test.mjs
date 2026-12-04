import test from 'node:test';
import assert from 'node:assert/strict';
import { htmlLinkAttributes } from '../../scripts/html-link-attributes.mjs';
test("checks actual attributes including script sources", () => { assert.deepEqual([...htmlLinkAttributes("<a href=\"/missing.html\">x</a><img src=missing.png><script src=\"/app.js\"></script><link href=\"/style.css\"><a data-href=\"/not-a-link\" title=\"href=ignored\">x</a>")], ["/missing.html","missing.png","/app.js","/style.css"]); });
test("ignores raw-text templates and comments", () => { assert.deepEqual([...htmlLinkAttributes("<script>const x = `<a href=\"${isTox ? '#risk-main' : '#tox-summary'}\">x</a><span data-href=\"${href}\"></span>`;</script><style>a:after{content:\"<a href='fake'>\"}</style><!-- <img src=\"not-real.png\"> --><a href=\"/real\">x</a>")], ["/real"]); });
test("retains SVG, template and quoted angle bracket links", () => { assert.deepEqual([...htmlLinkAttributes("<template><img src=\"real.png\"></template><svg><use href=\"/icons.svg#x\"/></svg><a title=\"a > b\" href=\"/still-real\">x</a>")], ["real.png","/icons.svg#x","/still-real"]); });
