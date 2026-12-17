import type { Book } from './storage'

export const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max)

export const percent = (book: Book) =>
  book.totalPages > 0 ? (book.pagesRead / book.totalPages) * 100 : 0
