import { DropdownMenu } from 'radix-ui'
import { Briefcase, Building2, LayoutDashboard, Menu, SquareKanban, Users } from 'lucide-react'
import { NavLink } from 'react-router'
import { ThemeToggle } from './ThemeToggle'

const sections = [
  { to: '/', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/organizations', label: 'Organizations', Icon: Building2 },
  { to: '/contacts', label: 'Contacts', Icon: Users },
  { to: '/deals', label: 'Deals', Icon: Briefcase },
  { to: '/pipeline', label: 'Pipeline', Icon: SquareKanban },
]

const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'on' : '')

export function TopBar() {
  return (
    <header className="top">
      <NavLink className="brand" to="/">
        <span className="logo" aria-hidden="true">
          A
        </span>
        Accountable
      </NavLink>
      <nav className="nav" aria-label="Main">
        {sections.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={linkClass} title={label}>
            <Icon size={18} aria-hidden="true" />
            <span className="lb">{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="menu">
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <button type="button" aria-label="Menu">
              <Menu size={22} aria-hidden="true" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="dd" sideOffset={10} collisionPadding={0}>
              {sections.map(({ to, label, Icon }) => (
                <DropdownMenu.Item key={to} asChild>
                  <NavLink to={to} end={to === '/'}>
                    <Icon size={18} aria-hidden="true" />
                    {label}
                  </NavLink>
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      <ThemeToggle />
    </header>
  )
}
