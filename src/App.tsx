import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useCartSync } from "@/hooks/useCartSync";
import Index from "./pages/Index";
import ProductPage from "./pages/ProductPage";
import PolicyPage from "./pages/PolicyPage";
import NotFound from "./pages/NotFound";
import { CartDrawer } from "@/components/CartDrawer";
import { useCartStore } from "@/stores/cartStore";
import { christmasSaleActive } from "@/lib/offers";

// Owner-only and email-link pages load on demand, so their code never ships to shoppers.
const Admin = lazy(() => import("./pages/Admin"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const ReviewAction = lazy(() => import("./pages/ReviewAction"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));

const queryClient = new QueryClient();

/** Old /cart links (emails, bookmarks) open the cart panel on the homepage. */
const OpenCart = () => {
  const openCart = useCartStore((s) => s.openCart);
  useEffect(() => openCart(), [openCart]);
  return <Navigate to="/" replace />;
};

const PageLoader = () => (
  <div className="min-h-screen bg-background flex items-center justify-center">
    <Loader2 className="w-6 h-6 animate-spin text-primary" />
  </div>
);

const AppContent = () => {
  useCartSync();
  useEffect(() => {
    document.body.classList.toggle("christmas-theme", christmasSaleActive());
    return () => document.body.classList.remove("christmas-theme");
  }, []);

  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/product/:handle" element={<ProductPage />} />
          <Route path="/policies/:slug" element={<PolicyPage />} />
          <Route path="/unsubscribe" element={<Unsubscribe />} />
          <Route path="/review-action" element={<ReviewAction />} />
          <Route path="/cart" element={<OpenCart />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <CartDrawer />
    </BrowserRouter>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AppContent />
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
