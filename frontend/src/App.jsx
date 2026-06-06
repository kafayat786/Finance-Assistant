import { useEffect, useState } from 'react';
import { SignedIn, SignedOut, SignInButton, UserButton, useAuth } from '@clerk/clerk-react';
import { setTokenGetter } from './lib/api';
import Chat from './components/Chat';
import Dashboard from './components/Dashboard';

export default function App() {
  const { getToken, isSignedIn } = useAuth();
  const [tab, setTab] = useState('chat');

  // Wire Clerk's token into the api client once auth is ready.
  useEffect(() => {
    setTokenGetter(() => getToken());
  }, [getToken]);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <i className="pi pi-wallet text-indigo-600 text-xl" />
          <span className="font-semibold text-lg">Finance Assistant</span>
        </div>
        <div className="flex items-center gap-4">
          <SignedIn>
            <nav className="flex gap-1 text-sm">
              {['chat', 'dashboard'].map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-3 py-1.5 rounded capitalize ${tab === t ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-slate-100'}`}
                >
                  {t}
                </button>
              ))}
            </nav>
            <UserButton />
          </SignedIn>
          <SignedOut>
            <SignInButton mode="modal">
              <button className="bg-indigo-600 text-white px-4 py-1.5 rounded text-sm">Sign in</button>
            </SignInButton>
          </SignedOut>
        </div>
      </header>

      <main className="flex-1 overflow-hidden">
        <SignedOut>
          <div className="h-full flex items-center justify-center text-center px-6">
            <div>
              <h1 className="text-2xl font-semibold mb-2">Talk to your money.</h1>
              <p className="text-slate-500 mb-6">Sign in to connect your transactions and ask anything about your spending.</p>
              <SignInButton mode="modal">
                <button className="bg-indigo-600 text-white px-6 py-2 rounded">Get started</button>
              </SignInButton>
            </div>
          </div>
        </SignedOut>
        <SignedIn>
          {isSignedIn && (tab === 'chat' ? <Chat /> : <Dashboard />)}
        </SignedIn>
      </main>
    </div>
  );
}
