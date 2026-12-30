import { toast } from "sonner";
import type { CartChangeResult } from "@/stores/cartStore";

export interface CartNotice {
  title: string;
  description: string;
}

/** What to tell the shopper about boxes that didn't make it in; null when everything did. */
export function cartNotice(results: CartChangeResult[], action: "add" | "update" = "add"): CartNotice | null {
  const expired = [...new Set(results.flatMap((r) => r.expiredBoxes))];
  const expiredNote = expired.length ? `Your earlier cart had expired. It held ${expired.join(", ")}, so add again anything you still want.` : "";

  if (action === "update") {
    if (expiredNote) return { title: "Your cart has expired", description: expiredNote };
    const short = results.find((r) => r.reason);
    if (!short) return null;
    return short.reason === "stock"
      ? { title: short.confirmed > 0 ? `Only ${short.confirmed} of ${short.label} available` : `${short.label} is sold out`, description: "Your cart shows the most we can send right now." }
      : { title: `Couldn't update ${short.label}`, description: "Something went wrong. Please try again in a moment." };
  }

  const short = results.filter((r) => r.confirmed < r.requested);
  if (!short.length) return expiredNote ? { title: "We started a new cart for you", description: expiredNote } : null;

  const lines = short.map((r) => {
    const why = r.reason === "stock" ? "not enough in stock" : "something went wrong, please try again";
    return r.confirmed > 0 ? `${r.label}: only ${r.confirmed} of ${r.requested} added, ${why}.` : `${r.label}: ${r.reason === "stock" ? "sold out" : why}.`;
  });
  const missing = short.reduce((n, r) => n + r.requested - r.confirmed, 0);
  return {
    title: missing === 1 ? "1 box could not be added" : `${missing} boxes could not be added`,
    description: [...lines, expiredNote].filter(Boolean).join(" "),
  };
}

export function notifyCartChange(results: CartChangeResult[], action: "add" | "update" = "add") {
  const notice = cartNotice(results, action);
  if (!notice) return;
  const allIn = results.every((r) => !r.reason);
  // Top of the screen, so it never covers Checkout in the cart panel.
  (allIn ? toast.info : toast.error)(notice.title, { description: notice.description, position: "top-center", duration: 10000 });
}
