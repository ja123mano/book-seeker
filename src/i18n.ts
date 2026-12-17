import { createContext, useContext } from 'react'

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
        'Toca el botón + para agregar un libro. Escribe el título, el autor y las páginas totales.',
        'Cuando leas, escribe tu página actual en la tarjeta del libro, o toca +1, +10 o +25.',
        'La barra muestra tu avance. Al llegar a la última página, el libro queda como "Terminado".',
        'Toca "Editar" para corregir los datos de un libro o eliminarlo.',
        'Un libro eliminado va a la papelera. Ábrela desde el menú para restaurarlo o borrarlo para siempre.',
        'Para traer libros desde una hoja de cálculo, abre el menú y toca "Importar Excel". El archivo debe ser .xlsx.',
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
        'Tap the + button to add a book. Enter the title, the author and the total pages.',
        'When you read, type your current page on the book card, or tap +1, +10 or +25.',
        'The bar shows your progress. At the last page, the book is marked "Finished".',
        'Tap "Edit" to correct a book\'s details or delete it.',
        'A deleted book goes to the trash. Open it from the menu to restore the book or erase it for good.',
        'To bring books in from a spreadsheet, open the menu and tap "Import Excel". The file must be .xlsx.',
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

  aboutTitle: 'About',
  aboutDescription: 'Keep track of your books and the pages you have read.',
  version: 'Version',
}

export const dictionaries: Record<Lang, Dictionary> = { en, es }

/** The active language and its texts. Components read it with `useI18n`. */
export const I18nContext = createContext<{ lang: Lang; t: Dictionary }>({ lang: 'en', t: en })

export const useI18n = () => useContext(I18nContext)
