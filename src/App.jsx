import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { LangProvider } from './lib/i18n'
import { Footer, Navbar, Spinner } from './components/ui'
import Home from './pages/Home'
import Book from './pages/Book'
import Portal from './pages/Portal'
import { StoriesList, StoryDetail } from './pages/Stories'

const AdminApp = lazy(() => import('./pages/admin/AdminApp'))

function ScrollTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      // section links such as /#services
      const id = hash.slice(1)
      const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300)
      return () => clearTimeout(t)
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])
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
      <BrowserRouter>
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
      </BrowserRouter>
    </LangProvider>
  )
}
