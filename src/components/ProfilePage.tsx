import { useState, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import {
  cleanGoal,
  FICTION_GENRES,
  MAX_AUTHORS,
  MAX_GENRES,
  MAX_GOAL,
  NONFICTION_GENRES,
  type Genre,
  type Goals,
  type Profile,
} from '../profile'
import { Page } from './Page'

export function ProfilePage({
  profile,
  onChange,
  onBack,
}: {
  profile: Profile
  /** Called on every edit; the profile has no save button. */
  onChange: (profile: Profile) => void
  onBack: () => void
}) {
  const { t } = useI18n()
  const [author, setAuthor] = useState('')

  const genresFull = profile.genres.length >= MAX_GENRES
  const authorsFull = profile.authors.length >= MAX_AUTHORS

  const toggleGenre = (genre: Genre) => {
    const picked = profile.genres.includes(genre)
    if (!picked && genresFull) return
    onChange({
      ...profile,
      genres: picked ? profile.genres.filter((g) => g !== genre) : [...profile.genres, genre],
    })
  }

  const addAuthor = (e: FormEvent) => {
    e.preventDefault()
    const name = author.trim()
    const known = profile.authors.some((a) => a.toLowerCase() === name.toLowerCase())
    if (name === '' || known || authorsFull) return
    onChange({ ...profile, authors: [...profile.authors, name] })
    setAuthor('')
  }

  // An emptied field, zero or anything that is not a number removes the goal.
  const setGoal = (kind: keyof Goals, text: string) => {
    const { [kind]: _removed, ...rest } = profile.goals
    const goal = text.trim() === '' ? undefined : cleanGoal(Number(text), MAX_GOAL[kind])
    onChange({ ...profile, goals: goal ? { ...rest, [kind]: goal } : rest })
  }

  const goalField = (kind: keyof Goals, label: string) => (
    <label>
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_GOAL[kind]}
        value={profile.goals[kind] ?? ''}
        onChange={(e) => setGoal(kind, e.target.value)}
      />
    </label>
  )

  const genreButtons = (genres: readonly Genre[]) => (
    <div className="choices">
      {genres.map((genre) => {
        const picked = profile.genres.includes(genre)
        return (
          <button
            key={genre}
            type="button"
            aria-pressed={picked}
            // At the limit, the rest are disabled until one is unpicked.
            disabled={!picked && genresFull}
            onClick={() => toggleGenre(genre)}
          >
            {t.genres[genre]}
          </button>
        )
      })}
    </div>
  )

  return (
    <Page title={t.profileTitle} onBack={onBack}>
      <label className="field">
        {t.profileName}
        <input
          value={profile.name}
          autoComplete="nickname"
          onChange={(e) => onChange({ ...profile, name: e.target.value })}
        />
      </label>

      <fieldset>
        <legend>{t.favoriteGenres(profile.genres.length, MAX_GENRES)}</legend>
        <p className="group-label">{t.fiction}</p>
        {genreButtons(FICTION_GENRES)}
        <p className="group-label">{t.nonfiction}</p>
        {genreButtons(NONFICTION_GENRES)}
      </fieldset>

      <fieldset>
        <legend>{t.favoriteAuthors(profile.authors.length, MAX_AUTHORS)}</legend>
        {profile.authors.length > 0 && (
          <ul className="authors">
            {profile.authors.map((name) => (
              <li key={name}>
                <span>{name}</span>
                <button
                  type="button"
                  className="icon"
                  aria-label={t.removeAuthor(name)}
                  onClick={() =>
                    onChange({ ...profile, authors: profile.authors.filter((a) => a !== name) })
                  }
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!authorsFull && (
          <form className="add-row" onSubmit={addAuthor}>
            <input
              value={author}
              aria-label={t.authorName}
              placeholder={t.authorName}
              onChange={(e) => setAuthor(e.target.value)}
            />
            <button type="submit" className="primary">
              {t.add}
            </button>
          </form>
        )}
      </fieldset>

      <fieldset>
        <legend>{t.goalsTitle}</legend>
        <div className="row">
          {goalField('pagesPerDay', t.goalPagesPerDay)}
          {goalField('booksPerYear', t.goalBooksPerYear)}
        </div>
        <p className="hint">{t.goalsHint}</p>
      </fieldset>
    </Page>
  )
}
