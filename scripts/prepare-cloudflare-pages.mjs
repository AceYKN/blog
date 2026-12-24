import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { collectContent } from './content-manifest.mjs'
import { normalizeBaseURL } from './pwa-config.mjs'

const outputDirectory = process.env.NUXT_OUTPUT_DIR || 'dist'
const aliasDirectory = resolve(outputDirectory, '__content_index')
if (relative(resolve(outputDirectory), aliasDirectory) !== '__content_index') throw new Error('Invalid generated alias directory')
await rm(aliasDirectory, { recursive: true, force: true })

// A root 404 prevents Pages from serving the homepage with status 200 for unknown URLs.
await rm(join(outputDirectory, '_redirects'), { force: true })

if (normalizeBaseURL(process.env.NUXT_APP_BASE_URL || '/') === '/') {
  await writeFile(
    join(outputDirectory, '404.html'),
    `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>找不到頁面 · AceYKN Blog</title>
<style>body{max-width:36rem;margin:15vh auto;padding:1rem;font:1.125rem/1.8 system-ui;color:#25342b;background:#f5f1e6}a{color:inherit}</style></head>
<body><main><h1>找不到頁面</h1><p>這個網址可能已經變更，或是頁面已移除。</p><a href="/">回首頁</a> · <a href="/articles/">全部文章</a> · <a href="/library/">課程筆記</a></main></body></html>`
  )
  const documents = collectContent()
  const urls = new Set(documents.map((document) => document.url))
  const rules = []
  const encodePath = (path) => path.split('/').map(encodeURIComponent).join('/')
  for (const { url } of documents.filter((document) => document.url.endsWith('/index'))) {
    // A proxy target ending in /index or .html would itself be normalized,
    // causing Pages to reject the rule as a redirect loop. Use a neutral alias.
    const target = `/__content_index${url}/page`
    const aliasFile = join(outputDirectory, `${target.slice(1)}.html`)
    await mkdir(dirname(aliasFile), { recursive: true })
    await copyFile(join(outputDirectory, url.slice(1), 'index.html'), aliasFile)
    const paths = [url, `${url}/`]
    const directory = url.slice(0, -'/index'.length)
    // Support old bookmarks and cached automatic /index -> / redirects, but
    // never mask a separately published article at the directory's URL.
    if (!urls.has(directory)) paths.push(directory, `${directory}/`)
    for (const path of paths) rules.push(`${encodePath(path)} ${encodePath(target)} 200`)
  }
  // Explicit 200 proxy rules precede Pages' automatic index normalization.
  // Each response retains the original article's canonical URL and payload.
  if (rules.length) await writeFile(join(outputDirectory, '_redirects'), `${rules.join('\n')}\n`)
}
