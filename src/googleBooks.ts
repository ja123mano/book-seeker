/** A book found on Google Books, reduced to what the app stores. */
export interface BookResult {
  id: string
  title: string
  author: string
  /** 0 when Google Books has no page count for this edition. */
  totalPages: number
  /** Small image for the result list. */
  thumb?: string
  /** Larger image stored on the book. Its URL always contains `zoom=1`. */
  cover?: string
}

/** Thrown when the search could not reach the network at all. */
export class SearchOfflineError extends Error {}

// Set at build time: .env.local in development, a GitHub Actions secret for
// deploys. The key is restricted to this site's address in Google Cloud.
const API_KEY = import.meta.env.VITE_GOOGLE_BOOKS_API_KEY as string | undefined

type Volume = {
  id: string
  volumeInfo?: {
    title?: string
    authors?: string[]
    pageCount?: number
    imageLinks?: { smallThumbnail?: string; thumbnail?: string }
  }
}

// The API returns http:// image links, which an https page refuses to load,
// and adds a page-curl effect to some covers.
const cleanImage = (url: string | undefined) =>
  url?.replace(/^http:/, 'https:').replace('&edge=curl', '')

export async function searchBooks(query: string): Promise<BookResult[]> {
  const params = new URLSearchParams({
    q: query,
    maxResults: '8',
    printType: 'books',
    fields: 'items(id,volumeInfo(title,authors,pageCount,imageLinks))',
  })
  if (API_KEY) params.set('key', API_KEY)

  let res: Response
  try {
    res = await fetch(`https://www.googleapis.com/books/v1/volumes?${params}`)
  } catch {
    throw new SearchOfflineError()
  }
  if (!res.ok) throw new Error(`Google Books answered ${res.status}`)

  const data = (await res.json()) as { items?: Volume[] }
  return (data.items ?? [])
    .filter((volume) => volume.volumeInfo?.title)
    .map((volume) => {
      const info = volume.volumeInfo!
      return {
        id: volume.id,
        title: info.title!,
        author: (info.authors ?? []).join(', '),
        totalPages: info.pageCount ?? 0,
        thumb: cleanImage(info.imageLinks?.smallThumbnail ?? info.imageLinks?.thumbnail),
        cover: cleanImage(info.imageLinks?.thumbnail),
      }
    })
}
