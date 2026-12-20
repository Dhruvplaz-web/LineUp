import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { PersonaProvider } from './context/PersonaContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ResultsPage } from './pages/ResultsPage';
import { RequestPage } from './pages/RequestPage';
import { HolderPage } from './pages/HolderPage';
import { AdminPage } from './pages/AdminPage';
import { AboutPage } from './pages/AboutPage';

export default function App() {
  return (
    <PersonaProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/request/:id" element={<RequestPage />} />
            <Route path="/holder" element={<HolderPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </PersonaProvider>
  );
}
