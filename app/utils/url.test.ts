import { describe, expect, it } from 'vitest'
import { absoluteSiteUrl, contentSlug, entryPath, storyName, withBasePath } from './url'

describe('reading links', () => {
  it('reuses the prerendered payload when the static host appends a slash', () => {
    expect(contentSlug(['code', 'vue', '01-js-from-zero', ''])).toBe('code/vue/01-js-from-zero')
    expect(contentSlug('my-article/')).toBe('my-article')
  })

  it('matches direct and in-app paths for the same note', () => {
    const path = '/notes/數學/代數'
    const direct = encodeURI(path) + '/'
    expect(entryPath(direct)).toBe(path)
    expect(storyName(direct)).toBe(storyName(path))
  })

  it('preserves literal percent signs', () => {
    expect(entryPath('/notes/100%/')).toBe('/notes/100%')
  })
})

describe('withBasePath', () => {
  it('keeps root deployments at the domain root', () => {
    expect(withBasePath('/', '/search-catalog.json')).toBe('/search-catalog.json')
  })

  it('keeps project deployments under their configured base', () => {
    expect(withBasePath('/blog/', '/search-catalog.json')).toBe('/blog/search-catalog.json')
    expect(withBasePath('/blog', 'favicon.png')).toBe('/blog/favicon.png')
  })
})

describe('absoluteSiteUrl', () => {
  it('joins a canonical site URL without duplicate slashes', () => {
    expect(absoluteSiteUrl('https://example.com/', '/og-image.png')).toBe('https://example.com/og-image.png')
  })
})
