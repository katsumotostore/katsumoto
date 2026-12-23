import { useRef, useState } from "react";
import { ImagePlus, Loader2, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { storageService } from "@/services/storage.service";

interface ProductImageUploaderProps {
  value: string[];
  onChange: (urls: string[]) => void;
  onUploadingChange: (busy: boolean) => void;
}

export function ProductImageUploader({ value, onChange, onUploadingChange }: ProductImageUploaderProps) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const busy = progress !== null;

  const upload = async (files: FileList | File[]) => {
    if (busy) return;
    const selected = Array.from(files);
    if (!selected.length) return;
    const next = [...value];
    const failures: string[] = [];
    onUploadingChange(true);
    setErrors([]);
    setProgress("Preparando imágenes…");
    try {
      for (const [index, file] of selected.entries()) {
        setProgress(`Subiendo ${index + 1} de ${selected.length}…`);
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
          failures.push(`${file.name}: usa JPG, PNG o WebP de hasta 10 MB.`);
          continue;
        }
        try {
          next.push(await storageService.processAndUpload(file, 1600, 0.82));
        } catch {
          failures.push(`${file.name}: no se pudo subir. Inténtalo nuevamente.`);
        }
      }
      onChange(next);
      setErrors(failures);
    } finally {
      setProgress(null);
      onUploadingChange(false);
      if (input.current) input.current.value = "";
    }
  };

  const makePrimary = (index: number) => {
    const next = [...value];
    const [url] = next.splice(index, 1);
    next.unshift(url);
    onChange(next);
  };

  return <div className="space-y-3">
    {!!value.length && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {value.map((url, index) => <div key={url} className="overflow-hidden rounded-xl border bg-card">
        <div className="relative aspect-square bg-muted/30">
          <img src={url} alt={`Imagen del producto ${index + 1}`} className="h-full w-full object-contain"/>
          {index === 0 && <span className="absolute left-2 top-2 rounded-md bg-orange-600 px-2 py-1 text-xs font-medium text-white">Principal</span>}
        </div>
        <div className="flex items-center justify-between gap-1 p-2">
          {index > 0 ? <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => makePrimary(index)}><Star className="mr-1 h-3.5 w-3.5"/>Principal</Button> : <span className="px-2 text-xs text-muted-foreground">Portada</span>}
          <Button type="button" size="icon" variant="ghost" disabled={busy} aria-label={`Quitar imagen ${index + 1}`} onClick={() => onChange(value.filter((_, i) => i !== index))}><X className="h-4 w-4"/></Button>
        </div>
      </div>)}
    </div>}
    <div onDragOver={e => { e.preventDefault(); if (!busy) setDragging(true); }} onDragLeave={() => setDragging(false)}
      onDrop={e => { e.preventDefault(); setDragging(false); void upload(e.dataTransfer.files); }}
      className={"rounded-xl border-2 border-dashed p-5 text-center transition-colors " + (dragging ? "border-orange-500 bg-orange-50 dark:bg-orange-950/20" : "border-border bg-muted/20")}>
      {busy ? <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-orange-600"/> : <ImagePlus className="mx-auto mb-2 h-6 w-6 text-muted-foreground"/>}
      <p role="status" className="text-sm font-medium">{progress || "Arrastra una o varias imágenes aquí"}</p>
      <Button type="button" variant="outline" size="sm" className="mt-3" disabled={busy} onClick={() => input.current?.click()}>Seleccionar imágenes</Button>
      <p className="mt-2 text-xs text-muted-foreground">JPG, PNG o WebP · Hasta 10 MB por imagen</p>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" tabIndex={-1}
        onChange={e => { if (e.target.files) void upload(e.target.files); }}/>
    </div>
    {errors.length > 0 && <ul role="alert" className="space-y-1 text-xs text-destructive">{errors.map((error, i) => <li key={i}>{error}</li>)}</ul>}
  </div>;
}
