import assert from "node:assert/strict";
import { test } from "node:test";
import { blockableDomains, isSharedHost, linkKey, parseLink } from "../lib/links.ts";

const key = (link: string) => linkKey(parseLink(link)!);

test("parseLink reads web addresses and rejects everything else", () => {
  assert.equal(parseLink("evil.com")?.href, "http://evil.com/");
  assert.equal(parseLink(" HTTPS://Evil.com/Login?id=1#top ")?.href, "https://evil.com/Login?id=1");
  assert.equal(parseLink("http://192.168.0.1/x")?.hostname, "192.168.0.1");
  assert.equal(parseLink("http://google.com@evil.com/")?.hostname, "evil.com");
  for (const text of ["", "not a url at all", "localhost", "javascript:alert(1)", "ftp://evil.com"]) {
    assert.equal(parseLink(text), null, text);
  }
});

test("blockableDomains includes parents down to the registered domain", () => {
  assert.deepEqual(blockableDomains("www.evil.com"), ["evil.com"]);
  assert.deepEqual(blockableDomains("a.login.evil.co.uk"), ["a.login.evil.co.uk", "login.evil.co.uk", "evil.co.uk"]);
  assert.deepEqual(blockableDomains("someone.github.io"), ["someone.github.io"]);
  assert.deepEqual(blockableDomains("192.168.0.1"), ["192.168.0.1"]);
});

test("shared services are never blocked as a whole", () => {
  assert.deepEqual(blockableDomains("bit.ly"), []);
  assert.deepEqual(blockableDomains("www.linktr.ee"), []);
  assert.deepEqual(blockableDomains("evil.jotform.com"), ["evil.jotform.com"]);
  assert.equal(isSharedHost("evil.com"), false);
});

test("linkKey ignores differences that lead to the same page", () => {
  assert.equal(key("http://bit.ly/abc/"), key("https://www.bit.ly/abc"));
  assert.notEqual(key("https://bit.ly/abc"), key("https://bit.ly/ABC"));
  assert.notEqual(key("https://bit.ly/a?x=1"), key("https://bit.ly/a?x=2"));
});
