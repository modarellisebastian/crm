import { Fragment, useContext, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import PerfectScrollbar from 'react-perfect-scrollbar'
import 'react-perfect-scrollbar/dist/css/styles.css'
import {
  FiHome, FiUsers, FiList, FiBarChart2, FiDollarSign, FiFileText,
  FiPieChart, FiMenu, FiMoon, FiSun, FiMaximize, FiLogOut, FiChevronsLeft,
} from 'react-icons/fi'
import { NavigationContext } from '../../context/NavigationProvider'
import { supabase } from '../../lib/supabase'

const menuItems = [
  {
    section: 'Principal',
    items: [
      { label: 'Dashboard',     path: '/',         icon: <FiHome /> },
      { label: 'Leads',         path: '/leads',    icon: <FiList /> },
      { label: 'Clientes',      path: '/clientes', icon: <FiUsers /> },
    ],
  },
  {
    section: 'Herramientas',
    items: [
      { label: 'Reportes',      path: '/reportes',   icon: <FiBarChart2 /> },
      { label: 'Propuestas',    path: '/propuestas', icon: <FiFileText /> },
    ],
  },
  {
    section: 'Casa',
    items: [
      { label: 'Finanzas Casa', path: '/casa',     icon: <FiDollarSign /> },
      { label: 'Reporte Casa',  path: '/casa/reporte', icon: <FiPieChart /> },
    ],
  },
]

const MOBILE_BREAKPOINT = 1024

export default function Sidebar() {
  const { navigationOpen, setNavigationOpen } = useContext(NavigationContext)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? ''))
  }, [])
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('app-skin-dark'))

  function toggleMenu() {
    if (window.innerWidth <= MOBILE_BREAKPOINT) setNavigationOpen(prev => !prev)
    else document.documentElement.classList.toggle('minimenu')
  }

  function toggleTheme() {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('app-skin-dark', next)
    localStorage.setItem('skinTheme', next ? 'dark' : 'light')
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen()
    else document.exitFullscreen()
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  return (
    <>
      {/* Botón flotante para abrir el menú en mobile (ya no hay header) */}
      <button className="sb-mobile-toggle" onClick={() => setNavigationOpen(true)} title="Menú">
        <FiMenu size={20} />
      </button>

      <nav className={`nxl-navigation ${navigationOpen ? 'mob-navigation-active' : ''}`}>
        <div className="navbar-wrapper sb-wrapper">
          <div className="m-header sb-header">
            <Link to="/" className="b-brand">
              <img src="/Logo_Axano_Negro.svg" alt="Axano" className="logo logo-lg" style={{ height: 28, width: 'auto' }} />
              <img src="/Iso_Axano_Negro.svg"  alt="Axano" className="logo logo-sm" style={{ height: 28, width: 'auto' }} />
            </Link>
            <button className="sb-icon-btn sb-collapse" onClick={toggleMenu} title="Colapsar menú">
              <FiChevronsLeft size={18} />
            </button>
          </div>

          <div className="navbar-content sb-content">
            <PerfectScrollbar>
              <ul className="nxl-navbar">
                {menuItems.map(({ section, items }) => (
                  <Fragment key={section}>
                    <li className="nxl-item nxl-caption">
                      <label>{section}</label>
                    </li>
                    {items.map(({ label, path, icon }) => (
                      <li key={path} className={`nxl-item ${pathname === path ? 'active' : ''}`}>
                        <Link to={path} className="nxl-link" onClick={() => setNavigationOpen(false)}>
                          <span className="nxl-micon">{icon}</span>
                          <span className="nxl-mtext">{label}</span>
                        </Link>
                      </li>
                    ))}
                  </Fragment>
                ))}
              </ul>
            </PerfectScrollbar>
          </div>

          {/* Footer: usuario + acciones (antes en el header) */}
          <div className="sb-footer">
            <div className="sb-user">
              <div className="sb-avatar">{(email[0] || 'S').toUpperCase()}</div>
              <span className="sb-user-name" title={email}>{email}</span>
            </div>
            <div className="sb-actions">
              <button className="sb-icon-btn sb-expand" onClick={toggleMenu} title="Expandir menú">
                <FiMenu size={16} />
              </button>
              <button className="sb-icon-btn" onClick={toggleTheme} title="Cambiar tema">
                {dark ? <FiSun size={16} /> : <FiMoon size={16} />}
              </button>
              <button className="sb-icon-btn" onClick={toggleFullscreen} title="Pantalla completa">
                <FiMaximize size={16} />
              </button>
              <button className="sb-icon-btn" onClick={handleLogout} title="Cerrar sesión">
                <FiLogOut size={16} />
              </button>
            </div>
          </div>
        </div>
        <div
          onClick={() => setNavigationOpen(false)}
          className={navigationOpen ? 'nxl-menu-overlay' : ''}
        />
      </nav>
    </>
  )
}
