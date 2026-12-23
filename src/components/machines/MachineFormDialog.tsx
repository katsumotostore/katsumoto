import { useEffect, useState } from "react";
import { useManagedCatalog } from "@/hooks/useManagedCatalog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MACHINE_BRANDS } from "@/lib/constants";
import { machineFormSchema, type MachineFormValues } from "@/lib/schemas";
import type { MachineModel } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const defaultValues: MachineFormValues = {
  name: "", brand: "", model: "", category: "otro", category_id: "", year: "", description: "",
};

interface MachineFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (data: MachineFormValues) => void;
  editingMachine: MachineModel | null;
  initialCategoryId?: string;
}

export function MachineFormDialog({ open, onOpenChange, onSave, editingMachine, initialCategoryId }: MachineFormDialogProps) {
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<MachineFormValues>({
    resolver: zodResolver(machineFormSchema),
    defaultValues,
  });
  const { catalog, isLoading, error } = useManagedCatalog();
  const [familyId, setFamilyId] = useState("");
  const categoryId = watch("category_id");
  const categories = catalog.categories.filter(c => catalog.groups.some(g => g.id === c.groupId && g.familyId === familyId));
  const formBrand = watch("brand");

  useEffect(() => {
    if (open) {
      if (editingMachine) {
        reset({
          name: editingMachine.name,
          brand: editingMachine.brand,
          model: editingMachine.model,
          category: editingMachine.category,
          category_id: editingMachine.category_id || "",
          year: editingMachine.year?.toString() || "",
          description: editingMachine.description || "",
        });
      } else {
        reset({ ...defaultValues, category_id: initialCategoryId || "" });
      }
    }
  }, [open, editingMachine, initialCategoryId, reset]);

  useEffect(() => {
    if (!open) return;
    const id = editingMachine?.category_id || initialCategoryId;
    const category = catalog.categories.find(c => c.id === id);
    setFamilyId(catalog.groups.find(g => g.id === category?.groupId)?.familyId || "");
  }, [open, editingMachine, initialCategoryId, catalog]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">{editingMachine ? "Editar Modelo" : "Nuevo Modelo de Máquina"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSave)} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Nombre *</Label>
            <Input {...register("name")} className="rounded-xl" placeholder="Ej: Macheteadora ZAP-200" />
            {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Marca *</Label>
              <Select value={formBrand} onValueChange={(v) => setValue("brand", v)}>
                <SelectTrigger className="rounded-xl"><SelectValue placeholder="Seleccionar" /></SelectTrigger>
                <SelectContent>
                  {MACHINE_BRANDS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.brand && <p className="text-xs text-red-500">{errors.brand.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Modelo *</Label>
              <Input {...register("model")} className="rounded-xl" placeholder="Ej: ZAP-200" />
              {errors.model && <p className="text-xs text-red-500">{errors.model.message}</p>}
            </div>
          </div>
          <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
            <p className="text-sm font-semibold">Clasificación del catálogo</p>
            <div className="space-y-2">
              <Label>Familia *</Label>
              <Select value={familyId} onValueChange={id => { setFamilyId(id); setValue("category_id", ""); }} disabled={isLoading || !!error}>
                <SelectTrigger><SelectValue placeholder="Selecciona una familia" /></SelectTrigger>
                <SelectContent>{catalog.families.map(f => <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Categoría *</Label>
              <Select value={categoryId} onValueChange={v => setValue("category_id", v, { shouldValidate: true })} disabled={!familyId || isLoading}>
                <SelectTrigger><SelectValue placeholder="Selecciona una categoría" /></SelectTrigger>
                <SelectContent>{categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
              {errors.category_id && <p className="text-xs text-destructive">{errors.category_id.message}</p>}
              {error && <p role="alert" className="text-sm text-destructive">No se pudo cargar el catálogo.</p>}
              {familyId && !categories.length && <p className="text-xs text-muted-foreground">Esta familia aún no tiene categorías activas.</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Año</Label>
              <Input type="number" {...register("year")} className="rounded-xl" placeholder="2024" min={1990} max={2030} />
              {errors.year && <p className="text-xs text-red-500">{errors.year.message}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Descripción</Label>
            <Input {...register("description")} className="rounded-xl" placeholder="Notas sobre este modelo..." />
          </div>
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => onOpenChange(false)} className="rounded-xl">Cancelar</Button>
            <Button type="submit" className="rounded-xl bg-orange-600 hover:bg-orange-700">
              {editingMachine ? "Guardar Cambios" : "Registrar Modelo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
