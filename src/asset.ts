/** Resolve a public file against the page URL so the build works from a subfolder. */
export function assetUrl(path: string): string {
  return new URL(path.replace(/^\//, ""), document.baseURI).href;
}
