import { newestFirst, type PersonalEntry } from '~/utils/content'
export function useArticles() {
  return useAsyncData('published-articles', async () => {
    const [essays, tech] = await Promise.all([
      queryCollection('essays')
        .where('draft', '=', false)
        .select('id', 'path', 'stem', 'title', 'description', 'date', 'updated', 'tags')
        .all(),
      queryCollection('tech')
        .where('draft', '=', false)
        .select('id', 'path', 'stem', 'title', 'description', 'date', 'updated', 'tags')
        .all()
    ])
    return newestFirst([...essays, ...tech] as PersonalEntry[])
  })
}
