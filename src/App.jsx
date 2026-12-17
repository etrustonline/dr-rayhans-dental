import { lazy, Suspense, useEffect } from 'react'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import { LangProvider } from './lib/i18n'
import { Footer, Navbar, Spinner } from './components/ui'
import Home from './pages/Home'
import Book from './pages/Book'
import Portal from './pages/Portal'
import { StoriesList, StoryDetail } from './pages/Stories'

const AdminApp = lazy(() => import('./pages/admin/AdminApp'))

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

function PublicLayout({ children }) {
  return (
    <>
      <Navbar />
      <main>{children}</main>
      <Footer />
    </>
  )
}

export default function App() {
  return (
    <LangProvider>
      <HashRouter>
        <ScrollTop />
        <Suspense fallback={<div className="admin-loading"><Spinner label="Loading…" /></div>}>
          <Routes>
            <Route path="/admin/*" element={<AdminApp />} />
            <Route path="/book" element={<PublicLayout><Book /></PublicLayout>} />
            <Route path="/portal" element={<PublicLayout><Portal /></PublicLayout>} />
            <Route path="/stories" element={<PublicLayout><StoriesList /></PublicLayout>} />
            <Route path="/stories/:id" element={<PublicLayout><StoryDetail /></PublicLayout>} />
            <Route path="*" element={<PublicLayout><Home /></PublicLayout>} />
          </Routes>
        </Suspense>
      </HashRouter>
    </LangProvider>
  )
}
