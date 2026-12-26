/** Old path that redirects to a published page, if the page moved. */
export function createRedirects(existingPath) {
  // do not redirect root
  if (existingPath === '/') {
    return undefined;
  }
  // SignServer (legacy) docs moved from /docs/signing/* to /docs/signserver/*.
  // For each new /docs/signserver/* route, register its old /docs/signing/* path
  // as a redirect source — EXCEPT 'introduction', whose old path is now the live
  // native signing landing page (a redirect there would collide and be wrong).
  if (existingPath.startsWith('/docs/signserver/')) {
    const oldPath = existingPath.replace('/docs/signserver/', '/docs/signing/');
    if (oldPath === '/docs/signing/introduction') {
      return undefined;
    }
    return oldPath;
  }
  if (existingPath.startsWith('/docs/signing/document-signing/')) {
    return existingPath.replace('/document-signing/', '/content-signing/');
  }
  if (existingPath.endsWith('/')) {
    // remove the trailing slash and redirect
    return existingPath.slice(0, -1);
  }
  return undefined; // Return a falsy value: no redirect created
}
