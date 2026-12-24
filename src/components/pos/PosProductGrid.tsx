import { ProductImageGallery } from "@/components/ProductImageGallery";
import { getProductImages } from "@/lib/product-images";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { productCatalogFamily, catalogCategories } from "@/lib/managed-catalog";
import { useMachines } from "@/hooks/useMachines";
import { useState, useMemo } from "react";
import { useDebounce } from "@/hooks/useDebounce";
import type { Product, PriceTier, Cents } from "@/lib/types";
import { formatCents } from "@/lib/format";
import { getLowestTierInfo } from "@/lib/pricing";
import { TAX_AFFECTATION_TYPES } from "@/lib/constants";
import { ProductImage } from "@/components/ProductImage";
import { useManagedCatalog } from "@/hooks/useManagedCatalog";

import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Search, X, ChevronLeft, ChevronRight, Package, FilterX, Tag, Images, Cog } from "lucide-react";

interface PosProductGridProps {
  products: Product[];
  priceTiers: PriceTier[];
  onAdd: (product: Product) => void;
  disabled?: boolean;
}

type StockFilter = "all" | "available" | "low" | "out";

const PAGE_SIZE = 24;

const STOCK_OPTIONS: { value: StockFilter; label: string }[] = [
  { value: "all", label: "Todo" },
  { value: "available", label: "Disponible" },
  { value: "low", label: "Stock bajo" },
  { value: "out", label: "Agotado" },
];

export function PosProductGrid({ products, priceTiers, onAdd, disabled }: PosProductGridProps) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);
  const [typeFilter, setTypeFilter] = useState("all");
  const [familyFilters, setFamilyFilters] = useState<string[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [modelFilter, setModelFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [page, setPage] = useState(1);
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);

  const { catalog, isLoading: catalogLoading, error: catalogError } = useManagedCatalog();
  const { machineModels, productMachines, isLoading: modelsLoading, error: modelsError } = useMachines();
  const familyByProduct = useMemo(() => new Map(products.map(p => [p.id, productCatalogFamily(catalog, p)])), [products, catalog]);
  const modelsByProduct = useMemo(() => {
    const result = new Map<string, Set<string>>();
    for (const link of productMachines) {
      const ids = result.get(link.product_id) ?? new Set<string>();
      ids.add(link.machine_model_id);
      result.set(link.product_id, ids);
    }
    return result;
  }, [productMachines]);
  const categories = useMemo(() => {
    const available = catalogCategories(catalog, "all", "all");
    if (familyFilters.length === 0) return available;
    const familyIds = new Set(catalog.families.filter(f => familyFilters.includes(f.key)).map(f => f.id));
    return available.filter(c => familyIds.has(catalog.groups.find(g => g.id === c.groupId)?.familyId || ""));
  }, [catalog, familyFilters]);
  const models = useMemo(() => {
    const category = catalog.categories.find(c => c.id === categoryFilter);
    const categoryFamilyId = catalog.groups.find(g => g.id === category?.groupId)?.familyId;
    const selectedFamilyIds = familyFilters.length > 0
      ? new Set(catalog.families.filter(f => familyFilters.includes(f.key)).map(f => f.id))
      : categoryFamilyId ? new Set([categoryFamilyId]) : null;
    return machineModels.filter(m => m.is_active && (!selectedFamilyIds || selectedFamilyIds.has(m.family_id || "")))
      .sort((a,b) => a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model) || a.name.localeCompare(b.name));
  }, [catalog, familyFilters, categoryFilter, machineModels]);

  const changeType = (value: string) => {
    setTypeFilter(value); setFamilyFilters([]); setCategoryFilter("all"); setModelFilter("all"); setPage(1);
  };
  const toggleFamily = (value: string) => {
    setFamilyFilters(current => current.includes(value) ? current.filter(f => f !== value) : [...current, value]);
    setCategoryFilter("all"); setModelFilter("all"); setPage(1);
  };
  const changeCategory = (value: string) => {
    setCategoryFilter(value); setModelFilter("all"); setPage(1);
  };

  const tierInfoMap = useMemo(() => {
    const map = new Map<string, { priceCents: Cents; minQuantity: number; label: string } | null>();
    for (const p of products) {
      map.set(p.id, getLowestTierInfo(priceTiers, p.id));
    }
    return map;
  }, [products, priceTiers]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLocaleLowerCase();
    return products.filter(p => {
      const matchSearch = !q || [p.name, p.sku, p.barcode].some(value => (value ?? "").toLocaleLowerCase().includes(q));
      const matchStock = stockFilter === "all" ||
        (stockFilter === "available" && p.stock > p.min_stock) ||
        (stockFilter === "low" && p.stock > 0 && p.stock <= p.min_stock) ||
        (stockFilter === "out" && p.stock === 0);
      return matchSearch && matchStock &&
        (typeFilter === "all" || p.product_family === typeFilter) &&
        (familyFilters.length === 0 || familyFilters.includes(familyByProduct.get(p.id) || "")) &&
        (categoryFilter === "all" || p.category_id === categoryFilter) &&
        (modelFilter === "all" || modelsByProduct.get(p.id)?.has(modelFilter));
    });
  }, [products, debouncedSearch, stockFilter, typeFilter, familyFilters, categoryFilter, modelFilter, familyByProduct, modelsByProduct]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const handleAdd = (product: Product) => {
    if (disabled || (product.product_family !== "servicios" && product.stock === 0)) return;
    onAdd(product);
    setJustAdded(product.id);
    setTimeout(() => setJustAdded(null), 400);
  };

  const hasActiveFilters = typeFilter !== "all" || familyFilters.length > 0 || categoryFilter !== "all" || modelFilter !== "all" || stockFilter !== "all" || !!search;
  const clearFilters = () => {
    setSearch(""); setTypeFilter("all"); setFamilyFilters([]); setCategoryFilter("all");
    setModelFilter("all"); setStockFilter("all"); setPage(1);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <section aria-label="Filtros del catálogo" className="shrink-0 space-y-3 border-b bg-card/50 px-3 py-3 md:px-4">
        <div className="relative">
          <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/>
          <Input aria-label="Buscar o escanear productos" placeholder="Buscar por nombre, SKU o código de barras…" value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }} className="h-10 rounded-xl pl-10 pr-9" disabled={disabled} autoFocus/>
          {search && <button type="button" aria-label="Borrar búsqueda" onClick={() => { setSearch(""); setPage(1); }} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full text-muted-foreground hover:text-foreground"><X className="h-4 w-4"/></button>}
        </div>
        <div role="group" aria-label="Tipo de artículo" className="flex w-fit max-w-full rounded-xl bg-muted p-1">
          {[["all","Todos"],["productos","Productos"],["servicios","Servicios"]].map(([id,label]) =>
            <button key={id} type="button" aria-pressed={typeFilter === id} onClick={() => changeType(id)}
              className={"rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-orange-500 " +
                (typeFilter === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{label}</button>)}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1">
            <fieldset disabled={catalogLoading || !!catalogError} className="space-y-2">
              <legend className="mb-1 text-xs font-medium text-muted-foreground">Familia <span className="font-normal">{familyFilters.length ? `· ${familyFilters.length} seleccionada${familyFilters.length === 1 ? "" : "s"}` : "· Todas"}</span></legend>
              <div className="grid max-h-[112px] grid-cols-2 gap-1 overflow-y-auto rounded-xl border bg-background/80 p-1.5 sm:grid-cols-3 xl:grid-cols-2">
                <label className={`flex min-h-8 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors ${familyFilters.length === 0 ? "bg-orange-50 font-semibold text-orange-800 ring-1 ring-orange-200 dark:bg-orange-950/40 dark:text-orange-200" : "text-muted-foreground hover:bg-muted/60"}`}>
                  <input type="checkbox" checked={familyFilters.length === 0} onChange={() => { setFamilyFilters([]); setCategoryFilter("all"); setModelFilter("all"); setPage(1); }} className="h-3.5 w-3.5 accent-orange-600" aria-label="Todas las familias" />
                  <span>Todas</span>
                </label>
                {catalog.families.map(f => <label key={f.id} className={`flex min-h-8 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors ${familyFilters.includes(f.key) ? "bg-orange-50 font-semibold text-orange-800 ring-1 ring-orange-200 dark:bg-orange-950/40 dark:text-orange-200" : "hover:bg-muted/60"}`}>
                  <input type="checkbox" checked={familyFilters.includes(f.key)} onChange={() => toggleFamily(f.key)} className="h-3.5 w-3.5 shrink-0 accent-orange-600" />
                  <span className="truncate">{f.label}</span>
                </label>)}
              </div>
            </fieldset>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Categoría</label>
            <Select value={categoryFilter} onValueChange={changeCategory} disabled={catalogLoading || !!catalogError}>
              <SelectTrigger aria-label="Categoría" className="h-9 rounded-lg"><SelectValue placeholder="Todas las categorías"/></SelectTrigger>
              <SelectContent><SelectItem value="all">Todas las categorías</SelectItem>
                {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}{familyFilters.length !== 1 ? ` · ${catalog.families.find(f => f.id === catalog.groups.find(g => g.id === c.groupId)?.familyId)?.label || ""}` : ""}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Modelo compatible</label>
            <Select value={modelFilter} onValueChange={v => { setModelFilter(v); setPage(1); }} disabled={modelsLoading || !!modelsError}>
              <SelectTrigger aria-label="Modelo compatible" className="h-9 rounded-lg"><SelectValue placeholder="Todos los modelos"/></SelectTrigger>
              <SelectContent><SelectItem value="all">Todos los modelos</SelectItem>
                {models.map(m => <SelectItem key={m.id} value={m.id}>{m.brand} · {m.model} · {m.name}{familyFilters.length !== 1 ? ` · ${catalog.families.find(f => f.id === m.family_id)?.label || "Sin familia"}` : ""}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Disponibilidad</label>
            <Select value={stockFilter} onValueChange={v => { setStockFilter(v as StockFilter); setPage(1); }}>
              <SelectTrigger aria-label="Disponibilidad" className="h-9 rounded-lg"><SelectValue/></SelectTrigger>
              <SelectContent>{STOCK_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        {(catalogError || modelsError) && <p role="alert" className="text-xs text-destructive">No se pudieron cargar todos los filtros del catálogo. Recarga para reintentar.</p>}
        <div className="flex items-center justify-between gap-2">
          <p role="status" className="text-xs text-muted-foreground">{filtered.length} resultado{filtered.length === 1 ? "" : "s"}</p>
          <div className="flex items-center gap-3">
            {hasActiveFilters && <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"><FilterX className="h-4 w-4"/>Limpiar filtros</button>}
            {totalPages > 1 && <div className="flex items-center gap-1">
              <button aria-label="Página anterior" onClick={() => setPage(p => Math.max(1,p-1))} disabled={safePage <= 1} className="rounded-lg p-1 hover:bg-muted disabled:opacity-30"><ChevronLeft className="h-4 w-4"/></button>
              <span className="text-xs tabular-nums">{safePage}/{totalPages}</span>
              <button aria-label="Página siguiente" onClick={() => setPage(p => Math.min(totalPages,p+1))} disabled={safePage >= totalPages} className="rounded-lg p-1 hover:bg-muted disabled:opacity-30"><ChevronRight className="h-4 w-4"/></button>
            </div>}
          </div>
        </div>
      </section>

      <div className="flex-1 min-h-0 overflow-auto p-3">
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
          {paginated.map((product) => {
            const isOut = product.product_family !== "servicios" && product.stock === 0;
            const isLow = product.stock > 0 && product.stock <= product.min_stock;
            const wasJustAdded = justAdded === product.id;
            const taxType = product.tax_affectation || "gravado";
            const taxInfo = TAX_AFFECTATION_TYPES[taxType];
            const tierInfo = tierInfoMap.get(product.id);

            const imageCount = getProductImages(product).length;
            const linkedModels = [...(modelsByProduct.get(product.id) || [])]
              .map(id => machineModels.find(m => m.id === id))
              .filter((model): model is NonNullable<typeof model> => !!model && model.is_active)
              .sort((a, b) => a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model));
            return (
              <div key={product.id} className="flex flex-col overflow-hidden rounded-xl border border-border/60 bg-card">
              <button
                type="button"
                onClick={() => handleAdd(product)}
                disabled={isOut || disabled}
                className={`text-left transition-all duration-150 flex flex-1 flex-col ${
                  isOut || disabled ? "opacity-50 cursor-not-allowed" : wasJustAdded
                  ? "ring-2 ring-inset ring-emerald-500"
                  : "hover:bg-muted/30 cursor-pointer focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500"
                }`}
              >
                <div className="relative w-full aspect-[4/3] bg-muted/20">
                  <ProductImage src={product.image_url || getProductImages(product)[0] || null} name={product.name} fit="contain" className="w-full h-full" />
                  <div className="absolute top-1.5 left-1.5">
                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-bold ${taxInfo?.solidColor || "bg-slate-500 text-white"}`}>
                      {taxInfo?.label || "Gravado"} {taxInfo?.rate || "18%"}
                    </span>
                  </div>
                  <div className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    isOut ? "bg-red-500/90 text-white"
                    : isLow ? "bg-amber-500/90 text-white"
                    : "bg-emerald-500/90 text-white"
                  }`}>
                    {product.product_family === "servicios" ? "SERV" : isOut ? "AGOT" : product.stock}
                  </div>
                  {tierInfo && !isOut && (
                    <div className="absolute bottom-1 left-1 right-1">
                      <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-500/90 text-white">
                        <Tag className="w-2.5 h-2.5 flex-shrink-0" />
                        <span className="text-[9px] font-bold truncate leading-none">
                          {formatCents(tierInfo.priceCents)} ×{tierInfo.minQuantity}+
                        </span>
                      </div>
                    </div>
                  )}
                  {isOut && (
                    <div className="absolute inset-0 bg-background/40 flex items-center justify-center">
                      <span className="text-xs font-bold text-muted-foreground bg-background/80 px-2 py-1 rounded-full">Agotado</span>
                    </div>
                  )}
                  {wasJustAdded && (
                    <div className="absolute inset-0 bg-emerald-500/15 animate-pulse" />
                  )}
                </div>
                <div className="p-2.5">
                  <p className="font-medium text-sm leading-tight line-clamp-2 min-h-[2.5rem]">{product.name}</p>
                  <div className="flex items-center justify-between mt-1.5 gap-1">
                    <p className="text-base font-bold text-orange-600 dark:text-orange-400 leading-tight">{formatCents(product.price_cents)}</p>
                  </div>
                </div>
              </button>
              {linkedModels.length > 0 && <div className="border-t bg-muted/20 px-2 py-2" aria-label={`${linkedModels.length} modelos compatibles`}>
                <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"><Cog className="h-3 w-3"/>Modelos compatibles</p>
                <div className="flex flex-wrap gap-1">
                  {linkedModels.slice(0, 2).map(model => <span key={model.id} title={`${model.name} · ${model.brand} ${model.model}`} className="inline-flex max-w-full items-center gap-1 rounded-md border border-border/70 bg-background px-1.5 py-1 text-[10px] leading-tight text-foreground/80">
                    <Cog className="h-2.5 w-2.5 shrink-0 text-orange-600"/><span className="truncate">{model.brand} {model.model || model.name}</span>
                  </span>)}
                  {linkedModels.length > 2 && <span className="rounded-md bg-muted px-1.5 py-1 text-[10px] font-medium text-muted-foreground">+{linkedModels.length - 2}</span>}
                </div>
              </div>}
              {imageCount > 0 && <button type="button" onClick={() => setPreviewProduct(product)}
                aria-label={`Ver ${imageCount} imágenes de ${product.name}`}
                className="flex items-center justify-center gap-1.5 border-t px-2 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground">
                <Images className="h-3.5 w-3.5"/> {imageCount === 1 ? "Ver imagen" : `Ver ${imageCount} imágenes`}
              </button>}
              </div>
            );
          })}
        </div>
        {filtered.length === 0 && (
          <div className="flex items-center justify-center h-full min-h-[200px]">
            <div className="text-center">
              <Package className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Sin resultados</p>
              {hasActiveFilters && (
                <button onClick={clearFilters} className="text-xs text-orange-600 dark:text-orange-400 hover:underline mt-2 inline-flex items-center gap-1">
                  <FilterX className="w-3.5 h-3.5" />Limpiar filtros
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      <Dialog open={!!previewProduct} onOpenChange={open => { if (!open) setPreviewProduct(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-md">
          {previewProduct && <>
            <DialogHeader><DialogTitle>{previewProduct.name}</DialogTitle>
              <DialogDescription>Galería del producto · {previewProduct.sku}</DialogDescription></DialogHeader>
            <ProductImageGallery key={previewProduct.id} product={previewProduct}/>
            <div className="flex items-center justify-between gap-3">
              <span className="font-bold text-orange-600 dark:text-orange-400">{formatCents(previewProduct.price_cents)}</span>
              <Button disabled={disabled || (previewProduct.product_family !== "servicios" && previewProduct.stock === 0)}
                onClick={() => { handleAdd(previewProduct); setPreviewProduct(null); }}>Agregar al carrito</Button>
            </div>
          </>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
