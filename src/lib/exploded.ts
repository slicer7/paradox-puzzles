/**
 * Exploded-view renders that ship with the site (public/videos), made from the CAD files.
 *
 * These are only a stand-in: once a video is uploaded to the product in Shopify (the
 * admin's "Add video", or Shopify's own product page), that real video is used instead —
 * it then appears in the Shopify admin and can be reordered like any photo.
 */
export const BUNDLED_EXPLODED: Record<string, { url: string; poster: string }> = {
  "the-pillar": { url: "/videos/the-pillar-exploded.mp4", poster: "/videos/the-pillar-exploded-poster.webp" },
  "the-monolith": { url: "/videos/the-monolith-exploded.mp4", poster: "/videos/the-monolith-exploded-poster.webp" },
};

/** Where the stand-in sits in the gallery until a real video is uploaded (0 = first). */
export const BUNDLED_EXPLODED_POSITION = 1;
