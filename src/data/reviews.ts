import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Review {
  id: string;
  /** Every box the reviewer says they got (a review can cover several). */
  productHandles: string[];
  name: string;
  rating: 1 | 2 | 3 | 4 | 5;
  date: string;
  title: string;
  text: string;
}

type Row = {
  id: string;
  product_handle: string;
  product_handles?: string[] | null;
  reviewer_name: string | null;
  rating: number;
  title: string | null;
  text: string;
  approved_at: string | null;
  created_at: string;
};

async function fetchApprovedReviews(): Promise<Review[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("get_approved_reviews", { _product_handle: null });
  if (error || !data) return [];
  return (data as Row[]).map((r) => ({
    id: r.id,
    productHandles: r.product_handles?.length ? r.product_handles : [r.product_handle],
    name: r.reviewer_name || "Anonymous",
    rating: r.rating as Review["rating"],
    date: r.approved_at ?? r.created_at,
    title: r.title ?? "",
    text: r.text,
  }));
}

/** All approved reviews across the store — fetched once and shared by every component. */
export function useAllReviews() {
  const { data, isLoading } = useQuery({
    queryKey: ["approved-reviews"],
    queryFn: fetchApprovedReviews,
    staleTime: 5 * 60 * 1000,
  });
  return { reviews: data ?? [], loading: isLoading };
}

export function reviewsForProduct(all: Review[], handle: string): Review[] {
  return all.filter((r) => r.productHandles.includes(handle));
}

export function getAverageRating(items: Review[]): number | null {
  if (items.length === 0) return null;
  return items.reduce((sum, r) => sum + r.rating, 0) / items.length;
}

/** Approved-review summary (average + count) for one box. */
export function useProductRating(handle: string) {
  const { reviews, loading } = useAllReviews();
  const mine = reviewsForProduct(reviews, handle);
  return { average: getAverageRating(mine), count: mine.length, loading };
}

/** Approved-review summary across every box. */
export function useStoreRating() {
  const { reviews, loading } = useAllReviews();
  return { average: getAverageRating(reviews), count: reviews.length, loading };
}
