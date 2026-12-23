import { useState } from "react";
import { ProductImage } from "@/components/ProductImage";
import { getProductImages } from "@/lib/product-images";

interface ProductImageGalleryProps {
  product: { name: string; image_url?: string | null; image_urls?: string[] | null };
}

export function ProductImageGallery({ product }: ProductImageGalleryProps) {
  const [selected, setSelected] = useState(0);
  const images = getProductImages(product);
  const current = Math.min(selected, Math.max(0, images.length - 1));
  return <div className="space-y-3">
    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border bg-muted/20">
      {images.length ? <img key={images[current]} src={images[current]} alt={`${product.name}, imagen ${current + 1}`} className="h-full w-full object-contain"/> :
        <ProductImage src={null} name={product.name} className="h-full w-full"/>}
    </div>
    {images.length > 1 && <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Imágenes del producto">
      {images.map((url, index) => <button key={url} type="button" aria-label={`Ver imagen ${index + 1}`} aria-pressed={current === index}
        onClick={() => setSelected(index)} className={"h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 bg-muted/20 " + (current === index ? "border-orange-500" : "border-border")}>
        <img src={url} alt="" className="h-full w-full object-contain"/>
      </button>)}
    </div>}
    {images.length > 1 && <p className="text-center text-xs text-muted-foreground">Imagen {current + 1} de {images.length}</p>}
  </div>;
}
