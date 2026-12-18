import type { Genre } from './profile'
import type { Book } from './storage'

/**
 * Builds an .xlsx file of the books: one header row, then one row per book
 * with title, author, total pages, pages read and genre. The headers must be
 * ones the import recognizes (see importExcel.ts), so the file can be imported
 * back. The genre is written by name, in the language of the headers; a book
 * without one gets an empty cell.
 */
export async function buildExcel(
  books: Book[],
  headers: [title: string, author: string, totalPages: string, pagesRead: string, genre: string],
  genreName: (genre: Genre) => string,
): Promise<Blob> {
  // Loaded on demand so the writer is not part of the initial bundle. The
  // single-thread build needs no web worker; a book list is small.
  const { default: writeExcelFile } = await import('write-excel-file/universal-single-thread')
  const rows = [
    headers.map((value) => ({ value, fontWeight: 'bold' as const })),
    ...books.map((book) => [
      book.title,
      book.author,
      book.totalPages,
      book.pagesRead,
      book.genre ? genreName(book.genre) : null,
    ]),
  ]
  return writeExcelFile(rows).toBlob()
}
