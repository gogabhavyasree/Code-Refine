import { useEffect, useState } from 'react';
import BrandShowcase from './components/BrandShowcase';
import DashboardPage from './components/dashboard/DashboardPage';
import ForgotPasswordForm from './components/ForgotPasswordForm';
import LoginForm from './components/LoginForm';
import SignupForm from './components/SignupForm';
import { useLiveOnlineUsers } from './hooks/useLiveOnlineUsers';
import { getAuthSession, logoutUser } from './services/authApi';

const VALID_AUTH_PAGES = new Set(['login', 'signup', 'forgot-password']);

function getInitialPage() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (VALID_AUTH_PAGES.has(hash)) return hash;
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  return VALID_AUTH_PAGES.has(path) ? path : 'login';
}

export default function App() {
  const [activePage, setActivePage] = useState(getInitialPage);
  const [authSession, setAuthSession] = useState(() => getAuthSession());
  const onlineCount = useLiveOnlineUsers(authSession);

  useEffect(() => {
    const onHashChange = () => {
      const next = window.location.hash.replace(/^#\/?/, '');
      if (VALID_AUTH_PAGES.has(next)) {
        setActivePage(next);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (authSession && window.location.hash !== '#/dashboard') {
      window.location.hash = '#/dashboard';
    } else if (!authSession && window.location.hash === '#/dashboard') {
      window.location.hash = '#/login';
    }
  }, [authSession]);

  const navigateTo = (page) => {
    if (!VALID_AUTH_PAGES.has(page)) return;
    setActivePage(page);
    window.location.hash = `#/${page}`;
  };

  const handleAuthSuccess = (session) => {
    setAuthSession(session);
    window.location.hash = '#/dashboard';
  };

  const handleSignOut = () => {
    logoutUser(authSession);
    setAuthSession(null);
    navigateTo('login');
  };

  const handleUpdateUser = (updatedUser) => {
    setAuthSession((prev) => (prev ? { ...prev, user: updatedUser } : prev));
  };

  if (authSession) {
    return (
      <DashboardPage
        session={authSession}
        onLogout={handleSignOut}
        onUpdateUser={handleUpdateUser}
      />
    );
  }

  return (
    <div className="relative min-h-screen w-full bg-[#EAF5EF] text-[#173C30]">
      {/* Live Users Online Pill */}
      <div className="fixed top-4 right-4 z-50 inline-flex items-center gap-2 rounded-full border border-[#C8E4D3] bg-[#F2FBF6]/95 px-3 py-1.5 text-xs font-semibold text-[#173C30] shadow-xs backdrop-blur-xs sm:top-5 sm:right-6">
        <span className="h-2 w-2 rounded-full bg-[#10B981]" />
        <span>
          {onlineCount} {onlineCount === 1 ? 'User' : 'Users'} Online
        </span>
      </div>

      {/* Main Content Container */}
      <main className="mx-auto flex min-h-screen max-w-7xl items-center px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
        <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Side: Brand, 3D Developer Illustration, Code Preview & Features */}
          <div className="lg:col-span-7">
            <BrandShowcase />
          </div>

          {/* Right Side: Warm White Auth Card */}
          <div className="lg:col-span-5">
            <div className="mx-auto w-full max-w-md">
              <div className="glass-panel rounded-2xl p-6 sm:p-7">
                {/* Compact Route Switcher Pill (Login / Signup) */}
                <div className="mb-5 flex items-center rounded-xl border border-[#C8E4D3] bg-[#DCEFE5]/70 p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => navigateTo('login')}
                    className={`flex-1 cursor-pointer rounded-lg py-2 font-semibold transition-colors duration-150 ${
                      activePage === 'login'
                        ? 'bg-[#087A55] text-white shadow-xs'
                        : 'text-[#173C30] hover:text-[#173C30]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('signup')}
                    className={`flex-1 cursor-pointer rounded-lg py-2 font-semibold transition-colors duration-150 ${
                      activePage === 'signup'
                        ? 'bg-[#087A55] text-white shadow-xs'
                        : 'text-[#173C30] hover:text-[#173C30]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                {/* View Container */}
                <div key={activePage} className="animate-view-enter">
                  {activePage === 'login' && (
                    <LoginForm
                      onNavigate={navigateTo}
                      onAuthSuccess={handleAuthSuccess}
                    />
                  )}
                  {activePage === 'signup' && (
                    <SignupForm
                      onNavigate={navigateTo}
                      onAuthSuccess={handleAuthSuccess}
                    />
                  )}
                  {activePage === 'forgot-password' && (
                    <ForgotPasswordForm onNavigate={navigateTo} />
                  )}
                </div>
              </div>

              <p className="mt-4 text-center text-[11px] text-[#668276]">
                CodeRefine Platform · FastAPI &amp; SQLite Integration Ready
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
