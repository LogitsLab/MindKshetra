import { absoluteUrl } from "@/lib/site";
import { getAllSlokas } from "@/lib/slokas";

// Same footing as app/sitemap.ts: 701 entries from the content layer, whose
// DB fetches are no-store, so force-static keeps it a daily static file
// instead of a corpus load on every crawler hit.
export const dynamic = "force-static";
export const revalidate = 86400;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Image sitemap: each verse page with its share card. The cards are rendered
 * on request by /api/og/verse/[id], so no crawler finds them as <img> tags;
 * this is how image search learns they exist and which page they belong to.
 * Only <image:loc> is emitted — Google dropped caption, title and licence in
 * 2022. A separate file so app/sitemap.ts stays plain; robots.ts lists both.
 */
export async function GET() {
  const slokas = await getAllSlokas();
  const urls = slokas.map((s) => {
    const page = escapeXml(absoluteUrl(`/sloka/${s.id}`));
    const image = escapeXml(absoluteUrl(`/api/og/verse/${s.id}`));
    return `<url><loc>${page}</loc><image:image><image:loc>${image}</image:loc></image:image></url>`;
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
