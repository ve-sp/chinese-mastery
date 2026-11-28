import { Component, Suspense, lazy, type ReactNode } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Loading } from './components/ui'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Vocab = lazy(() => import('./pages/Vocab'))
const WordDetail = lazy(() => import('./pages/WordDetail'))
const Learn = lazy(() => import('./pages/Learn'))
const Review = lazy(() => import('./pages/Review'))
const Flashcards = lazy(() => import('./pages/Flashcards'))
const Course = lazy(() => import('./pages/Course'))
const CourseUnit = lazy(() => import('./pages/CourseUnit'))
const Grammar = lazy(() => import('./pages/Grammar'))
const GrammarLesson = lazy(() => import('./pages/GrammarLesson'))
const Reading = lazy(() => import('./pages/Reading'))
const ReadingStory = lazy(() => import('./pages/ReadingStory'))
const Listening = lazy(() => import('./pages/Listening'))
const ListeningDialogue = lazy(() => import('./pages/ListeningDialogue'))
const Writing = lazy(() => import('./pages/Writing'))
const Pinyin = lazy(() => import('./pages/Pinyin'))
const Progress = lazy(() => import('./pages/Progress'))

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (this.state.error)
      return (
        <div className="rounded-xl border border-bad/40 bg-bad/10 p-6">
          <h2 className="font-semibold text-bad">Algo ha fallado</h2>
          <p className="mt-2 text-sm">{this.state.error.message}</p>
          <button className="mt-4 underline" onClick={() => location.reload()}>
            Recargar la página
          </button>
        </div>
      )
    return this.props.children
  }
}

function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-muted">Página no encontrada.</p>
      <Link to="/" className="mt-4 inline-block underline">
        Volver al inicio
      </Link>
    </div>
  )
}

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <Routes>
        <Route element={<Layout />}>
          {(
            [
              ['/', Dashboard],
              ['/vocab', Vocab],
              ['/vocab/:id', WordDetail],
              ['/learn', Learn],
              ['/review', Review],
              ['/flashcards', Flashcards],
              ['/course', Course],
              ['/course/:unit', CourseUnit],
              ['/grammar', Grammar],
              ['/grammar/:id', GrammarLesson],
              ['/reading', Reading],
              ['/reading/:id', ReadingStory],
              ['/listening', Listening],
              ['/listening/:id', ListeningDialogue],
              ['/writing', Writing],
              ['/pinyin', Pinyin],
              ['/progress', Progress],
            ] as const
          ).map(([path, Page]) => (
            <Route
              key={path}
              path={path}
              element={
                <ErrorBoundary>
                  <Suspense fallback={<Loading />}>
                    <Page />
                  </Suspense>
                </ErrorBoundary>
              }
            />
          ))}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
