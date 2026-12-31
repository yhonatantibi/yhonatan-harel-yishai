import '@fontsource/heebo/400.css';
import '@fontsource/heebo/700.css';
import '@fontsource/frank-ruhl-libre/700.css';
import './theme.css';
import React, { useEffect, useState } from 'react';

import Admin from './Admin';
import Board from './Board';
import CommunityRequest from './CommunityRequest';

// כתובת השרת — React מדבר עם השרת דרך כתובת זו
const SERVER_URL =
  process.env.REACT_APP_API_URL ||
  window.location.protocol + '//' + window.location.hostname + ':8000';

function App() {
  // משתני state — כמו משתנים גלובליים שגורמים לדף להתרענן כשמשתנים
  const [mode, setMode] = useState('login'); // 'login' או 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState(null);

  useEffect(() => {
    if (['/display','/request'].includes(window.location.pathname)) return;
    let active = true;
    fetch(SERVER_URL + '/api/session', {credentials:'include', cache:'no-store'})
      .then(async response => response.ok && response.json())
      .then(user => { if (active && user?.role) setLoggedInUser(user); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // פונקציה לשליחת בקשה לשרת
  const handleSubmit = async () => {
    if (!email || !password) {
      setMessage('נא למלא מייל וסיסמה');
      setIsError(true);
      return;
    }

    const endpoint = mode === 'login' ? '/api/login' : '/api/register';

    try {
      const response = await fetch(`${SERVER_URL}${endpoint}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        setMessage(data.message);
        setIsError(false);
        if (mode === 'login') {
          setLoggedInUser(data);
          setPassword('');
        }
      } else {
        setMessage(
          typeof data.detail === 'string' ? data.detail : 'אירעה שגיאה',
        );
        setIsError(true);
      }
    } catch (err) {
      setMessage('לא ניתן להתחבר לשרת');
      setIsError(true);
    }
  };

  if (window.location.pathname === '/request') return <CommunityRequest server={SERVER_URL} />;
  if (window.location.pathname === '/display')
    return <Board server={SERVER_URL} />;
  if (loggedInUser)
    return (
      <Admin
        server={SERVER_URL}
        email={loggedInUser.email}
        role={loggedInUser.role}
        logout={async () => {
          const response = await fetch(SERVER_URL + '/api/logout', {method:'POST', credentials:'include'});
          if (!response.ok) throw new Error('ההתנתקות נכשלה');
          setLoggedInUser(null);
          setEmail('');
          setPassword('');
          setMessage('');
        }}
      />
    );
  return (
    <main
      dir="rtl"
      className="min-h-screen grid place-items-center bg-gradient-to-bl from-sky-50 to-sky-200 font-heebo p-4"
    >
      <form
        className="w-full max-w-sm rounded-2xl shadow-xl bg-white p-8 grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        <h1 className="text-center font-frank text-4xl font-bold">
          גבאי בקליק
        </h1>
        <p className="text-center text-muted-foreground">
          {mode === 'login' ? 'כניסה לניהול בית הכנסת' : 'יצירת חשבון'}
        </p>
        <label>
          כתובת מייל
          <input
            dir="ltr"
            type="email"
            autoComplete="email"
            className="border rounded-lg w-full p-3 mt-1"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          סיסמה
          <input
            dir="ltr"
            type="password"
            autoComplete={
              mode === 'login' ? 'current-password' : 'new-password'
            }
            className="border rounded-lg w-full p-3 mt-1"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {message && (
          <p
            role="status"
            className={isError ? 'text-red-700' : 'text-green-700'}
          >
            {message}
          </p>
        )}
        <button
          type="submit"
          className="bg-primary text-white rounded-lg p-3 font-bold"
        >
          {mode === 'login' ? 'כניסה' : 'הרשמה'}
        </button>
        <button
          type="button"
          className="text-primary"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setMessage('');
          }}
        >
          {mode === 'login' ? 'אין לך חשבון? הרשמה' : 'כבר נרשמת? כניסה'}
        </button>
        <a className="border-t pt-4 text-center" href="/display">
          פתיחת המסך הציבורי
        </a>
        <a className="text-center text-primary" href="/request">בקשת פרסום אירוע</a>
      </form>
    </main>
  );
}
export default App;
