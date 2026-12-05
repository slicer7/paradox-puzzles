import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Silent looping video that only downloads once it scrolls into view, and pauses when it
 * leaves. Shows the poster until then. Respects "reduce motion" (poster only, tap to play).
 */
export const LazyVideo = ({
  src,
  poster,
  className,
  label,
}: {
  src: string;
  poster?: string;
  className?: string;
  label: string;
}) => {
  const ref = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  const reduceMotion =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduceMotion) return;
    if (inView) el.play().catch(() => undefined);
    else el.pause();
  }, [inView, reduceMotion]);

  return (
    <video
      ref={ref}
      src={inView ? src : undefined}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      controls={reduceMotion}
      aria-label={label}
      className={cn("block", className)}
    />
  );
};
