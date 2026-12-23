// ── Machine Schemas (Zod) ──
// Validation schemas for machine model forms

import { z } from "zod";

// ── Enums matching domain types ──
export const MachineCategoryEnum = z.enum([
  "macheteadora", "fumigadora", "cosechadora", "tractor", "motosierra",
  "bomba", "generador", "pulverizadora", "sembradora", "otro",
]);

// ── Machine Model Form ──
export const machineFormSchema = z.object({
  name: z.string().min(1, "Nombre requerido").max(150, "Máximo 150 caracteres"),
  brand: z.string().min(1, "Marca requerida").max(80, "Máximo 80 caracteres"),
  model: z.string().min(1, "Modelo requerido").max(80, "Máximo 80 caracteres"),
  category: MachineCategoryEnum,
  family_id: z.string().uuid("Selecciona una familia del catálogo"),
});
export type MachineFormValues = z.infer<typeof machineFormSchema>;
