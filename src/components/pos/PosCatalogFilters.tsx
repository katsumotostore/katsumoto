import { useState } from "react";
import { Boxes, Check, ChevronDown, Cog, FolderTree, Layers, Search, SlidersHorizontal, X, type LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";

export type PosFilterGroup = "families" | "categories" | "models" | "stock";
export type PosFilterSelection = Record<PosFilterGroup, string[]>;

export interface PosFilterOption {
  value: string;
  label: string;
  description?: string;
  imageUrl?: string | null;
  icon?: LucideIcon;
  color?: string;
}

const groups: { id: PosFilterGroup; label: string; allLabel: string; icon: LucideIcon }[] = [
  { id: "families", label: "Familias", allLabel: "Todas las familias", icon: Layers },
  { id: "categories", label: "Categorías", allLabel: "Todas las categorías", icon: FolderTree },
  { id: "models", label: "Modelos", allLabel: "Todos los modelos", icon: Cog },
  { id: "stock", label: "Disponibilidad", allLabel: "Cualquier disponibilidad", icon: Boxes },
];

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();

interface PosCatalogFiltersProps {
  options: Record<PosFilterGroup, PosFilterOption[]>;
  selected: PosFilterSelection;
  onToggle: (group: PosFilterGroup, value: string) => void;
  onClear: (group?: PosFilterGroup) => void;
  loading: boolean;
}

export function PosCatalogFilters({ options, selected, onToggle, onClear, loading }: PosCatalogFiltersProps) {
  const [activeGroup, setActiveGroup] = useState<PosFilterGroup>("categories");
  const [expanded, setExpanded] = useState(true);
  const [search, setSearch] = useState("");
  const group = groups.find(item => item.id === activeGroup)!;
  const total = groups.reduce((count, item) => count + selected[item.id].length, 0);
  const query = normalize(search.trim());
  const visible = options[activeGroup].filter(option => !query || normalize(`${option.label} ${option.description || ""}`).includes(query));

  return <section aria-label="Filtros del catálogo" className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="flex min-w-0 items-center gap-2 rounded-lg text-left focus-visible:outline-orange-500">
        <span className="rounded-lg bg-orange-100 p-1.5 text-orange-700 dark:bg-orange-950 dark:text-orange-300"><SlidersHorizontal className="h-4 w-4"/></span>
        <span className="text-sm font-semibold">Filtros del catálogo</span>
        {total > 0 && <span className="rounded-full bg-orange-600 px-2 py-0.5 text-xs font-semibold text-white">{total}</span>}
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`}/>
      </button>
      {total > 0 && <button type="button" onClick={() => onClear()} className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">Limpiar filtros</button>}
    </div>
    {expanded && <div className="border-t px-3 pb-3 pt-2">
      <div role="group" aria-label="Sección de filtros" className="flex gap-1 overflow-x-auto rounded-xl bg-muted/60 p-1">
        {groups.map(item => <button key={item.id} type="button" aria-pressed={activeGroup === item.id}
          onClick={() => { setActiveGroup(item.id); setSearch(""); }}
          className={`flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-orange-500 ${activeGroup === item.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
          <item.icon className="h-3.5 w-3.5"/>{item.label}
          {selected[item.id].length > 0 && <span className="rounded-full bg-orange-100 px-1.5 text-[10px] text-orange-800 dark:bg-orange-950 dark:text-orange-200">{selected[item.id].length}</span>}
        </button>)}
      </div>
      <div className="mb-2 mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Selecciona una o varias opciones de {group.label.toLocaleLowerCase()}.</p>
        {options[activeGroup].length > 6 && <div className="relative min-w-0 flex-1 sm:max-w-52">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"/>
          <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar opción…" aria-label={`Buscar en ${group.label.toLocaleLowerCase()}`} className="h-8 rounded-lg pl-8 text-xs"/>
        </div>}
      </div>
      <div role="group" aria-label={group.label} className="grid max-h-44 grid-cols-2 gap-2 overflow-y-auto p-0.5 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
        <button type="button" aria-pressed={selected[activeGroup].length === 0} onClick={() => onClear(activeGroup)}
          className={`flex min-h-12 items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-orange-500 ${selected[activeGroup].length === 0 ? "border-orange-500 bg-orange-50 text-orange-800 dark:bg-orange-950/40 dark:text-orange-200" : "border-border bg-background hover:border-orange-400"}`}>
          <group.icon className="h-4 w-4 shrink-0"/>{group.allLabel}
        </button>
        {visible.map(option => {
          const checked = selected[activeGroup].includes(option.value);
          const Icon = option.icon || group.icon;
          return <button key={option.value} type="button" role="checkbox" aria-checked={checked} onClick={() => onToggle(activeGroup, option.value)}
            className={`flex min-h-12 min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-orange-500 ${checked ? "border-orange-500 bg-orange-50 dark:bg-orange-950/40" : "border-border bg-background hover:border-orange-400 hover:bg-muted/30"}`}>
            {option.imageUrl ? <img src={option.imageUrl} alt="" className="h-8 w-8 shrink-0 rounded-lg bg-muted object-contain"/> :
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${option.color || "bg-muted text-muted-foreground"}`}><Icon className="h-4 w-4"/></span>}
            <span className="min-w-0 flex-1"><span className="block break-words text-xs font-semibold leading-tight">{option.label}</span>
              {option.description && <span className="mt-0.5 block break-words text-[10px] leading-tight text-muted-foreground">{option.description}</span>}</span>
            <span aria-hidden="true" className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${checked ? "border-orange-600 bg-orange-600 text-white" : "border-muted-foreground/40"}`}>
              {checked && <Check className="h-3 w-3"/>}
            </span>
          </button>;
        })}
        {!visible.length && <p className="col-span-full py-2 text-xs text-muted-foreground">{loading ? "Cargando opciones…" : query ? "No hay opciones que coincidan." : "No hay opciones disponibles."}</p>}
      </div>
    </div>}
    {total > 0 && <div className="flex flex-wrap gap-1.5 border-t bg-muted/20 px-3 py-2">
      {groups.flatMap(item => selected[item.id].map(value => {
        const option = options[item.id].find(entry => entry.value === value);
        if (!option) return null;
        return <button key={`${item.id}-${value}`} type="button" onClick={() => onToggle(item.id, value)} aria-label={`Quitar ${option.label} de ${item.label.toLocaleLowerCase()}`}
          className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-medium text-orange-800 hover:bg-orange-100 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-200">
          <item.icon className="h-3 w-3"/>{option.label}<X className="h-3 w-3"/>
        </button>;
      }))}
    </div>}
  </section>;
}
