import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search } from "lucide-react";
import type { ManagedCatalog } from "@/lib/managed-catalog";

interface MachineFiltersProps {
  familyFilter: string;
  onFamilyChange: (value: string) => void;
  catalog: ManagedCatalog;
  search: string;
  onSearchChange: (value: string) => void;
  categoryFilter: string;
  onCategoryChange: (value: string) => void;
  brandFilter: string;
  onBrandChange: (value: string) => void;
  usedBrands: string[];
}

export function MachineFilters({ familyFilter, onFamilyChange, catalog, search, onSearchChange, categoryFilter, onCategoryChange, brandFilter, onBrandChange, usedBrands }: MachineFiltersProps) {
  return (
    <div className="flex flex-col sm:flex-row gap-3">
      <div className="relative flex-1">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar por nombre, marca o modelo..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10 rounded-xl"
        />
      </div>
      <Select value={familyFilter} onValueChange={onFamilyChange}>
        <SelectTrigger className="w-full sm:w-48 rounded-xl" aria-label="Familia"><SelectValue placeholder="Familia"/></SelectTrigger>
        <SelectContent><SelectItem value="all">Todas las familias</SelectItem>
          {catalog.families.map(f => <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={categoryFilter} onValueChange={onCategoryChange}>
        <SelectTrigger className="w-full sm:w-48 rounded-xl" aria-label="Categoría"><SelectValue placeholder="Categoría"/></SelectTrigger>
        <SelectContent><SelectItem value="all">Todas las categorías</SelectItem>
          {familyFilter === "all" && <SelectItem value="unassigned">Sin clasificar</SelectItem>}
          {catalog.categories.filter(c => familyFilter === "all" || catalog.groups.some(g => g.id === c.groupId && g.familyId === familyFilter))
            .map(c => <SelectItem key={c.id} value={c.id}>{c.name} · {catalog.families.find(f => f.id === catalog.groups.find(g => g.id === c.groupId)?.familyId)?.label}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={brandFilter} onValueChange={onBrandChange}>
        <SelectTrigger className="w-full sm:w-44 rounded-xl">
          <SelectValue placeholder="Marca" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas las marcas</SelectItem>
          {usedBrands.map((b) => (
            <SelectItem key={b} value={b}>{b}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
