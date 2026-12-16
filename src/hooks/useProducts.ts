import { useQuery } from "@tanstack/react-query";
import { fetchProducts } from "@/lib/shopify";

/** Every puzzle box, newest first. One cached request shared by the whole site. */
export const useProducts = () =>
  useQuery({
    queryKey: ["products"],
    queryFn: () => fetchProducts(50),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });
