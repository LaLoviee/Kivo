import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { HistoryPage } from './pages/HistoryPage';
import { InterviewRoomPage } from './pages/InterviewRoomPage';
import { LandingPage } from './pages/LandingPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { ScorecardPage } from './pages/ScorecardPage';
import { SetupPage } from './pages/SetupPage';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/mulai" element={<SetupPage />} />
            <Route path="/sesi/:id" element={<InterviewRoomPage />} />
            <Route path="/sesi/:id/hasil" element={<ScorecardPage />} />
            <Route path="/riwayat" element={<HistoryPage />} />
            <Route path="/privasi" element={<PrivacyPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
