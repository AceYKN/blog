import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { photos } from './photos'

describe('cover photography', () => {
  it('rotates at least 30 distinct photographs across three subjects', () => {
    expect(photos.length).toBeGreaterThanOrEqual(30)
    expect(new Set(photos.map((photo) => photo.source)).size).toBe(photos.length)
    expect(new Set(photos.map((photo) => photo.file)).size).toBe(photos.length)
    for (const category of ['自然', '城市', '地標']) {
      expect(photos.filter((photo) => photo.category === category).length).toBeGreaterThanOrEqual(10)
    }
  })

  it('includes a credit, alternative text and both local sizes for every photograph', () => {
    for (const photo of photos) {
      expect(photo.author.trim()).toBeTruthy()
      expect(photo.alt.trim()).toBeTruthy()
      expect(new URL(photo.source).protocol).toBe('https:')
      for (const width of [800, 1600]) {
        const file = `public/photos/${photo.file}-${width}.webp`
        expect(existsSync(file), file).toBe(true)
      }
    }
  })
})
