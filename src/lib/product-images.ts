export function getProductImages(product: { image_url?: string | null; image_urls?: string[] | null }): string[] {
  return [...new Set([product.image_url, ...(product.image_urls ?? [])].filter((url): url is string => !!url))];
}
