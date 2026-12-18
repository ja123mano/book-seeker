import type { ReactNode } from 'react'
import { useI18n } from '../i18n'
import { Icon, type IconName } from './Icon'
import { Page } from './Page'

export type MenuItem = { icon: IconName; label: string; onSelect: () => void }

/** The page behind the bar's Menu button: every option that is not on the bar. */
export function MenuPage({
  items,
  userName,
  notice,
  onBack,
}: {
  items: MenuItem[]
  /** The profile's name; shown at the top when set. */
  userName: string
  /** The app's message about the last action, if any. */
  notice: ReactNode
  onBack: () => void
}) {
  const { t } = useI18n()
  return (
    <Page title={t.menu} onBack={onBack}>
      {userName && <p className="menu-user">{userName}</p>}
      {notice}
      <ul className="menu-list">
        {items.map((item) => (
          <li key={item.label}>
            <button type="button" onClick={item.onSelect}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </Page>
  )
}
