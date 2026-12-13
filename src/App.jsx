import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import { AudioProvider } from './components/BackgroundAudio';
import Home from './pages/Home';
import PlayPage from './pages/PlayPage';
import LobbyPage from './pages/LobbyPage';
import HotseatPage from './pages/HotseatPage';
import GamePage from './pages/GamePage';
import EditorPage from './pages/EditorPage';
import CharactersPage from './pages/CharactersPage';
import ProfilePage from './pages/ProfilePage';
import Mfa from './pages/Mfa';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
// Add page imports here

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/mfa" element={<Mfa />} />
      <Route path="/" element={<Home />} />
      <Route path="/play" element={<PlayPage />} />
      <Route path="/lobby/:id" element={<LobbyPage />} />
      <Route path="/hotseat" element={<HotseatPage />} />
      <Route path="/game/:id" element={<GamePage />} />
      <Route path="/characters" element={<CharactersPage />} />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="/editor" element={<EditorPage />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AudioProvider>
            <AuthenticatedApp />
          </AudioProvider>
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App