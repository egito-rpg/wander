import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useMatch } from 'react-router';
import { LanguageProvider, ThemeProvider, Tooltip } from '@wander/ui';
import { AuthProvider } from './auth/AuthProvider.tsx';
import { CampPage } from './camp/Camp.tsx';
import { CharacterPage } from './characters/CharacterPage.tsx';
import { CharactersPage } from './characters/CharactersPage.tsx';
import { EditorPage } from './editor/EditorPage.tsx';
import { CreditsPage } from './routes/Credits.tsx';
import { GamePage } from './routes/Game.tsx';
import { TopBar } from './TopBar.tsx';

// Development-only pages: the component gallery (with the local content it shows) and
// the Sheets live check. import.meta.env.DEV is the constant false in a production
// build, so these imports are never reached there and the bundler leaves them out.
const GalleryPage = import.meta.env.DEV ? lazy(() => import('./dev/GalleryPage.tsx')) : null;
const DevSheets = import.meta.env.DEV ? lazy(() => import('./routes/DevSheets.tsx').then((m) => ({ default: m.DevSheets }))) : null;

/** The camp, the top bar and, under them, the page of the current address. */
function Layout() {
  // A sheet has longer tooltips of its own, and shows this one among them (characters/tips.tsx).
  const sheet = useMatch('/characters/:id');
  return (
    <>
      <CampPage bar={<TopBar />}>
        <Suspense fallback={null}><Outlet /></Suspense>
      </CampPage>
      {!sheet && <Tooltip />}
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Navigate to={GalleryPage ? '/gallery' : '/characters'} replace /> },
      { path: '/editor', element: <EditorPage />, handle: { signsIn: true } },
      { path: '/characters', element: <CharactersPage />, handle: { signsIn: true } },
      { path: '/characters/:id', element: <CharacterPage />, handle: { signsIn: true } },
      { path: '/credits', element: <CreditsPage /> },
      { path: '/game', element: <GamePage /> },
      ...(GalleryPage ? [{ path: '/gallery', element: <GalleryPage /> }] : []),
      ...(DevSheets ? [{ path: '/dev/sheets', element: <DevSheets /> }] : []),
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
  // Routes live under the deploy path (/wander/ on GitHub Pages, / on the dev server).
], { basename: import.meta.env.BASE_URL });

export function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
