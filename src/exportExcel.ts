import type { Book } from './storage'

/**
 * Builds an .xlsx file of the books: one header row, then one row per book
 * with title, author, total pages and pages read. The headers must be ones the
 * import recognizes (see importExcel.ts), so the file can be imported back.
 */
export async function buildExcel(
  books: Book[],
  headers: [title: string, author: string, totalPages: string, pagesRead: string],
): Promise<Blob> {
  // Loaded on demand so the writer is not part of the initial bundle. The
  // single-thread build needs no web worker; a book list is small.
  const { default: writeExcelFile } = await import('write-excel-file/universal-single-thread')
  const rows = [
    headers.map((value) => ({ value, fontWeight: 'bold' as const })),
    ...books.map((book) => [book.title, book.author, book.totalPages, book.pagesRead]),
  ]
  return writeExcelFile(rows).toBlob()
}
