import coverFallback from "@pkka/theme/cover-fallback.png";

export function remoteCoverImageSrc(imageUrl?: string) {
  return imageUrl?.startsWith("http") ? imageUrl : null;
}

export function cardCoverImageSrc(imageUrl?: string) {
  return remoteCoverImageSrc(imageUrl) ?? coverFallback.src;
}
