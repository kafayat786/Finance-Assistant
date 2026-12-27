import { useEffect, useState } from 'react';
import { SignedIn, SignedOut, SignInButton, UserButton, useAuth } from '@clerk/clerk-react';
import { setTokenGetter } from './lib/api';
import { getInitialTheme, applyTheme } from './lib/theme';
import Chat from './components/Chat';
import Dashboard from './components/Dashboard';
import RefundPolicy from './components/RefundPolicy';

export default function App() {
  const { getToken, isSignedIn } = useAuth();
  const [tab, setTab] = useState('chat');
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    setTokenGetter(() => getToken());
  }, [getToken]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-50 mb-2 bg-white/90 dark:bg-slate-800/90 backdrop-blur border-b border-slate-300 dark:border-slate-700 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-sm">
            <i className="pi pi-wallet text-white" />
          </div>
          <div className="leading-tight">
            <div className="font-semibold text-slate-800 dark:text-slate-100">Finance Assistant</div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500">Kafayat Ullah · Full Stack Developer</div>
            <div className="text-[10px] text-slate-400 dark:text-slate-500">RAG &amp; LLM Integration Expert</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={toggleTheme}
            title="Toggle theme"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <i className={`pi ${theme === 'dark' ? 'pi-sun' : 'pi-moon'}`} />
          </button>
          <SignedIn>
            <nav className="flex gap-1 text-sm">
              {['chat', 'dashboard'].map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-3 py-1.5 rounded-lg capitalize transition-colors ${
                    tab === t
                      ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-medium'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {t}
                </button>
              ))}
            </nav>
            <UserButton />
          </SignedIn>
          <SignedOut>
            <SignInButton mode="modal">
              <button className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 rounded-lg text-sm transition-colors">Sign in</button>
            </SignInButton>
          </SignedOut>
        </div>
      </header>

      <main className="flex-1 overflow-hidden">
        {tab === 'refund-policy' ? (
          <RefundPolicy onBack={() => setTab('chat')} />
        ) : (
          <>
            <SignedOut>
              <div className="h-full flex items-center pt-5 justify-center text-center px-6">
                <div>
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg">
                    <i className="pi pi-wallet text-white text-2xl" />
                  </div>
                  <h1 className="text-2xl font-semibold mb-2 pt-4 text-slate-800 dark:text-slate-100">Talk to your money.</h1>
                  <p className="text-slate-500 dark:text-slate-400 mb-6">Sign in to connect your transactions and ask anything about your spending.</p>
                  <SignInButton mode="modal">
                    <button className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg transition-colors">Get started</button>
                  </SignInButton>
                </div>
              </div>
            </SignedOut>
            <SignedIn>{isSignedIn && (tab === 'chat' ? <Chat /> : <Dashboard />)}</SignedIn>
          </>
        )}
      </main>
      <footer className="border-t border-slate-200 dark:border-slate-700 px-6 py-3 text-center">
        <button
          onClick={() => setTab(tab === 'refund-policy' ? 'chat' : 'refund-policy')}
          className="text-xs text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
        >
          {tab === 'refund-policy' ? 'Back to Finance Assistant' : 'Refund Policy'}
        </button>
      </footer>
    </div>
  );
}
