import { readSheet } from 'read-excel-file/universal'
import { describe, expect, it } from 'vitest'
import { buildBackup, parseBackup } from './backup'
import { buildExcel } from './exportExcel'
import { genreFromCategories } from './googleBooks'
import { dictionaries, type Lang } from './i18n'
import { genreFromName, mergeImport, rowsToBooks, type Cell } from './importExcel'
import {
  cleanGoal,
  cleanProfile,
  FICTION_GENRES,
  isGenre,
  MAX_GOAL,
  NONFICTION_GENRES,
  type Genre,
} from './profile'
import type { Book } from './storage'

const ALL_GENRES: Genre[] = [...FICTION_GENRES, ...NONFICTION_GENRES]

const book = (over: Partial<Book> = {}): Book => ({
  id: 'a',
  title: 'Dune',
  author: 'Frank Herbert',
  totalPages: 600,
  pagesRead: 100,
  updatedAt: '2026-01-01T10:00:00.000Z',
  ...over,
})

describe('isGenre', () => {
  it('accepts every known genre key and nothing else', () => {
    for (const genre of ALL_GENRES) expect(isGenre(genre)).toBe(true)
    for (const value of ['', 'Fantasy', 'fantasía', 'nonsense', 'none', 'erased', null, undefined, 5, {}, ['fantasy']]) {
      expect(isGenre(value)).toBe(false)
    }
  })
})

describe('cleanGoal', () => {
  it('keeps a whole number from 1 to the maximum', () => {
    expect(cleanGoal(1, 999)).toBe(1)
    expect(cleanGoal(12, 999)).toBe(12)
    expect(cleanGoal(999, 999)).toBe(999)
  })

  it('rounds', () => {
    expect(cleanGoal(5.4, 999)).toBe(5)
    expect(cleanGoal(5.5, 999)).toBe(6)
    expect(cleanGoal(0.5, 999)).toBe(1)
  })

  it('caps at the maximum', () => {
    expect(cleanGoal(1000, 999)).toBe(999)
    expect(cleanGoal(1e9, 999)).toBe(999)
    expect(cleanGoal(Infinity, 999)).toBeUndefined()
  })

  it('anything else is no goal', () => {
    for (const value of [0, 0.4, -3, NaN, -Infinity, '5', '', null, undefined, true, {}, [], [5]]) {
      expect(cleanGoal(value, 999), String(value)).toBeUndefined()
    }
  })
})

describe('cleanProfile goals', () => {
  it('always has a goals object', () => {
    expect(cleanProfile(undefined).goals).toEqual({})
    expect(cleanProfile(null).goals).toEqual({})
    expect(cleanProfile({}).goals).toEqual({})
    expect(cleanProfile({ goals: null }).goals).toEqual({})
    expect(cleanProfile({ goals: 5 }).goals).toEqual({})
    expect(cleanProfile({ goals: 'x' }).goals).toEqual({})
    expect(cleanProfile({ name: 'Ana', genres: ['fantasy'], authors: [] })).toEqual({
      name: 'Ana',
      genres: ['fantasy'],
      authors: [],
      goals: {},
    })
  })

  it('keeps valid goals', () => {
    expect(cleanProfile({ goals: { booksPerYear: 24, pagesPerDay: 30 } }).goals).toEqual({
      booksPerYear: 24,
      pagesPerDay: 30,
    })
  })

  it('drops an invalid or missing field without a key', () => {
    const goals = cleanProfile({ goals: { booksPerYear: 12, pagesPerDay: 'many' } }).goals
    expect(goals).toEqual({ booksPerYear: 12 })
    expect('pagesPerDay' in goals).toBe(false)
    const none = cleanProfile({ goals: { booksPerYear: 0, pagesPerDay: -1 } }).goals
    expect(Object.keys(none)).toEqual([])
    const other = cleanProfile({ goals: { pagesPerDay: 20 } }).goals
    expect('booksPerYear' in other).toBe(false)
  })

  it('rounds and caps each goal with its own maximum', () => {
    expect(MAX_GOAL).toEqual({ booksPerYear: 999, pagesPerDay: 9999 })
    expect(cleanProfile({ goals: { booksPerYear: 1500, pagesPerDay: 1500 } }).goals).toEqual({
      booksPerYear: 999,
      pagesPerDay: 1500,
    })
    expect(cleanProfile({ goals: { booksPerYear: 12.6, pagesPerDay: 20000 } }).goals).toEqual({
      booksPerYear: 13,
      pagesPerDay: 9999,
    })
  })

  it('ignores unknown goal fields', () => {
    expect(cleanProfile({ goals: { booksPerYear: 3, minutesPerDay: 40 } }).goals).toEqual({ booksPerYear: 3 })
  })
})

describe('backup with genres and goals', () => {
  const profile = {
    name: 'Ana',
    genres: ['fantasy' as const],
    authors: [],
    goals: { booksPerYear: 20, pagesPerDay: 30 },
  }
  const settings = { theme: 'blue' as const, language: 'es' as const }
  const now = new Date('2026-03-01T12:00:00.000Z')

  it('restores book genres and the profile goals', () => {
    const books = [book({ genre: 'scienceFiction' }), book({ id: 'b', title: 'Emma' })]
    const backup = buildBackup({ books, log: [], profile, settings }, '0.6.0', now)
    const parsed = parseBackup(JSON.stringify(backup))!
    expect(parsed).toEqual(backup)
    expect(parsed.books[0].genre).toBe('scienceFiction')
    expect('genre' in parsed.books[1]).toBe(false)
    expect(parsed.profile.goals).toEqual({ booksPerYear: 20, pagesPerDay: 30 })
  })

  it('drops an unknown genre and keeps the book', () => {
    const text = JSON.stringify({
      app: 'book-seeker',
      format: 1,
      books: [
        { id: 'a', title: 'Dune', totalPages: 100, pagesRead: 10, genre: 'steampunk' },
        { id: 'b', title: 'Emma', totalPages: 100, pagesRead: 10, genre: 7 },
        { id: 'c', title: 'It', totalPages: 100, pagesRead: 10, genre: 'horror' },
      ],
    })
    const parsed = parseBackup(text)!
    expect(parsed.books.map((b) => b.id)).toEqual(['a', 'b', 'c'])
    expect('genre' in parsed.books[0]).toBe(false)
    expect('genre' in parsed.books[1]).toBe(false)
    expect(parsed.books[2].genre).toBe('horror')
  })

  it('still reads an older file without genres or goals', () => {
    const text = JSON.stringify({
      app: 'book-seeker',
      format: 1,
      books: [{ id: 'a', title: 'Dune', author: 'FH', totalPages: 100, pagesRead: 10, updatedAt: '2026-01-01T10:00:00.000Z' }],
      log: [],
      profile: { name: 'Ana', genres: ['fantasy'], authors: ['FH'] },
      settings: {},
    })
    const parsed = parseBackup(text)!
    expect(parsed.profile).toEqual({ name: 'Ana', genres: ['fantasy'], authors: ['FH'], goals: {} })
    expect('genre' in parsed.books[0]).toBe(false)
  })

  it('cleans invalid goals in a file', () => {
    const text = JSON.stringify({
      app: 'book-seeker',
      format: 1,
      books: [],
      profile: { goals: { booksPerYear: 'ten', pagesPerDay: 25.4 } },
    })
    expect(parseBackup(text)!.profile.goals).toEqual({ pagesPerDay: 25 })
  })
})

describe('genreFromCategories', () => {
  it('a bare Fiction matches nothing', () => {
    expect(genreFromCategories(['Fiction'])).toBeUndefined()
  })

  it('is undefined without categories or with unrelated ones', () => {
    expect(genreFromCategories(undefined)).toBeUndefined()
    expect(genreFromCategories([])).toBeUndefined()
    expect(genreFromCategories(['Body, Mind & Spirit'])).toBeUndefined()
    expect(genreFromCategories([''])).toBeUndefined()
  })

  it('Science Fiction is scienceFiction, not science', () => {
    expect(genreFromCategories(['Science Fiction'])).toBe('scienceFiction')
    expect(genreFromCategories(['Fiction / Science Fiction / General'])).toBe('scienceFiction')
    expect(genreFromCategories(['Fiction', 'Science Fiction'])).toBe('scienceFiction')
    expect(genreFromCategories(['Science'])).toBe('science')
  })

  it('maps the other examples', () => {
    expect(genreFromCategories(['Biography & Autobiography'])).toBe('biography')
    expect(genreFromCategories(['True Crime'])).toBe('trueCrime')
    expect(genreFromCategories(['Juvenile Fiction'])).toBe('childrens')
    expect(genreFromCategories(['Juvenile Nonfiction'])).toBe('childrens')
    expect(genreFromCategories(['Young Adult Fiction'])).toBe('youngAdult')
    expect(genreFromCategories(['Comics & Graphic Novels'])).toBe('graphicNovels')
    expect(genreFromCategories(['Self-Help'])).toBe('selfHelp')
    expect(genreFromCategories(['Historical Fiction'])).toBe('historicalFiction')
    expect(genreFromCategories(['History'])).toBe('history')
    expect(genreFromCategories(['Fiction / Fantasy / General'])).toBe('fantasy')
    expect(genreFromCategories(['Fiction / Thrillers / Suspense'])).toBe('thriller')
    expect(genreFromCategories(['Mystery & Detective'])).toBe('mystery')
    expect(genreFromCategories(['Fiction', 'Horror'])).toBe('horror')
    expect(genreFromCategories(['Business & Economics'])).toBe('business')
    expect(genreFromCategories(['Health & Fitness'])).toBe('health')
    expect(genreFromCategories(['Poetry'])).toBe('poetry')
    expect(genreFromCategories(['Philosophy'])).toBe('philosophy')
    expect(genreFromCategories(['Travel'])).toBe('travel')
    expect(genreFromCategories(['Religion'])).toBe('religion')
  })

  it('Social Science and Political Science are not the Science genre', () => {
    expect(genreFromCategories(['Social Science'])).toBeUndefined()
    expect(genreFromCategories(['Political Science'])).toBeUndefined()
    expect(genreFromCategories(['Science'])).toBe('science')
    expect(genreFromCategories(['Science Fiction'])).toBe('scienceFiction')
  })

  it('ignores case', () => {
    expect(genreFromCategories(['SCIENCE FICTION'])).toBe('scienceFiction')
    expect(genreFromCategories(['true crime'])).toBe('trueCrime')
  })
})

describe('genreFromName', () => {
  it('matches every genre name in English and Spanish', () => {
    for (const lang of ['en', 'es'] as Lang[]) {
      for (const genre of ALL_GENRES) {
        expect(genreFromName(dictionaries[lang].genres[genre]), `${lang} ${genre}`).toBe(genre)
      }
    }
  })

  it('ignores case, accents and surrounding spaces', () => {
    expect(genreFromName('FANTASÍA')).toBe('fantasy')
    expect(genreFromName('fantasia')).toBe('fantasy')
    expect(genreFromName('  Science fiction ')).toBe('scienceFiction')
    expect(genreFromName('ciencia FICCION')).toBe('scienceFiction')
    expect(genreFromName('ciencia')).toBe('science')
    expect(genreFromName("children's")).toBe('childrens')
    expect(genreFromName('filosofia')).toBe('philosophy')
  })

  it('is undefined for any other cell', () => {
    for (const cell of ['', '  ', 'Nonsense', 'fiction', 'Ciencia ficcion y mas', 'fantasy!', 12, null, undefined, true]) {
      expect(genreFromName(cell), String(cell)).toBeUndefined()
    }
  })
})

describe('rowsToBooks with a genre column', () => {
  it('reads a Género column', () => {
    const rows: Cell[][] = [
      ['Título', 'Autor', 'Páginas totales', 'Páginas leídas', 'Género'],
      ['Dune', 'Frank Herbert', 600, 100, 'Ciencia ficción'],
      ['Emma', 'Jane Austen', 400, 0, 'Clásicos'],
    ]
    const books = rowsToBooks(rows)
    expect(books.map((b) => b.genre)).toEqual(['scienceFiction', 'classics'])
    expect(books[0]).toEqual({
      title: 'Dune',
      author: 'Frank Herbert',
      totalPages: 600,
      pagesRead: 100,
      genre: 'scienceFiction',
    })
  })

  it('reads a Genre column anywhere, with English names', () => {
    const rows: Cell[][] = [
      ['Genre', 'Pages read', 'Title', 'Total pages', 'Author'],
      ['Horror', 5, 'It', 1100, 'Stephen King'],
    ]
    expect(rowsToBooks(rows)).toEqual([
      { title: 'It', author: 'Stephen King', totalPages: 1100, pagesRead: 5, genre: 'horror' },
    ])
  })

  it('gives a row a genre key only when the cell names a known genre', () => {
    const rows: Cell[][] = [
      ['Title', 'Author', 'Total pages', 'Pages read', 'Genre'],
      ['A', '', 10, 1, 'Not a genre'],
      ['B', '', 10, 1, null],
      ['C', '', 10, 1, ''],
      ['D', '', 10, 1, 42],
      ['E', '', 10, 1, 'poetry'],
    ]
    const books = rowsToBooks(rows)
    expect(books.map((b) => 'genre' in b)).toEqual([false, false, false, false, true])
    expect(books[4].genre).toBe('poetry')
  })

  it('has no genre key without a genre column or header', () => {
    const withHeader = rowsToBooks([
      ['Title', 'Author', 'Total pages', 'Pages read'],
      ['Dune', 'FH', 600, 100],
    ])
    expect('genre' in withHeader[0]).toBe(false)
    const noHeader = rowsToBooks([['Dune', 'FH', 600, 100, 'Fantasy']])
    expect(noHeader).toHaveLength(1)
    expect('genre' in noHeader[0]).toBe(false)
  })

  it('does not take the genre column for another field', () => {
    const rows: Cell[][] = [
      ['Title', 'Genre', 'Author', 'Total pages', 'Pages read'],
      ['Dune', 'Fantasy', 'Frank Herbert', 600, 100],
    ]
    expect(rowsToBooks(rows)).toEqual([
      { title: 'Dune', author: 'Frank Herbert', totalPages: 600, pagesRead: 100, genre: 'fantasy' },
    ])
  })
})

describe('mergeImport and genres', () => {
  const row = { title: 'Dune', author: 'Frank Herbert', totalPages: 600, pagesRead: 250 }

  it('keeps the stored genre when the row has none', () => {
    const { next } = mergeImport([book({ genre: 'scienceFiction' })], [row])
    expect(next[0]).toMatchObject({ pagesRead: 250, genre: 'scienceFiction' })
  })

  it('replaces the stored genre when the row has one', () => {
    const { next } = mergeImport([book({ genre: 'scienceFiction' })], [{ ...row, genre: 'classics' }])
    expect(next[0].genre).toBe('classics')
  })

  it('gives a stored book without genre the row genre', () => {
    const { next } = mergeImport([book()], [{ ...row, genre: 'fantasy' }])
    expect(next[0].genre).toBe('fantasy')
  })

  it('adds a new book with the genre of its row, or none', () => {
    const { next, added } = mergeImport(
      [],
      [
        { ...row, genre: 'fantasy' },
        { title: 'Emma', author: 'Jane Austen', totalPages: 400, pagesRead: 0 },
      ],
    )
    expect(added).toBe(2)
    expect(next[0].genre).toBe('fantasy')
    expect('genre' in next[1]).toBe(false)
  })

  it('works end to end from a sheet with an empty genre cell', () => {
    const rows: Cell[][] = [
      ['Title', 'Author', 'Total pages', 'Pages read', 'Genre'],
      ['Dune', 'Frank Herbert', 600, 250, null],
    ]
    const { next } = mergeImport([book({ genre: 'fantasy' })], rowsToBooks(rows))
    expect(next[0].genre).toBe('fantasy')
  })
})

describe('buildExcel with genres', () => {
  const books = [
    book({ genre: 'fantasy' }),
    book({ id: 'b', title: 'Sin género', author: '', totalPages: 80, pagesRead: 80 }),
    book({ id: 'c', title: 'Cosmos', author: 'Carl Sagan', genre: 'scienceFiction' }),
    book({ id: 'd', title: 'Yo', author: 'Ana', genre: 'biography' }),
  ]
  const headerSets: [Lang, [string, string, string, string, string]][] = [
    ['es', ['Título', 'Autor', 'Páginas totales', 'Páginas leídas', 'Género']],
    ['en', ['Title', 'Author', 'Total pages', 'Pages read', 'Genre']],
  ]

  for (const [lang, headers] of headerSets) {
    it(`writes a fifth column of genre names and reads it back (${lang})`, async () => {
      const names = dictionaries[lang].genres
      const blob = await buildExcel(books, headers, (genre) => names[genre])
      const rows: Cell[][] = await readSheet(blob)
      expect(rows[0]).toEqual(headers)
      expect(rows[1][4]).toBe(names.fantasy)
      expect(rows[2][4] ?? null).toBeNull()
      expect(rows[3][4]).toBe(names.scienceFiction)
      expect(rows[4][4]).toBe(names.biography)

      const imported = rowsToBooks(rows)
      expect(imported.map((b) => b.genre)).toEqual(['fantasy', undefined, 'scienceFiction', 'biography'])
      expect('genre' in imported[1]).toBe(false)
      expect(imported.map((b) => b.title)).toEqual(books.map((b) => b.title))
    })
  }

  it('round-trips every genre in both languages', async () => {
    for (const [lang, headers] of headerSets) {
      const all = ALL_GENRES.map((genre) => book({ id: genre, title: genre, genre }))
      const blob = await buildExcel(all, headers, (genre) => dictionaries[lang].genres[genre])
      const imported = rowsToBooks(await readSheet(blob))
      expect(imported.map((b) => b.genre), lang).toEqual(ALL_GENRES)
    }
  })

  it('an export imported over the same books changes nothing', async () => {
    const [lang, headers] = headerSets[0]
    const blob = await buildExcel(books, headers, (genre) => dictionaries[lang].genres[genre])
    const { next, added, updated } = mergeImport(books, rowsToBooks(await readSheet(blob)))
    expect([added, updated]).toEqual([0, 4])
    expect(next.map((b) => b.genre)).toEqual(books.map((b) => b.genre))
  })
})
