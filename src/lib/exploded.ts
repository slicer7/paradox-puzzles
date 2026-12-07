/**
 * Exploded-view renders that ship with the site (public/videos), made from the CAD files.
 * Where each one sits in a product's gallery is stored as Shopify tags so it can be moved
 * in the admin like any other photo:
 *   exploded-pos-N   → shown at position N (0 = main/first). Default: 1 (second).
 *   exploded-hidden  → not shown at all.
 */
export const BUNDLED_EXPLODED: Record<string, { url: string; poster: string }> = {
  "the-pillar": { url: "/videos/the-pillar-exploded.mp4", poster: "/videos/the-pillar-exploded-poster.webp" },
  "the-monolith": { url: "/videos/the-monolith-exploded.mp4", poster: "/videos/the-monolith-exploded-poster.webp" },
};

const POS_TAG = /^exploded-pos-(\d{1,2})$/;
const HIDDEN_TAG = "exploded-hidden";
const DEFAULT_POSITION = 1;

function toList(tags: string | string[] | null | undefined): string[] {
  if (!tags) return [];
  return (Array.isArray(tags) ? tags : tags.split(",")).map((t) => t.trim()).filter(Boolean);
}

export interface ExplodedPlacement {
  position: number;
  hidden: boolean;
}

export function explodedPlacement(tags: string | string[] | null | undefined): ExplodedPlacement {
  let position = DEFAULT_POSITION;
  let hidden = false;
  for (const tag of toList(tags)) {
    const t = tag.toLowerCase();
    const m = t.match(POS_TAG);
    if (m) position = Number(m[1]);
    if (t === HIDDEN_TAG) hidden = true;
  }
  return { position, hidden };
}

/** Returns the tag string with the exploded-view placement tags replaced. */
export function setExplodedTags(tags: string | string[] | null | undefined, placement: ExplodedPlacement): string {
  const rest = toList(tags).filter((t) => !POS_TAG.test(t.toLowerCase()) && t.toLowerCase() !== HIDDEN_TAG);
  if (placement.hidden) rest.push(HIDDEN_TAG);
  else if (placement.position !== DEFAULT_POSITION) rest.push(`exploded-pos-${placement.position}`);
  return rest.join(", ");
}
