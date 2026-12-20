import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

export default function Login() {
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin(event) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const credentials = {
      email: String(form.get('email') ?? '').trim(),
      password: String(form.get('password') ?? ''),
    };

    setSending(true);
    setError('');

    try {
      const csrfResponse = await fetch('/sanctum/csrf-cookie', {
        headers: { Accept: 'application/json' },
      });

      if (!csrfResponse.ok) {
        throw new Error('Could not start sign-in. Please try again.');
      }

      const cookie = document.cookie
        .split('; ')
        .find((entry) => entry.startsWith('XSRF-TOKEN='));

      if (!cookie) {
        throw new Error('Could not start sign-in. Please refresh and try again.');
      }

      const response = await fetch('/api/login', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-XSRF-TOKEN': decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)),
        },
        body: JSON.stringify(credentials),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || 'Could not sign in. Please try again.');
      }

      navigate('/', { replace: true });
    } catch (error) {
      setError(error.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <Link to="/" className="login-back">← Back to home</Link>
        <h1>Sign in to Elevate Properties</h1>

        <form className="login-form" onSubmit={handleLogin}>
          <label htmlFor="login-email">Email</label>
          <input id="login-email" name="email" type="email" autoComplete="username" required />

          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />

          {error && <p className="login-error" role="alert">{error}</p>}

          <button type="submit" disabled={sending}>
            {sending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </main>
  );
}