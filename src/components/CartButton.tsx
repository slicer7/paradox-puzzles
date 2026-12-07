import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCartStore } from "@/stores/cartStore";

/** Header cart icon — opens the cart side panel. */
export const CartButton = () => {
  const items = useCartStore((s) => s.items);
  const openCart = useCartStore((s) => s.openCart);
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={openCart}
      className="relative text-foreground hover:text-primary"
      aria-label={totalItems > 0 ? `Open cart, ${totalItems} item${totalItems > 1 ? "s" : ""}` : "Open cart"}
    >
      <ShoppingCart className="h-5 w-5" />
      {totalItems > 0 && (
        <Badge className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs bg-primary text-primary-foreground">
          {totalItems}
        </Badge>
      )}
    </Button>
  );
};
