import { createContext, useContext } from 'react'
import type { Range } from './metrics'
import type { Genre } from './profile'

export const LANGS = ['en', 'es'] as const
export type Lang = (typeof LANGS)[number]

/** The phone's language when the app supports it, otherwise English. */
export function detectLang(): Lang {
  const code = navigator.language.slice(0, 2).toLowerCase()
  return code === 'es' ? 'es' : 'en'
}

const es = {
  langName: 'Español',
  homeTitle: 'Libros leídos',
  summary: (books: number, finished: number, pages: string) =>
    `${books} ${books === 1 ? 'libro' : 'libros'} · ${finished} ${finished === 1 ? 'terminado' : 'terminados'} · ${pages} páginas leídas`,
  empty: 'Aún no hay libros. Agrega el primero.',
  addBook: 'Agregar libro',
  openMenu: 'Abrir menú',
  menu: 'Menú',
  back: 'Volver',
  close: 'Cerrar',

  navProfile: 'Perfil',
  navMetrics: 'Métricas',
  navImport: 'Importar Excel',
  navTrash: (count: number) => `Papelera (${count})`,
  navSettings: 'Ajustes',
  navHelp: 'Ayuda',
  navAbout: 'Acerca de',

  edit: 'Editar',
  finished: 'Terminado',
  pagesLeft: (n: number) => (n === 1 ? 'Falta 1 página' : `Faltan ${n} páginas`),
  currentPage: 'Página actual',

  newBook: 'Nuevo libro',
  editBook: 'Editar libro',
  fieldTitle: 'Título',
  fieldAuthor: 'Autor',
  fieldTotalPages: 'Páginas totales',
  fieldPagesRead: 'Páginas leídas',
  delete: 'Eliminar',
  cancel: 'Cancelar',
  save: 'Guardar',
  searchGoogleBooks: 'Buscar en Google Books',
  searching: 'Buscando…',
  searchHintNew: 'Busca por título y autor. Al elegir un resultado se llenan los datos y la portada.',
  searchHintEdit: 'Busca por título y autor. Al elegir un resultado se usa su portada.',
  searchNoResults: 'No se encontraron libros.',
  searchOffline: 'Sin conexión. La búsqueda necesita internet.',
  searchFailed: 'La búsqueda falló. Inténtalo más tarde.',
  pagesShort: (n: number) => `${n} págs.`,
  coverAlt: 'Portada',
  removeCover: 'Quitar portada',

  movedToTrash: 'Libro movido a la papelera.',
  importUnreadable: 'No se pudo leer el archivo. Debe ser un Excel .xlsx.',
  importEmpty: 'No se encontraron libros en el archivo.',
  importSummary: (added: number, updated: number) =>
    `${added} ${added === 1 ? 'nuevo' : 'nuevos'}, ${updated} ${updated === 1 ? 'actualizado' : 'actualizados'}`,
  importConfirm: (total: number, summary: string) =>
    `El archivo tiene ${total} ${total === 1 ? 'libro' : 'libros'} (${summary}). ¿Importar?`,
  importDone: (summary: string) => `Importación lista: ${summary}.`,

  trashTitle: 'Papelera',
  trashEmpty: 'No hay libros eliminados.',
  pagesOf: (read: number, total: number) => `${read} / ${total} páginas`,
  restore: 'Restaurar',
  erase: 'Borrar',
  eraseAria: (title: string) => `Borrar definitivamente ${title}`,
  eraseConfirm: (title: string) => `¿Borrar "${title}" para siempre? No se puede deshacer.`,
  emptyTrash: 'Vaciar papelera',
  emptyTrashConfirm: '¿Vaciar la papelera? No se puede deshacer.',

  settingsTitle: 'Ajustes',
  language: 'Idioma',
  theme: 'Tema',
  fontSize: 'Tamaño de letra',
  themeNames: {
    auto: 'Automático',
    light: 'Claro',
    dark: 'Oscuro',
    orange: 'Naranja',
    blue: 'Azul',
    green: 'Verde',
  },
  themeAutoHint: 'Automático sigue el modo claro u oscuro del teléfono.',
  fontNames: { small: 'Pequeña', medium: 'Mediana', large: 'Grande' },

  helpTitle: 'Ayuda',
  faq: [
    {
      question: 'Cómo usar la app',
      steps: [
        'Toca el botón + para agregar un libro. Escribe el título y toca "Buscar en Google Books" para llenar el autor, las páginas y la portada. También puedes escribir los datos a mano.',
        'Cuando leas, escribe tu página actual en la tarjeta del libro, o toca +1, +10 o +25.',
        'La barra muestra tu avance. Al llegar a la última página, el libro queda como "Terminado".',
        'Toca "Editar" para corregir los datos de un libro o eliminarlo.',
        'Un libro eliminado va a la papelera. Ábrela desde el menú para restaurarlo o borrarlo para siempre.',
        'Para traer libros desde una hoja de cálculo, abre el menú y toca "Importar Excel". El archivo debe ser .xlsx.',
        'Métricas muestra tus libros terminados, tus páginas leídas y una gráfica de páginas por día, semana, mes o año.',
        'En Ajustes puedes cambiar el idioma, el tema y el tamaño de letra.',
      ],
    },
    {
      question: '¿Dónde se guardan mis datos?',
      steps: [
        'Solo en este teléfono, dentro del navegador. No hay cuenta ni servidor.',
        'Si borras los datos del sitio en el navegador, o cambias de teléfono, los libros se pierden. Aún no hay copia de seguridad.',
      ],
    },
    {
      question: '¿Cómo instalo la app en mi teléfono?',
      steps: [
        'iPhone: abre la página en Safari, toca Compartir y luego "Agregar a inicio".',
        'Android: abre la página en Chrome, toca el menú y luego "Instalar app" o "Agregar a la pantalla principal".',
      ],
    },
  ],

  profileTitle: 'Perfil',
  profileName: 'Nombre o apodo',
  favoriteGenres: (count: number, max: number) => `Géneros favoritos (${count} de ${max})`,
  fiction: 'Ficción',
  nonfiction: 'No ficción',
  favoriteAuthors: (count: number, max: number) => `Autores favoritos (${count} de ${max})`,
  authorName: 'Nombre del autor',
  add: 'Agregar',
  removeAuthor: (name: string) => `Quitar a ${name}`,
  genres: {
    romance: 'Romance',
    mystery: 'Misterio',
    thriller: 'Thriller y suspenso',
    fantasy: 'Fantasía',
    scienceFiction: 'Ciencia ficción',
    historicalFiction: 'Ficción histórica',
    horror: 'Terror',
    literaryFiction: 'Ficción literaria',
    youngAdult: 'Juvenil',
    graphicNovels: 'Novela gráfica y cómics',
    adventure: 'Aventura',
    classics: 'Clásicos',
    poetry: 'Poesía',
    childrens: 'Infantil',
    biography: 'Biografía y memorias',
    selfHelp: 'Autoayuda',
    history: 'Historia',
    trueCrime: 'Crímenes reales',
    science: 'Ciencia',
    religion: 'Religión y espiritualidad',
    business: 'Negocios',
    health: 'Salud y bienestar',
    travel: 'Viajes',
    philosophy: 'Filosofía',
  } satisfies Record<Genre, string> as Record<Genre, string>,

  metricsTitle: 'Métricas',
  booksRead: 'Libros leídos',
  totalPagesRead: 'Páginas leídas',
  pagesOverTime: 'Páginas leídas por periodo',
  rangeNames: { day: 'Día', week: 'Semana', month: 'Mes', year: 'Año', max: 'Máx.' } satisfies Record<
    Range,
    string
  > as Record<Range, string>,
  rangeTitles: {
    day: 'Hoy',
    week: 'Últimos 7 días',
    month: 'Últimos 30 días',
    year: 'Últimos 12 meses',
    max: 'Desde el inicio',
  } satisfies Record<Range, string> as Record<Range, string>,
  pagesCount: (n: number, formatted: string) =>
    Math.abs(n) === 1 ? `${formatted} página` : `${formatted} páginas`,
  noPagesInRange: 'No hay páginas registradas en este periodo.',
  viewTable: 'Ver como tabla',
  tablePeriod: 'Periodo',
  tablePages: 'Páginas',

  aboutTitle: 'Acerca de',
  aboutDescription: 'Lleva el registro de tus libros y de las páginas que has leído.',
  version: 'Versión',
}

export type Dictionary = typeof es

const en: Dictionary = {
  langName: 'English',
  homeTitle: 'My books',
  summary: (books, finished, pages) =>
    `${books} ${books === 1 ? 'book' : 'books'} · ${finished} finished · ${pages} pages read`,
  empty: 'No books yet. Add your first one.',
  addBook: 'Add book',
  openMenu: 'Open menu',
  menu: 'Menu',
  back: 'Back',
  close: 'Close',

  navProfile: 'Profile',
  navMetrics: 'Metrics',
  navImport: 'Import Excel',
  navTrash: (count) => `Trash (${count})`,
  navSettings: 'Settings',
  navHelp: 'Help',
  navAbout: 'About',

  edit: 'Edit',
  finished: 'Finished',
  pagesLeft: (n) => (n === 1 ? '1 page left' : `${n} pages left`),
  currentPage: 'Current page',

  newBook: 'New book',
  editBook: 'Edit book',
  fieldTitle: 'Title',
  fieldAuthor: 'Author',
  fieldTotalPages: 'Total pages',
  fieldPagesRead: 'Pages read',
  delete: 'Delete',
  cancel: 'Cancel',
  save: 'Save',
  searchGoogleBooks: 'Search Google Books',
  searching: 'Searching…',
  searchHintNew: 'Searches by title and author. Picking a result fills in the details and the cover.',
  searchHintEdit: 'Searches by title and author. Picking a result uses its cover.',
  searchNoResults: 'No books were found.',
  searchOffline: 'No connection. Search needs the internet.',
  searchFailed: 'The search failed. Try again later.',
  pagesShort: (n) => `${n} pages`,
  coverAlt: 'Cover',
  removeCover: 'Remove cover',

  movedToTrash: 'Book moved to the trash.',
  importUnreadable: 'Could not read the file. It must be an Excel .xlsx file.',
  importEmpty: 'No books were found in the file.',
  importSummary: (added, updated) => `${added} new, ${updated} updated`,
  importConfirm: (total, summary) =>
    `The file has ${total} ${total === 1 ? 'book' : 'books'} (${summary}). Import?`,
  importDone: (summary) => `Import done: ${summary}.`,

  trashTitle: 'Trash',
  trashEmpty: 'No deleted books.',
  pagesOf: (read, total) => `${read} / ${total} pages`,
  restore: 'Restore',
  erase: 'Erase',
  eraseAria: (title) => `Erase ${title} for good`,
  eraseConfirm: (title) => `Erase "${title}" for good? This cannot be undone.`,
  emptyTrash: 'Empty trash',
  emptyTrashConfirm: 'Empty the trash? This cannot be undone.',

  settingsTitle: 'Settings',
  language: 'Language',
  theme: 'Theme',
  fontSize: 'Font size',
  themeNames: {
    auto: 'Automatic',
    light: 'Light',
    dark: 'Dark',
    orange: 'Orange',
    blue: 'Blue',
    green: 'Green',
  },
  themeAutoHint: "Automatic follows the phone's light or dark mode.",
  fontNames: { small: 'Small', medium: 'Medium', large: 'Large' },

  helpTitle: 'Help',
  faq: [
    {
      question: 'How to use the app',
      steps: [
        'Tap the + button to add a book. Enter the title and tap "Search Google Books" to fill in the author, the pages and the cover. You can also type the details yourself.',
        'When you read, type your current page on the book card, or tap +1, +10 or +25.',
        'The bar shows your progress. At the last page, the book is marked "Finished".',
        'Tap "Edit" to correct a book\'s details or delete it.',
        'A deleted book goes to the trash. Open it from the menu to restore the book or erase it for good.',
        'To bring books in from a spreadsheet, open the menu and tap "Import Excel". The file must be .xlsx.',
        'Metrics shows your finished books, your pages read and a chart of pages per day, week, month or year.',
        'In Settings you can change the language, the theme and the font size.',
      ],
    },
    {
      question: 'Where is my data stored?',
      steps: [
        'Only on this phone, inside the browser. There is no account and no server.',
        'If you clear the site data in the browser, or change phones, the books are lost. There is no backup yet.',
      ],
    },
    {
      question: 'How do I install the app on my phone?',
      steps: [
        'iPhone: open the page in Safari, tap Share, then "Add to Home Screen".',
        'Android: open the page in Chrome, tap the menu, then "Install app" or "Add to Home screen".',
      ],
    },
  ],

  profileTitle: 'Profile',
  profileName: 'Name or nickname',
  favoriteGenres: (count, max) => `Favorite genres (${count} of ${max})`,
  fiction: 'Fiction',
  nonfiction: 'Nonfiction',
  favoriteAuthors: (count, max) => `Favorite authors (${count} of ${max})`,
  authorName: 'Author name',
  add: 'Add',
  removeAuthor: (name) => `Remove ${name}`,
  genres: {
    romance: 'Romance',
    mystery: 'Mystery',
    thriller: 'Thriller and suspense',
    fantasy: 'Fantasy',
    scienceFiction: 'Science fiction',
    historicalFiction: 'Historical fiction',
    horror: 'Horror',
    literaryFiction: 'Literary fiction',
    youngAdult: 'Young adult',
    graphicNovels: 'Graphic novels and comics',
    adventure: 'Adventure',
    classics: 'Classics',
    poetry: 'Poetry',
    childrens: "Children's",
    biography: 'Biography and memoir',
    selfHelp: 'Self-help',
    history: 'History',
    trueCrime: 'True crime',
    science: 'Science',
    religion: 'Religion and spirituality',
    business: 'Business',
    health: 'Health and wellness',
    travel: 'Travel',
    philosophy: 'Philosophy',
  },

  metricsTitle: 'Metrics',
  booksRead: 'Books read',
  totalPagesRead: 'Pages read',
  pagesOverTime: 'Pages read over time',
  rangeNames: { day: 'Day', week: 'Week', month: 'Month', year: 'Year', max: 'Max' },
  rangeTitles: {
    day: 'Today',
    week: 'Last 7 days',
    month: 'Last 30 days',
    year: 'Last 12 months',
    max: 'All time',
  },
  pagesCount: (n, formatted) => (Math.abs(n) === 1 ? `${formatted} page` : `${formatted} pages`),
  noPagesInRange: 'No pages logged in this period.',
  viewTable: 'View as table',
  tablePeriod: 'Period',
  tablePages: 'Pages',

  aboutTitle: 'About',
  aboutDescription: 'Keep track of your books and the pages you have read.',
  version: 'Version',
}

export const dictionaries: Record<Lang, Dictionary> = { en, es }

/** The active language and its texts. Components read it with `useI18n`. */
export const I18nContext = createContext<{ lang: Lang; t: Dictionary }>({ lang: 'en', t: en })

export const useI18n = () => useContext(I18nContext)
