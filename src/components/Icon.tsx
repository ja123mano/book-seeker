// The app's icons, drawn here so they need no download and work offline. All
// share one style: a 24-unit box, 2-unit round strokes, no fill. They take the
// color of the text around them, so they follow the theme.

const PATHS = {
  menu: ['M4 7h16M4 12h16M4 17h16'],
  home: ['M4 11l8-7 8 7', 'M6 10v10h4v-6h4v6h4V10'],
  profile: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M5 20a7 7 0 0 1 14 0'],
  // A gear: a hub, a rim and eight teeth.
  settings: [
    'M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    'M12 18.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z',
    'M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
  ],
  metrics: ['M5 20V11M12 20V4M19 20v-6'],
  // Into the app: an arrow down to a line. Out of it: an arrow up from a line.
  import: ['M12 4v10M8 10l4 4 4-4', 'M5 19h14'],
  export: ['M12 14V4M8 8l4-4 4 4', 'M5 19h14'],
  // A storage box, and an arrow turning back.
  backup: ['M4 6h16v4H4z', 'M6 10v9h12v-9', 'M10 14h4'],
  restore: ['M5 12a7 7 0 1 0 2-4.95', 'M7 3v4h4'],
  trash: ['M5 7h14M10 7V4h4v3', 'M7 7l1 13h8l1-13', 'M10 11v5M14 11v5'],
  help: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M9.5 9.5a2.5 2.5 0 1 1 4 2c-.9.6-1.5 1.1-1.5 2.3', 'M12 17v.01'],
  about: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v6', 'M12 7.5v.01'],
} as const

export type IconName = keyof typeof PATHS

/** Decorative: the button or row it sits in carries the name. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
