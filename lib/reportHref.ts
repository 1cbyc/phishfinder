/** Opens a pre-filled email, which is how reports are taken today. */
export function reportHref(url = "") {
  const subject = url ? `Phish report: ${url}` : "Phish report";
  const body = [`URL: ${url}`, "Why it looks suspicious: ", "Where you got it: "].join("\n");
  return `mailto:hello@nsisonglabs.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
