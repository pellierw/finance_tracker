import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Sidebar from './components/Sidebar/Sidebar';
import Header from './components/Header/Header';
import Dashboard from './pages/Dashboard/Dashboard';
import Transactions from './pages/Transactions/Transactions';
import Analytics from './pages/Analytics/Analytics';
import Forecast from './pages/Forecast/Forecast';
import Settings from './pages/Settings/Settings';
import Auth from './pages/Auth/Auth';
import { getCurrentUser } from './utils/userHelpers';
import './styles/global.css';
import './styles/variables.css';
import { CurrencyProvider } from './context/CurrencyContext';
import { LanguageProvider } from './context/LanguageContext';


// Компонент для защиты маршрутов
const ProtectedRoute = ({ children }) => {
  const currentUser = getCurrentUser();
  if (!currentUser) {
    return <Navigate to="/auth" replace />;
  }
  return children;
};

// Компонент с основной структурой (сайдбар + хедер)
const MainLayout = ({ children }) => {
  const location = useLocation();
  // Скрываем Header на странице настроек
  const hideHeader = location.pathname === '/settings';
  
  return (
    <div className="app">
      <Sidebar />
      <div className="app__main">
        {!hideHeader && <Header />}
        <div className={`app__content ${hideHeader ? 'app__content--full' : ''}`}>
          {children}
        </div>
      </div>
    </div>
  );
};

function App() {
  return (
    <LanguageProvider>
    <CurrencyProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/auth" element={<Auth />} />
        
        <Route path="/" element={
          <ProtectedRoute>
            <MainLayout>
              <Navigate to="/dashboard" replace />
            </MainLayout>
          </ProtectedRoute>
        } />
        
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <MainLayout>
              <Dashboard />
            </MainLayout>
          </ProtectedRoute>
        } />
        
        <Route path="/transactions" element={
          <ProtectedRoute>
            <MainLayout>
              <Transactions />
            </MainLayout>
          </ProtectedRoute>
        } />
        
        <Route path="/analytics" element={
          <ProtectedRoute>
            <MainLayout>
              <Analytics />
            </MainLayout>
          </ProtectedRoute>
        } />
        
        <Route path="/forecast" element={
          <ProtectedRoute>
            <MainLayout>
              <Forecast />
            </MainLayout>
          </ProtectedRoute>
        } />
        
        <Route path="/settings" element={
          <ProtectedRoute>
            <MainLayout>
              <Settings />
            </MainLayout>
          </ProtectedRoute>
        } />
      </Routes>
    </BrowserRouter>
    </CurrencyProvider>
    </LanguageProvider>
  );
}

export default App;