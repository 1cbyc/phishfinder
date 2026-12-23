import assert from "node:assert/strict";
import { test } from "node:test";
import { blockableDomains, blocklistEntries, isPageOnSharedHost, isSharedHost, linkKey, parseHostsFile, parseLink } from "../lib/links.ts";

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

test("blockableDomains always ends, whatever the host looks like", () => {
  for (const host of ["", ".", "com", "www.com", "a..com", ".evil.com", "evil.com/path", "evil.com:80", "x@evil.com", "[::1]", "-", "a_b.evil.com"]) {
    assert.ok(blockableDomains(host).length <= 4, host);
  }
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

test("blocklistEntries matches single pages but not a shared home page", () => {
  assert.deepEqual(blocklistEntries(parseLink("https://sites.google.com/view/Fake/home/")!), ["google.com", "sites.google.com/view/fake/home"]);
  assert.deepEqual(blocklistEntries(parseLink("https://bit.ly")!), []);
  assert.deepEqual(blocklistEntries(parseLink("https://a.evil.com/")!), ["a.evil.com", "evil.com"]);
  assert.equal(isPageOnSharedHost(parseLink("https://bit.ly/")!), false);
  assert.equal(isPageOnSharedHost(parseLink("https://bit.ly/abc")!), true);
});

test("parseHostsFile keeps only real domains", () => {
  const list = "# Title: list\n127.0.0.1\tlocalhost\n0.0.0.0 www.Evil.com\n0.0.0.0 a.evil.co.uk # note\r\n0.0.0.0 evil.com\n0.0.0.0 github.com";
  assert.deepEqual(parseHostsFile(list), ["evil.com", "a.evil.co.uk"]);
  const errorPage = "<html>\n<title>410 Gone</title>\nHTTP 410 gone: see https://contact.abuse.ch/\nretired on 21 October\nserver requested remove";
  assert.deepEqual(parseHostsFile(errorPage), []);
  assert.deepEqual(parseHostsFile({}), []);
});
