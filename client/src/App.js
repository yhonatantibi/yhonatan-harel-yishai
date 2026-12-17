import React, { useState } from 'react';

import Prayers from './Prayers';
import Events from './Events';
import Board from './Board';

// כתובת השרת — React מדבר עם השרת דרך כתובת זו
const SERVER_URL = process.env.REACT_APP_API_URL || window.location.protocol + '//' + window.location.hostname + ':8000';

function App() {
  // משתני state — כמו משתנים גלובליים שגורמים לדף להתרענן כשמשתנים
  const [mode, setMode] = useState('login');      // 'login' או 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState(null);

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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (response.ok) {
        setMessage(data.message);
        setIsError(false);
        if (mode === 'login') {
          setLoggedInUser(email);
        }
      } else {
        setMessage(data.detail || 'אירעה שגיאה');
        setIsError(true);
      }
    } catch (err) {
      setMessage('לא ניתן להתחבר לשרת');
      setIsError(true);
    }
  };

  // אם המשתמש מחובר — מציגים מסך ברוך הבא
  if (window.location.pathname === '/display') return <Board server={SERVER_URL} />;
  if (loggedInUser) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <h1 style={styles.title}>✅ ברוך הבא!</h1>
          <p style={{ textAlign: 'center', color: '#555' }}>{loggedInUser}</p>
          <a href="/display">פתיחת המסך הציבורי</a>
          <Events server={SERVER_URL} email={loggedInUser} password={password} />
          <Prayers server={SERVER_URL} email={loggedInUser} password={password} />
          <button
            style={styles.button}
            onClick={() => { setLoggedInUser(null); setEmail(''); setPassword(''); setMessage(''); }}
          >
            התנתק
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>
          {mode === 'login' ? '🔐 כניסה' : '📝 הרשמה'}
        </h1>

        <input
          style={styles.input}
          type="email"
          placeholder="כתובת מייל"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          style={styles.input}
          type="password"
          placeholder="סיסמה"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <a href="/display">פתיחת המסך הציבורי</a>
        <button style={styles.button} onClick={handleSubmit}>
          {mode === 'login' ? 'כניסה' : 'הרשמה'}
        </button>

        {message && (
          <p style={{ color: isError ? 'red' : 'green', textAlign: 'center', marginTop: 12 }}>
            {message}
          </p>
        )}

        <p style={{ textAlign: 'center', marginTop: 16, color: '#666' }}>
          {mode === 'login' ? 'אין לך חשבון? ' : 'כבר רשום? '}
          <span
            style={{ color: '#4f46e5', cursor: 'pointer', textDecoration: 'underline' }}
            onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage(''); }}
          >
            {mode === 'login' ? 'הירשם כאן' : 'כנס כאן'}
          </span>
        </p>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#f0f2f5',
    fontFamily: 'Arial, sans-serif',
    direction: 'rtl'
  },
  card: {
    background: 'white',
    padding: '40px',
    borderRadius: '12px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
    width: '360px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  title: {
    textAlign: 'center',
    color: '#1a1a2e',
    marginBottom: '8px'
  },
  input: {
    padding: '12px',
    borderRadius: '8px',
    border: '1px solid #ddd',
    fontSize: '16px',
    outline: 'none',
    textAlign: 'right'
  },
  button: {
    padding: '12px',
    background: '#4f46e5',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    cursor: 'pointer',
    marginTop: '4px'
  }
};

export default App;



