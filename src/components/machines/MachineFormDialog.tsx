import { useEffect } from "react";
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
  name: "", brand: "", model: "", category: "otro", family_id: "",
};

interface MachineFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (data: MachineFormValues) => void;
  editingMachine: MachineModel | null;
  initialFamilyId?: string;
}

export function MachineFormDialog({ open, onOpenChange, onSave, editingMachine, initialFamilyId }: MachineFormDialogProps) {
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<MachineFormValues>({
    resolver: zodResolver(machineFormSchema),
    defaultValues,
  });
  const { catalog, all, isLoading, error } = useManagedCatalog();
  const familyId = watch("family_id");
  const archivedFamily = all.families.find(f => f.id === familyId && f.isActive === false);

  useEffect(() => {
    if (open) {
      if (editingMachine) {
        reset({
          name: editingMachine.name,
          brand: editingMachine.brand,
          model: editingMachine.model,
          category: editingMachine.category,
          family_id: editingMachine.family_id || "",
        });
      } else {
        reset({ ...defaultValues, family_id: initialFamilyId || "" });
      }
    }
  }, [open, editingMachine, initialFamilyId, reset]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">{editingMachine ? "Editar Modelo" : "Nuevo Modelo de Máquina"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSave)} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="machine-name">Nombre *</Label>
            <Input id="machine-name" {...register("name")} className="rounded-xl" placeholder="Nombre del modelo" />
            {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="machine-brand">Marca *</Label>
              <Input id="machine-brand" {...register("brand")} list="machine-brands" className="rounded-xl" placeholder="Selecciona o escribe" />
              <datalist id="machine-brands">{MACHINE_BRANDS.map(b => <option key={b} value={b}/>)}</datalist>
              {errors.brand && <p className="text-xs text-red-500">{errors.brand.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="machine-model">Modelo *</Label>
              <Input id="machine-model" {...register("model")} className="rounded-xl" placeholder="Código del modelo" />
              {errors.model && <p className="text-xs text-red-500">{errors.model.message}</p>}
            </div>
          </div>
          <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
            <p className="text-sm font-semibold">Clasificación del catálogo</p>
            <div className="space-y-2">
              <Label htmlFor="machine-family">Familia *</Label>
              <Select value={familyId} onValueChange={id => setValue("family_id", id, { shouldValidate: true })} disabled={isLoading || !!error}>
                <SelectTrigger id="machine-family"><SelectValue placeholder="Selecciona una familia" /></SelectTrigger>
                <SelectContent>
                  {archivedFamily && <SelectItem value={archivedFamily.id} disabled>{archivedFamily.label} · Archivada</SelectItem>}
                  {catalog.families.map(f => <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">El modelo estará disponible para productos de esta familia.</p>
              {editingMachine && familyId !== editingMachine.family_id && <p className="text-xs text-amber-700 dark:text-amber-400">Los productos ya vinculados conservarán este modelo. Revisa su compatibilidad después del cambio.</p>}
              {errors.family_id && <p className="text-xs text-destructive">{errors.family_id.message}</p>}
              {error && <p role="alert" className="text-sm text-destructive">No se pudo cargar el catálogo.</p>}
            </div>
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
