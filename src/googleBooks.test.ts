import { afterEach, describe, expect, it, vi } from 'vitest'
import { searchBooks, SearchOfflineError } from './googleBooks'

const respond = (body: unknown, status = 200) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))

afterEach(() => vi.unstubAllGlobals())

describe('searchBooks', () => {
  it('maps a result and makes its image addresses secure, without the page curl', async () => {
    respond({
      items: [
        {
          id: 'x1',
          volumeInfo: {
            title: 'Personas desconocidas',
            authors: ['John Katzenbach', 'Someone Else'],
            pageCount: 449,
            imageLinks: {
              smallThumbnail: 'http://books.google.com/books/content?id=x1&img=1&zoom=5&edge=curl&source=gbs_api',
              thumbnail: 'http://books.google.com/books/content?id=x1&img=1&zoom=1&edge=curl&source=gbs_api',
            },
          },
        },
      ],
    })
    expect(await searchBooks('personas')).toEqual([
      {
        id: 'x1',
        title: 'Personas desconocidas',
        author: 'John Katzenbach, Someone Else',
        totalPages: 449,
        thumb: 'https://books.google.com/books/content?id=x1&img=1&zoom=5&source=gbs_api',
        cover: 'https://books.google.com/books/content?id=x1&img=1&zoom=1&source=gbs_api',
      },
    ])
  })

  it('copes with missing fields and leaves out untitled results', async () => {
    respond({ items: [{ id: 'a', volumeInfo: { title: 'Bare' } }, { id: 'b', volumeInfo: {} }, { id: 'c' }] })
    expect(await searchBooks('bare')).toEqual([
      { id: 'a', title: 'Bare', author: '', totalPages: 0, thumb: undefined, cover: undefined },
    ])
  })

  it('returns an empty list when nothing is found', async () => {
    respond({})
    expect(await searchBooks('zzz')).toEqual([])
  })

  it('sends the query to the Google Books API', async () => {
    respond({})
    await searchBooks('dune herbert')
    const url = new URL(String(vi.mocked(fetch).mock.calls[0][0]))
    expect(url.origin + url.pathname).toBe('https://www.googleapis.com/books/v1/volumes')
    expect(url.searchParams.get('q')).toBe('dune herbert')
  })

  it('tells a network failure apart from a refused request', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(searchBooks('x')).rejects.toBeInstanceOf(SearchOfflineError)
    respond({ error: {} }, 403)
    await expect(searchBooks('x')).rejects.not.toBeInstanceOf(SearchOfflineError)
  })
})
