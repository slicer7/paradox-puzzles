import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { adminCall, fileToBase64, uploadProductVideo, AdminProduct, AdminReview, AdminMedia } from "@/lib/adminApi";
import { SOLUTION_MEDIA_ALT } from "@/lib/shopify";
import { BUNDLED_EXPLODED, explodedPlacement, setExplodedTags } from "@/lib/exploded";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { getDifficulty, setDifficultyTag, difficultyLabel, getSolveTime, setSolveTimeTag } from "@/lib/difficulty";
import {
  Loader2,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Star,
  LogOut,
  RefreshCw,
  ImagePlus,
  Home,
  Film,
  Youtube,
  Crown,
  EyeOff,
  Play,
} from "lucide-react";

interface AdminUser {
  user_id: string;
  email: string;
  created_at: string;
  is_owner: boolean;
}

const Admin = () => {
  const navigate = useNavigate();
  const [authChecked, setAuthChecked] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<AdminProduct | null>(null);

  // Keep the admin out of search engines
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (!session) navigate("/admin/login", { replace: true });
      else setEmail(session.user.email ?? null);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) navigate("/admin/login", { replace: true });
      else setEmail(data.session.user.email ?? null);
      setAuthChecked(true);
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [p, r, a] = await Promise.all([
        adminCall<{ products: AdminProduct[] }>({ action: "list_products" }),
        adminCall<{ reviews: AdminReview[] }>({ action: "list_reviews" }),
        adminCall<{ admins: AdminUser[]; isOwner: boolean }>({ action: "list_admins" }),
      ]);
      setProducts(p.products);
      setReviews(r.reviews);
      setAdmins(a.admins ?? []);
      setIsOwner(!!a.isOwner);
      setAuthorized(true);

    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not load data";
      if (msg.toLowerCase().includes("authoriz")) {
        setAuthorized(false);
      }
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authChecked && email) refresh();
  }, [authChecked, email, refresh]);

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate("/admin/login", { replace: true });
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-background geometric-pattern">
      <div className="container mx-auto px-4 py-10 max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-3xl font-bold text-gradient-gold">Store Admin</h1>
            <p className="font-body text-sm text-muted-foreground">{email}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate("/")}>
              <Home className="w-4 h-4 mr-2" />
              Home
            </Button>
            <Button variant="outline" onClick={refresh} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button variant="ghost" onClick={signOut}>
              <LogOut className="w-4 h-4 mr-2" />
              Sign out
            </Button>
          </div>
        </header>

        {!authorized && !loading ? (
          <Card className="p-8 text-center font-body text-muted-foreground">
            This account isn't an admin. Ask the main admin to grant you access.
          </Card>
        ) : (
          <Tabs defaultValue="products">
            <TabsList className="mb-6">
              <TabsTrigger value="products">Products</TabsTrigger>
              <TabsTrigger value="reviews">
                Reviews
                {reviews.some((r) => r.status === "pending") && (
                  <Badge className="ml-2" variant="secondary">
                    {reviews.filter((r) => r.status === "pending").length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="admins">Admins</TabsTrigger>
            </TabsList>

            <TabsContent value="admins" className="space-y-4">
              {isOwner ? (
                <Card className="p-4 space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="new-admin">Add an admin</Label>
                    <p className="font-body text-xs text-muted-foreground">
                      They must sign in once at /admin/login first, then enter that email here.
                    </p>
                    <div className="flex gap-2">
                      <Input
                        id="new-admin"
                        type="email"
                        placeholder="person@example.com"
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                      />
                      <Button
                        disabled={addingAdmin || !newAdminEmail}
                        onClick={async () => {
                          setAddingAdmin(true);
                          try {
                            await adminCall({ action: "add_admin", email: newAdminEmail });
                            toast.success("Admin added");
                            setNewAdminEmail("");
                            refresh();
                          } catch (e) {
                            toast.error(e instanceof Error ? e.message : "Failed");
                          } finally {
                            setAddingAdmin(false);
                          }
                        }}
                      >
                        {addingAdmin && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        Add
                      </Button>
                    </div>
                  </div>
                </Card>
              ) : (
                <Card className="p-4 font-body text-sm text-muted-foreground">
                  Only the main admin can add or remove admins.
                </Card>
              )}

              <div className="grid gap-3">
                {admins.map((a) => (
                  <Card key={a.user_id} className="p-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-body text-sm truncate">{a.email}</p>
                      <p className="font-body text-xs text-muted-foreground">
                        Added {new Date(a.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    {a.is_owner ? (
                      <Badge>Main admin</Badge>
                    ) : (
                      isOwner && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            if (!confirm(`Remove admin access for ${a.email}?`)) return;
                            try {
                              await adminCall({ action: "remove_admin", user_id: a.user_id });
                              toast.success("Admin removed");
                              refresh();
                            } catch (e) {
                              toast.error(e instanceof Error ? e.message : "Failed");
                            }
                          }}
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Remove
                        </Button>
                      )
                    )}
                  </Card>
                ))}
              </div>
            </TabsContent>


            <TabsContent value="products" className="space-y-4">
              {loading && products.length === 0 ? (
                <div className="py-16 flex justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : (
                <div className="grid gap-4">
                  {products.map((product) => (
                    <Card key={product.id} className="p-4 flex items-center gap-4">
                      <div className="w-20 h-20 rounded-lg overflow-hidden bg-muted shrink-0">
                        {product.images?.[0] ? (
                          <img
                            src={product.images[0].src}
                            alt={product.images[0].alt || product.title}
                            className="w-full h-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h2 className="font-display text-lg font-semibold truncate">{product.title}</h2>
                        <p className="font-body text-sm text-muted-foreground">
                          ${product.variants?.[0]?.price ?? "0.00"} ·{" "}
                          {getDifficulty(product.tags)
                            ? `Difficulty ${getDifficulty(product.tags)}/5`
                            : "No difficulty set"}
                          {getSolveTime(product.tags) ? ` · ~${getSolveTime(product.tags)} min` : ""} ·{" "}
                          {product.status}
                        </p>
                      </div>
                      <Button variant="outline" onClick={() => setEditing(product)}>
                        Edit
                      </Button>
                    </Card>
                  ))}
                  {products.length === 0 && !loading && (
                    <Card className="p-8 text-center font-body text-muted-foreground">No products yet.</Card>
                  )}
                </div>
              )}
            </TabsContent>

            <TabsContent value="reviews" className="space-y-4">
              {reviews.length === 0 ? (
                <Card className="p-8 text-center font-body text-muted-foreground">No reviews yet.</Card>
              ) : (
                reviews.map((review) => (
                  <Card key={review.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-4 h-4 ${i < review.rating ? "fill-primary text-primary" : "text-muted-foreground"}`}
                            />
                          ))}
                          <span className="font-body text-sm text-muted-foreground">{review.reviewer_name}</span>
                        </div>
                        {review.title && <p className="font-display font-semibold mt-1">{review.title}</p>}
                        <p className="font-body text-sm text-muted-foreground mt-1">{review.text}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          {(review.product_handles?.length ? review.product_handles : [review.product_handle]).map(
                            (h) => (
                              <Badge key={h} variant="outline" className="font-body text-xs">
                                {products.find((p) => p.handle === h)?.title ?? h}
                              </Badge>
                            ),
                          )}
                          <span className="font-body text-xs text-muted-foreground">
                            · {new Date(review.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <Badge variant={review.status === "approved" ? "default" : "secondary"}>{review.status}</Badge>
                    </div>
                    <div className="flex gap-2">
                      {review.status !== "approved" && (
                        <Button
                          size="sm"
                          onClick={async () => {
                            try {
                              await adminCall({ action: "set_review_status", review_id: review.id, status: "approved" });
                              toast.success("Review approved");
                              refresh();
                            } catch (e) {
                              toast.error(e instanceof Error ? e.message : "Failed");
                            }
                          }}
                        >
                          Approve
                        </Button>
                      )}
                      {review.status !== "rejected" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await adminCall({ action: "set_review_status", review_id: review.id, status: "rejected" });
                              toast.success("Review hidden");
                              refresh();
                            } catch (e) {
                              toast.error(e instanceof Error ? e.message : "Failed");
                            }
                          }}
                        >
                          Reject
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={async () => {
                          if (!confirm("Delete this review permanently?")) return;
                          try {
                            await adminCall({ action: "delete_review", review_id: review.id });
                            toast.success("Review deleted");
                            refresh();
                          } catch (e) {
                            toast.error(e instanceof Error ? e.message : "Failed");
                          }
                        }}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </Button>

                    </div>
                  </Card>
                ))
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>

      {editing && (
        <ProductEditor
          product={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
            setEditing(updated);
          }}
        />
      )}
    </main>
  );
};

const ProductEditor = ({
  product,
  onClose,
  onSaved,
}: {
  product: AdminProduct;
  onClose: () => void;
  onSaved: (p: AdminProduct) => void;
}) => {
  const [title, setTitle] = useState(product.title);
  const [description, setDescription] = useState(product.body_html ?? "");
  const [price, setPrice] = useState(product.variants?.[0]?.price ?? "");
  const [difficulty, setDifficulty] = useState<number | null>(getDifficulty(product.tags));
  const [solveTime, setSolveTime] = useState<string>(getSolveTime(product.tags)?.toString() ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTitle(product.title);
    setDescription(product.body_html ?? "");
    setPrice(product.variants?.[0]?.price ?? "");
    setDifficulty(getDifficulty(product.tags));
    setSolveTime(getSolveTime(product.tags)?.toString() ?? "");
    // Only when switching products — a refresh after a media change must not wipe unsaved edits
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  const reload = async () => {
    const { product: fresh } = await adminCall<{ product: AdminProduct }>({
      action: "get_product",
      id: product.id,
    });
    onSaved(fresh);
  };

  const saveDetails = async () => {
    setSaving(true);
    try {
      const minutes = solveTime.trim() ? Number(solveTime) : null;
      const tags = setSolveTimeTag(setDifficultyTag(product.tags, difficulty), minutes);
      await adminCall({ action: "update_product", id: product.id, product: { title, description, tags } });
      const variantId = product.variants?.[0]?.id;
      if (variantId && price) {
        await adminCall({ action: "update_variant", variant_id: variantId, price });
      }
      await reload();
      toast.success("Saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Edit {product.title}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-title">Title</Label>
            <Input id="edit-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-price">Price (USD)</Label>
              <Input
                id="edit-price"
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-solve">Typical solve time (minutes)</Label>
              <Input
                id="edit-solve"
                type="number"
                min="1"
                max="999"
                placeholder="e.g. 15"
                value={solveTime}
                onChange={(e) => setSolveTime(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Difficulty rating</Label>
            <div className="flex flex-wrap items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <Button
                  key={n}
                  type="button"
                  size="sm"
                  variant={difficulty === n ? "default" : "outline"}
                  onClick={() => setDifficulty(n)}
                  className="font-body"
                >
                  {n} · {difficultyLabel(n)}
                </Button>
              ))}
              <Button
                type="button"
                size="sm"
                variant={difficulty === null ? "default" : "ghost"}
                onClick={() => setDifficulty(null)}
                className="font-body"
              >
                None
              </Button>
            </div>
            <p className="font-body text-xs text-muted-foreground">
              Shown on the product page and in the difficulty comparison on the homepage.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-desc">Description</Label>
            <Textarea id="edit-desc" rows={6} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <Button onClick={saveDetails} disabled={saving} className="font-body font-semibold">
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Save changes
          </Button>

          <MediaManager
            product={product}
            title={title}
            onTagsChange={async (tags) => {
              await adminCall({ action: "update_product", id: product.id, product: { tags } });
              await reload();
            }}
          />

          <div className="pt-4 border-t border-border/60">
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await adminCall({ action: "publish_product", id: product.id });
                  toast.success("Published to all sales channels — it will appear on the site shortly");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Could not publish");
                }
              }}
            >
              Publish to storefront
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const MEDIA_TYPE_LABEL: Record<string, string> = {
  IMAGE: "Photo",
  VIDEO: "Video",
  EXTERNAL_VIDEO: "YouTube",
  MODEL_3D: "3D",
};

/** Photos + videos for one product: upload, delete, reorder, pick the main one, flag the solution video. */
const MediaManager = ({
  product,
  title,
  onTagsChange,
}: {
  product: AdminProduct;
  title: string;
  /** Saves new product tags (used for the built-in exploded view's position) and refreshes the product. */
  onTagsChange: (tags: string) => Promise<void>;
}) => {
  const [media, setMedia] = useState<AdminMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [youtube, setYoutube] = useState("");

  const load = useCallback(async () => {
    try {
      const { media } = await adminCall<{ media: AdminMedia[] }>({ action: "list_media", id: product.id });
      setMedia(media);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load media");
    } finally {
      setLoading(false);
    }
  }, [product.id]);

  useEffect(() => {
    load();
  }, [load]);

  // Videos process on Shopify's side for a minute or two — poll until they're ready.
  useEffect(() => {
    if (!media.some((m) => m.status === "PROCESSING" || m.status === "UPLOADED")) return;
    const t = setTimeout(load, 8000);
    return () => clearTimeout(t);
  }, [media, load]);

  const run = async (label: string, fn: () => Promise<unknown>, success?: string) => {
    setBusy(label);
    try {
      await fn();
      if (success) toast.success(success);
      // Shopify applies reorders as a background job; give it a moment.
      await new Promise((r) => setTimeout(r, 800));
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  };

  const addPhotos = (files: FileList | null) =>
    files?.length &&
    run(
      "photos",
      async () => {
        for (const file of Array.from(files)) {
          const attachment = await fileToBase64(file);
          await adminCall({ action: "add_image", id: product.id, attachment, filename: file.name, alt: title });
        }
      },
      "Photos added",
    );

  const addVideo = (files: FileList | null) =>
    files?.[0] &&
    run(
      "video",
      () => uploadProductVideo(product.id, files[0], title),
      "Video uploaded — Shopify is processing it (about a minute)",
    );

  const addYoutube = () =>
    youtube.trim() &&
    run(
      "youtube",
      async () => {
        await adminCall({
          action: "create_media",
          id: product.id,
          originalSource: youtube.trim(),
          mediaContentType: "EXTERNAL_VIDEO",
          alt: title,
        });
        setYoutube("");
      },
      "YouTube video added",
    );

  const isSolution = (m: AdminMedia) => m.alt.trim().toLowerCase() === SOLUTION_MEDIA_ALT;

  // ---- What customers see, in order: gallery media with the built-in exploded view slotted in ----
  const builtin = BUNDLED_EXPLODED[product.handle];
  const placement = explodedPlacement(product.tags);
  const solutionMedia = media.filter(isSolution);
  const tiles: Tile[] = media.filter((m) => !isSolution(m)).map((m) => ({ kind: "media", m }));
  if (builtin && !placement.hidden) tiles.splice(Math.min(placement.position, tiles.length), 0, { kind: "builtin" });
  const builtinIndex = tiles.findIndex((t) => t.kind === "builtin");

  /** Persist a new gallery order: Shopify media order + the exploded view's position tag. */
  const applyOrder = (next: Tile[], success?: string) =>
    run(
      "move",
      async () => {
        const wanted = [
          ...next.flatMap((t) => (t.kind === "media" ? [t.m.id] : [])),
          ...solutionMedia.map((m) => m.id), // solution videos sit at the end; they're hidden from the gallery anyway
        ];
        const moves = wanted
          .map((id, newPosition) => ({ id, newPosition }))
          .filter(({ id, newPosition }) => media[newPosition]?.id !== id);
        if (moves.length) await adminCall({ action: "reorder_media", id: product.id, moves });
        const newBuiltin = next.findIndex((t) => t.kind === "builtin");
        if (builtin && newBuiltin >= 0 && newBuiltin !== builtinIndex) {
          await onTagsChange(setExplodedTags(product.tags, { position: newBuiltin, hidden: false }));
        }
      },
      success,
    );

  const moveTile = (index: number, target: number) => {
    if (target < 0 || target >= tiles.length || target === index) return;
    const next = [...tiles];
    const [t] = next.splice(index, 1);
    next.splice(target, 0, t);
    applyOrder(next, target === 0 ? "Set as main" : undefined);
  };

  const setBuiltinHidden = (hidden: boolean) =>
    run(
      "builtin",
      () => onTagsChange(setExplodedTags(product.tags, { position: hidden ? placement.position : Math.min(placement.position, tiles.length), hidden })),
      hidden ? "Exploded view hidden" : "Exploded view shown",
    );

  const toggleSolution = (m: AdminMedia) =>
    run(
      "alt",
      () =>
        adminCall({
          action: "update_media_alt",
          id: product.id,
          media_id: m.id,
          alt: isSolution(m) ? title : SOLUTION_MEDIA_ALT,
        }),
      isSolution(m) ? "Now shown in the gallery" : "Marked as the solution video",
    );

  const removeMedia = (m: AdminMedia) => {
    if (!confirm("Remove this from the product?")) return;
    run("delete", () => adminCall({ action: "delete_media", id: product.id, media_id: m.id }), "Removed");
  };

  const MediaBadges = ({ m, index }: { m?: AdminMedia; index: number }) => (
    <div className="absolute top-1.5 left-1.5 flex flex-wrap gap-1">
      {index === 0 && (
        <Badge className="text-[10px] px-1.5 py-0">
          <Crown className="w-3 h-3 mr-0.5" />
          Main
        </Badge>
      )}
      {(!m || m.type !== "IMAGE") && (
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
          <Play className="w-3 h-3 mr-0.5" />
          {m ? MEDIA_TYPE_LABEL[m.type] ?? m.type : "Exploded view"}
        </Badge>
      )}
      {m && isSolution(m) && (
        <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
          <EyeOff className="w-3 h-3 mr-0.5" />
          Solution
        </Badge>
      )}
    </div>
  );

  const Preview = ({ src, status }: { src: string | null; status?: string }) =>
    src ? (
      <img src={src} alt="" className="w-full h-full object-cover" />
    ) : (
      <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground font-body">
        {status === "FAILED" ? "Upload failed" : "Processing…"}
      </div>
    );

  return (
    <div className="pt-4 border-t border-border/60 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-lg font-semibold">Photos & videos</h3>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-md border border-border px-3 py-1.5 text-sm font-body hover:border-primary/60">
            <ImagePlus className="w-4 h-4 text-primary" />
            {busy === "photos" ? "Uploading…" : "Add photos"}
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              disabled={!!busy}
              onChange={(e) => {
                addPhotos(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-md border border-border px-3 py-1.5 text-sm font-body hover:border-primary/60">
            <Film className="w-4 h-4 text-primary" />
            {busy === "video" ? "Uploading…" : "Add video"}
            <input
              type="file"
              accept="video/mp4,video/quicktime,video/webm"
              className="hidden"
              disabled={!!busy}
              onChange={(e) => {
                addVideo(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </div>

      <div className="flex gap-2">
        <Input
          placeholder="Paste a YouTube link to add it"
          value={youtube}
          onChange={(e) => setYoutube(e.target.value)}
          className="font-body"
        />
        <Button variant="outline" onClick={addYoutube} disabled={!youtube.trim() || !!busy}>
          <Youtube className="w-4 h-4 mr-1.5" />
          Add
        </Button>
      </div>

      <p className="font-body text-xs text-muted-foreground">
        Shown in the order customers see them. The <span className="text-foreground">Main</span> item is first. Use
        the arrows or <span className="text-foreground">Set as main</span> to reorder — including the exploded view.
        Mark a video as the <span className="text-foreground">solution</span> to move it out of the gallery and into
        the "Stuck? Watch the solution" section.
      </p>

      {loading ? (
        <div className="py-8 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : tiles.length === 0 && solutionMedia.length === 0 ? (
        <Card className="p-6 text-center font-body text-sm text-muted-foreground">No photos or videos yet.</Card>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {tiles.map((t, index) => (
              <div
                key={t.kind === "media" ? t.m.id : "builtin"}
                className={`rounded-lg overflow-hidden border ${index === 0 ? "border-primary" : "border-border/60"}`}
              >
                <div className="relative aspect-square bg-muted">
                  <Preview src={t.kind === "media" ? t.m.preview : builtin.poster} status={t.kind === "media" ? t.m.status : undefined} />
                  <MediaBadges m={t.kind === "media" ? t.m : undefined} index={index} />
                </div>
                <div className="p-1.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <Button size="icon" variant="ghost" className="h-8 w-8" disabled={!!busy || index === 0} onClick={() => moveTile(index, index - 1)} aria-label="Move earlier">
                      <ArrowLeft className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" disabled={!!busy || index === tiles.length - 1} onClick={() => moveTile(index, index + 1)} aria-label="Move later">
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                    {t.kind === "media" ? (
                      <Button size="icon" variant="ghost" className="h-8 w-8" disabled={!!busy} aria-label="Delete" onClick={() => removeMedia(t.m)}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    ) : (
                      <Button size="icon" variant="ghost" className="h-8 w-8" disabled={!!busy} aria-label="Hide exploded view" title="Hide from gallery" onClick={() => setBuiltinHidden(true)}>
                        <EyeOff className="w-4 h-4 text-muted-foreground" />
                      </Button>
                    )}
                  </div>
                  {index !== 0 && (
                    <Button size="sm" variant="outline" className="w-full h-7 text-xs" disabled={!!busy} onClick={() => moveTile(index, 0)}>
                      Set as main
                    </Button>
                  )}
                  {t.kind === "media" && t.m.type !== "IMAGE" && (
                    <Button size="sm" variant="ghost" className="w-full h-7 text-xs" disabled={!!busy} onClick={() => toggleSolution(t.m)}>
                      Mark as solution
                    </Button>
                  )}
                </div>
              </div>
            ))}

            {builtin && placement.hidden && (
              <button
                type="button"
                disabled={!!busy}
                onClick={() => setBuiltinHidden(false)}
                className="rounded-lg border border-dashed border-border/80 aspect-square flex flex-col items-center justify-center gap-2 text-muted-foreground hover:text-primary hover:border-primary/60 transition-colors font-body text-xs p-3 text-center"
              >
                <Play className="w-5 h-5" />
                Exploded view is hidden — click to show it again
              </button>
            )}
          </div>

          {solutionMedia.length > 0 && (
            <div className="space-y-2">
              <p className="font-body text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Solution video — shown under "Stuck? Watch the solution", not in the gallery
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {solutionMedia.map((m) => (
                  <div key={m.id} className="rounded-lg overflow-hidden border border-destructive/50">
                    <div className="relative aspect-square bg-muted">
                      <Preview src={m.preview} status={m.status} />
                      <MediaBadges m={m} index={-1} />
                    </div>
                    <div className="p-1.5 flex items-center gap-1">
                      <Button size="sm" variant="ghost" className="flex-1 h-8 text-xs" disabled={!!busy} onClick={() => toggleSolution(m)}>
                        Show in gallery
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" disabled={!!busy} aria-label="Delete" onClick={() => removeMedia(m)}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

type Tile = { kind: "media"; m: AdminMedia } | { kind: "builtin" };

export default Admin;
