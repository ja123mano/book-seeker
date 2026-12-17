import { dictionaries, LANGS, useI18n } from '../i18n'
import { FONT_SIZES, THEMES, type Settings } from '../settings'
import { Page } from './Page'

/** A row of mutually exclusive buttons; the pressed one is the current value. */
function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="choices">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function SettingsPage({
  settings,
  onChange,
  onBack,
}: {
  settings: Settings
  onChange: (settings: Settings) => void
  onBack: () => void
}) {
  const { t, lang } = useI18n()
  return (
    <Page title={t.settingsTitle} onBack={onBack}>
      <Choice
        label={t.language}
        value={lang}
        options={LANGS.map((code) => ({ value: code, label: dictionaries[code].langName }))}
        onChange={(language) => onChange({ ...settings, language })}
      />
      <Choice
        label={t.theme}
        value={settings.theme ?? 'auto'}
        options={(['auto', ...THEMES] as const).map((name) => ({
          value: name,
          label: t.themeNames[name],
        }))}
        onChange={(theme) => onChange({ ...settings, theme: theme === 'auto' ? undefined : theme })}
      />
      <p className="hint">{t.themeAutoHint}</p>
      <Choice
        label={t.fontSize}
        value={settings.fontSize ?? 'medium'}
        options={FONT_SIZES.map((size) => ({ value: size, label: t.fontNames[size] }))}
        onChange={(fontSize) => onChange({ ...settings, fontSize })}
      />
    </Page>
  )
}
