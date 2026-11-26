import { useLocation, Outlet } from 'react-router-dom'
import Sidebar from './layout/Sidebar'
import useBootstrapUtils from '../hooks/useBootstrapUtils'

function Layout() {
  const { pathname } = useLocation()
  useBootstrapUtils(pathname)

  return (
    <>
      <Sidebar />
      <main className="nxl-container no-header">
        <div className="nxl-content">
          <div className="main-content">
            <Outlet />
          </div>
        </div>
      </main>
    </>
  )
}

export default Layout
