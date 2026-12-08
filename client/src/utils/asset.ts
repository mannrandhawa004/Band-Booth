const isFilePreview =
  typeof window !== "undefined" && window.location.protocol === "file:";

/**
 * Resolve a public asset from the site root.
 *
 * When the production build is opened directly from disk, a root-relative
 * path like `/images/photo.jpg` points at the filesystem root. Keep those
 * paths relative to the build folder in that case so local previews work.
 */
export function asset(src: string) {
  if (!isFilePreview || !src.startsWith("/")) return src;
  return `.${src}`;
}
