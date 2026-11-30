import { createBrowserRouter, Outlet, RouterProvider } from 'react-router'
import { TopBar } from './components/TopBar'
import { Dashboard } from './pages/Dashboard'
import { Organizations } from './pages/Organizations'
import { OrganizationPage } from './pages/OrganizationPage'
import { Contacts } from './pages/Contacts'
import { ContactPage } from './pages/ContactPage'
import { Deals } from './pages/Deals'
import { DealPage } from './pages/DealPage'
import { Pipeline } from './pages/Pipeline'
import { NotFound } from './pages/NotFound'

function Layout() {
  return (
    <>
      <TopBar />
      <main className="main">
        <Outlet />
      </main>
    </>
  )
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Dashboard /> },
      { path: '/organizations', element: <Organizations /> },
      { path: '/organizations/:id', element: <OrganizationPage /> },
      { path: '/contacts', element: <Contacts /> },
      { path: '/contacts/:id', element: <ContactPage /> },
      { path: '/deals', element: <Deals /> },
      { path: '/deals/:id', element: <DealPage /> },
      { path: '/pipeline', element: <Pipeline /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}
