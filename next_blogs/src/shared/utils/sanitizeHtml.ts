/**
 * Sanitize untrusted/CMS HTML in the browser using native DOMParser before rendering.
 * Strips script/embed tags, inline event handlers, and javascript:/data: URLs.
 */
export function sanitizeHtml(dirtyHtml: string): string {
  if (!dirtyHtml) return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return dirtyHtml;
  }

  const doc = new DOMParser().parseFromString(dirtyHtml, "text/html");
  const blockedTags = ["script", "iframe", "object", "embed", "form", "meta", "link"];

  blockedTags.forEach((tag) => {
    doc.querySelectorAll(tag).forEach((el) => el.remove());
  });

  doc.querySelectorAll("*").forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();

      if (name.startsWith("on")) {
        el.removeAttribute(attr.name);
        return;
      }

      if (
        (name === "href" || name === "src" || name === "xlink:href") &&
        (val.startsWith("javascript:") || val.startsWith("vbscript:") || val.startsWith("data:text/html"))
      ) {
        el.removeAttribute(attr.name);
      }
    });
  });

  return doc.body.innerHTML;
}
