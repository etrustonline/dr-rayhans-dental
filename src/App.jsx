import Seo from './site/Seo'
import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { LangProvider } from './lib/i18n'
import { Spinner } from './components/ui'
import { ThemeProvider } from './lib/theme'
import { FloatingActions, SiteFooter, SiteNav } from './site/kit'
import Home from './site/Home'

// The home page loads with the site; every other page loads when first opened,
// so the first visit on a slow mobile connection downloads less.
const named = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })))
const pages = () => import('./site/Pages')
const ContactPage = named(pages, 'ContactPage')
const DoctorsPage = named(pages, 'DoctorsPage')
const KidsPage = named(pages, 'KidsPage')
const NotFoundPage = named(pages, 'NotFoundPage')
const ProblemDetailPage = named(pages, 'ProblemDetailPage')
const ProblemsPage = named(pages, 'ProblemsPage')
const ServiceDetailPage = named(pages, 'ServiceDetailPage')
const ServicesPage = named(pages, 'ServicesPage')
const stories = () => import('./pages/Stories')
const StoriesList = named(stories, 'StoriesList')
const StoryDetail = named(stories, 'StoryDetail')
const Book = lazy(() => import('./pages/Book'))
const Portal = lazy(() => import('./pages/Portal'))
const Queue = lazy(() => import('./pages/Queue'))
const MyBooking = lazy(() => import('./pages/MyBooking'))
const Privacy = lazy(() => import('./pages/Privacy'))
const AdminApp = lazy(() => import('./pages/admin/AdminApp'))
const Tv = lazy(() => import('./pages/Tv'))
const LiveStrip = lazy(() => import('./site/LiveStrip'))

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
    <div className="s-scope">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2">Skip to content</a>
      <Seo />
      <SiteNav />
      <main id="main"><Suspense fallback={null}><LiveStrip /></Suspense><Suspense fallback={<div className="page-loading"><Spinner /></div>}>{children}</Suspense></main>
      <SiteFooter />
      <FloatingActions />
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
    <LangProvider>
      <BrowserRouter>
        <ScrollTop />
        <Suspense fallback={<div className="admin-loading"><Spinner label="Loading…" /></div>}>
          <Routes>
            <Route path="/admin/*" element={<AdminApp />} />
            <Route path="/tv" element={<Tv />} />
            <Route path="/book" element={<PublicLayout><Book /></PublicLayout>} />
            <Route path="/queue" element={<PublicLayout><Queue /></PublicLayout>} />
            <Route path="/portal" element={<PublicLayout><Portal /></PublicLayout>} />
            <Route path="/p/:token" element={<PublicLayout><Portal /></PublicLayout>} />
            <Route path="/my-booking" element={<PublicLayout><MyBooking /></PublicLayout>} />
            <Route path="/privacy" element={<PublicLayout><Privacy /></PublicLayout>} />
            <Route path="/stories" element={<PublicLayout><StoriesList /></PublicLayout>} />
            <Route path="/stories/:id" element={<PublicLayout><StoryDetail /></PublicLayout>} />
            <Route path="/services" element={<PublicLayout><ServicesPage /></PublicLayout>} />
            <Route path="/services/:slug" element={<PublicLayout><ServiceDetailPage /></PublicLayout>} />
            <Route path="/problems" element={<PublicLayout><ProblemsPage /></PublicLayout>} />
            <Route path="/problems/:slug" element={<PublicLayout><ProblemDetailPage /></PublicLayout>} />
            <Route path="/doctors" element={<PublicLayout><DoctorsPage /></PublicLayout>} />
            <Route path="/kids" element={<PublicLayout><KidsPage /></PublicLayout>} />
            <Route path="/contact" element={<PublicLayout><ContactPage /></PublicLayout>} />
            <Route path="/" element={<PublicLayout><Home /></PublicLayout>} />
            <Route path="*" element={<PublicLayout><NotFoundPage /></PublicLayout>} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </LangProvider>
    </ThemeProvider>
  )
}
