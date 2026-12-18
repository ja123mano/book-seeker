import { useI18n } from '../i18n'
import { Icon, type IconName } from './Icon'

export type NavTarget = 'menu' | 'home' | 'profile' | 'settings'

/**
 * The bar at the bottom of every screen. Its buttons show an icon only; each
 * has a name for screen readers that is not shown.
 */
export function BottomNav({
  current,
  onGo,
}: {
  /** The button to highlight: the one that leads to the screen being shown. */
  current: NavTarget
  onGo: (target: NavTarget) => void
}) {
  const { t } = useI18n()
  const items: { target: NavTarget; icon: IconName; name: string }[] = [
    { target: 'menu', icon: 'menu', name: t.menu },
    { target: 'home', icon: 'home', name: t.navHome },
    { target: 'profile', icon: 'profile', name: t.navProfile },
    { target: 'settings', icon: 'settings', name: t.navSettings },
  ]
  return (
    <nav className="bottom-nav" aria-label={t.navigation}>
      {items.map((item) => (
        <button
          key={item.target}
          type="button"
          aria-label={item.name}
          aria-current={item.target === current ? 'page' : undefined}
          onClick={() => onGo(item.target)}
        >
          <Icon name={item.icon} />
        </button>
      ))}
    </nav>
  )
}
