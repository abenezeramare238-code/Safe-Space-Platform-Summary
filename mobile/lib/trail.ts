/** The pages she visited, so that Back returns to the previous one. Kept in memory only, and emptied by Exit. */
let pages: string[] = ['/home'];

export function visit(path: string): void {
  if (path === '/home') pages = ['/home'];
  else if (pages.at(-1) !== path) pages = [...pages, path].slice(-20);
}

/** Leaves the current page and returns the one before it. */
export function previous(): string {
  if (pages.length > 1) pages = pages.slice(0, -1);
  return pages.at(-1) ?? '/home';
}

export const forget = () => { pages = ['/home']; };
