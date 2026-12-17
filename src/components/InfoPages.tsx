import { useI18n } from '../i18n'
import { Page } from './Page'

export function HelpPage({ onBack }: { onBack: () => void }) {
  const { t } = useI18n()
  return (
    <Page title={t.helpTitle} onBack={onBack}>
      {t.faq.map((entry, i) => (
        // The first entry, the tutorial, starts open.
        <details key={entry.question} className="card" open={i === 0}>
          <summary>{entry.question}</summary>
          <ol>
            {entry.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </details>
      ))}
    </Page>
  )
}

export function AboutPage({ onBack }: { onBack: () => void }) {
  const { t } = useI18n()
  return (
    <Page title={t.aboutTitle} onBack={onBack}>
      <div className="card about">
        <img src="./icon.svg" alt="" width="72" height="72" />
        <h2>Book Seeker</h2>
        <p>{t.aboutDescription}</p>
        <p className="author">
          {t.version} v{__APP_VERSION__}
        </p>
      </div>
    </Page>
  )
}
