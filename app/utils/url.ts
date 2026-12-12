export function withBasePath(baseURL: string, path: string) {
  const base = baseURL.endsWith('/') ? baseURL : `${baseURL}/`
  return `${base}${path.replace(/^\/+/, '')}`
}

export function absoluteSiteUrl(siteURL: string, path: string) {
  return `${siteURL.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}

// A static host may add a trailing slash. Keep the same prerendered data key.
export function contentSlug(slug: string | string[] | undefined) {
  return (Array.isArray(slug) ? slug.join('/') : slug || '').replace(/\/+$/, '')
}

export function entryPath(path: string) {
  let key = path.replace(/\/$/, '')
  try {
    key = decodeURI(key)
  } catch {
    /* Keep literal percent signs. */
  }
  return key
}

// Match the same entry across a directory and its reader, including encoded paths.
export function storyName(path: string) {
  return 'story-' + Array.from(entryPath(path), (ch) => ch.codePointAt(0)?.toString(36)).join('-')
}
