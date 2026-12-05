import { useState } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { SOLUTION_MEDIA_ALT, type ShopifyMedia, type ShopifyProduct } from "@/lib/shopify";
import { LazyVideo } from "./LazyVideo";
import { cn } from "@/lib/utils";

export type GalleryItem =
  | { kind: "image"; url: string; alt: string }
  | { kind: "video"; url: string; poster?: string; alt: string }
  | { kind: "external"; embedUrl: string; poster?: string; alt: string };

// Exploded-view renders shipped with the site. Used only until a video has been uploaded
// for that box in the admin — then Shopify's media takes over automatically.
const BUNDLED_EXPLODED: Record<string, { url: string; poster: string }> = {
  "the-pillar": { url: "/videos/the-pillar-exploded.mp4", poster: "/videos/the-pillar-exploded-poster.webp" },
  "the-monolith": { url: "/videos/the-monolith-exploded.mp4", poster: "/videos/the-monolith-exploded-poster.webp" },
};

// Solution videos from before the admin could manage them. A video marked "solution"
// in the admin replaces these.
const LEGACY_SOLUTION: Record<string, string> = {
  "the-pillar": "https://www.youtube.com/embed/NWX3C8KuoJ4",
};

const isSolution = (m: ShopifyMedia) => (m.alt ?? "").trim().toLowerCase() === SOLUTION_MEDIA_ALT;

function toItem(m: ShopifyMedia, fallbackAlt: string): GalleryItem | null {
  const alt = m.alt && !isSolution(m) ? m.alt : fallbackAlt;
  if (m.mediaContentType === "IMAGE" && m.image) return { kind: "image", url: m.image.url, alt: m.image.altText || alt };
  if (m.mediaContentType === "VIDEO" && m.sources?.length) {
    const mp4 = m.sources.find((s) => s.mimeType === "video/mp4") ?? m.sources[0];
    return { kind: "video", url: mp4.url, poster: m.previewImage?.url, alt };
  }
  if (m.mediaContentType === "EXTERNAL_VIDEO" && m.embedUrl)
    return { kind: "external", embedUrl: m.embedUrl, poster: m.previewImage?.url, alt };
  return null;
}

/** Splits a product's media into the gallery and the (spoiler) solution video. */
export function productMedia(product: ShopifyProduct["node"]): { gallery: GalleryItem[]; solution: GalleryItem | null } {
  const media = product.media?.edges.map((e) => e.node) ?? [];
  let gallery: GalleryItem[] = media
    .filter((m) => !isSolution(m))
    .map((m) => toItem(m, product.title))
    .filter((x): x is GalleryItem => !!x);

  if (gallery.length === 0) {
    gallery = product.images.edges.map(({ node }) => ({ kind: "image" as const, url: node.url, alt: node.altText || product.title }));
  }

  const bundled = BUNDLED_EXPLODED[product.handle];
  if (bundled && !gallery.some((g) => g.kind === "video")) {
    gallery.splice(Math.min(1, gallery.length), 0, {
      kind: "video",
      url: bundled.url,
      poster: bundled.poster,
      alt: `${product.title} — exploded view of every part`,
    });
  }

  const sol = media.find(isSolution);
  let solution = sol ? toItem(sol, `How to solve ${product.title}`) : null;
  if (!solution && LEGACY_SOLUTION[product.handle]) {
    solution = { kind: "external", embedUrl: LEGACY_SOLUTION[product.handle], alt: `How to solve ${product.title}` };
  }
  return { gallery, solution };
}

export const MediaView = ({ item, className }: { item: GalleryItem; className?: string }) => {
  if (item.kind === "image") return <img src={item.url} alt={item.alt} className={cn("w-full h-full object-cover", className)} />;
  if (item.kind === "video")
    return <LazyVideo src={item.url} poster={item.poster} label={item.alt} className={cn("w-full h-full object-contain bg-card", className)} />;
  return (
    <iframe
      src={item.embedUrl}
      title={item.alt}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
      loading="lazy"
      className={cn("w-full h-full", className)}
    />
  );
};

export const MediaGallery = ({ items }: { items: GalleryItem[] }) => {
  const [index, setIndex] = useState(0);
  const current = items[Math.min(index, items.length - 1)];
  if (!current) return null;
  const go = (d: number) => setIndex((i) => (i + d + items.length) % items.length);

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-card border border-border group">
        <MediaView key={index} item={current} />
        {items.length > 1 && (
          <>
            <button
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 bg-background/80 hover:bg-background text-foreground p-2 rounded-full sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              aria-label="Previous"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 bg-background/80 hover:bg-background text-foreground p-2 rounded-full sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              aria-label="Next"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {items.length > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {items.map((item, idx) => {
            const thumb = item.kind === "image" ? item.url : item.poster;
            return (
              <button
                key={idx}
                onClick={() => setIndex(idx)}
                aria-label={item.kind === "image" ? `Photo ${idx + 1}` : `Video: ${item.alt}`}
                className={cn(
                  "relative aspect-square rounded-lg overflow-hidden bg-card border-2 transition-all",
                  index === idx ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/50",
                )}
              >
                {thumb ? (
                  <img src={thumb} alt="" loading="lazy" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-muted" />
                )}
                {item.kind !== "image" && (
                  <span className="absolute inset-0 flex items-center justify-center bg-background/30">
                    <Play className="w-5 h-5 text-foreground fill-foreground" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
