-- Reviews are shared across the store and can cover several boxes.
-- `product_handles` holds every box the reviewer says they got; `product_handle`
-- is kept (first box) so older code and emails keep working.

ALTER TABLE public.product_reviews
  ADD COLUMN IF NOT EXISTS product_handles text[] NOT NULL DEFAULT '{}'::text[];

UPDATE public.product_reviews
  SET product_handles = ARRAY[product_handle]
  WHERE product_handles = '{}'::text[];

CREATE INDEX IF NOT EXISTS product_reviews_handles_idx
  ON public.product_reviews USING gin (product_handles);

-- Row access is still limited to approved reviews by the existing RLS policy;
-- this only exposes the new (non-sensitive) column.
GRANT SELECT (product_handles) ON public.product_reviews TO anon, authenticated;

CREATE OR REPLACE VIEW public.product_reviews_public
WITH (security_invoker = true) AS
SELECT id, product_handle, product_title, reviewer_name, rating, title, text, approved_at, created_at, product_handles
FROM public.product_reviews
WHERE status = 'approved';

REVOKE ALL ON public.product_reviews_public FROM anon, authenticated;
GRANT SELECT ON public.product_reviews_public TO anon, authenticated;

-- Return type changes, so the function must be dropped and recreated.
DROP FUNCTION IF EXISTS public.get_approved_reviews(text);

CREATE FUNCTION public.get_approved_reviews(_product_handle text DEFAULT NULL::text)
RETURNS TABLE(
  id uuid,
  product_handle text,
  product_handles text[],
  product_title text,
  reviewer_name text,
  rating smallint,
  title text,
  text text,
  approved_at timestamp with time zone,
  created_at timestamp with time zone
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
  SELECT v.id, v.product_handle, v.product_handles, v.product_title, v.reviewer_name,
         v.rating, v.title, v.text, v.approved_at, v.created_at
  FROM public.product_reviews_public v
  WHERE (_product_handle IS NULL OR _product_handle = ANY (v.product_handles))
  ORDER BY COALESCE(v.approved_at, v.created_at) DESC
$function$;

REVOKE ALL ON FUNCTION public.get_approved_reviews(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_approved_reviews(text) TO anon, authenticated, service_role;
