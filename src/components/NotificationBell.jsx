import { useEffect, useState } from 'react';
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

function requestHeaders() {
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith('XSRF-TOKEN='));

  const headers = { Accept: 'application/json' };

  if (cookie) {
    headers['X-XSRF-TOKEN'] = decodeURIComponent(
      cookie.slice('XSRF-TOKEN='.length),
    );
  }

  return headers;
}

export default function NotificationBell({ onOpenConversation }) {
  const [inbox, setInbox] = useState(null);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let echo;
    let latestRequest = 0;

    async function refresh() {
      const requestId = ++latestRequest;

      try {
        const response = await fetch('/api/notifications', {
          headers: requestHeaders(),
          signal,
        });

        if (!response.ok) throw new Error('Could not load notifications.');

        const data = await response.json();
        if (!signal.aborted && requestId === latestRequest) {
          setInbox(data);
        }
      } catch (error) {
        if (!signal.aborted && requestId === latestRequest) {
          setError(error.message);
        }
      }
    }

    async function connect() {
      try {
        const response = await fetch('/api/me', {
          headers: requestHeaders(),
          signal,
        });

        if (response.status === 401) return;
        if (!response.ok) throw new Error('Could not load your account.');

        const user = await response.json();
        if (signal.aborted) return;

        void refresh();

        const key = import.meta.env.VITE_REVERB_APP_KEY;
        if (!key) return;

        window.Pusher = Pusher;
        echo = new Echo({
          broadcaster: 'reverb',
          key,
          wsHost: window.location.hostname,
          wsPort: 8080,
          forceTLS: false,
          enabledTransports: ['ws'],
          channelAuthorization: {
            endpoint: '/api/broadcasting/auth',
            transport: 'ajax',
            headersProvider: requestHeaders,
          },
        });

        echo.private(`App.Models.User.${user.id}`)
          .notification(() => void refresh())
          .subscribed(() => void refresh());
      } catch (error) {
        if (!signal.aborted) setError(error.message);
      }
    }

    void connect();
    return () => {
      controller.abort();
      echo?.disconnect();
    };
  }, []);

  async function openNotification(item) {
    setOpening(true);
    setError('');

    try {
      if (!item.read_at) {
        const response = await fetch(`/api/notifications/${item.id}/read`, {
          method: 'PATCH',
          headers: requestHeaders(),
        });

        if (!response.ok) throw new Error('Could not mark notification as read.');

        setInbox((current) => ({
          ...current,
          unread_count: Math.max(0, current.unread_count - 1),
          notifications: current.notifications.map((notification) =>
            notification.id === item.id
              ? { ...notification, read_at: new Date().toISOString() }
              : notification,
          ),
        }));
      }

      onOpenConversation(item.data.conversation_id);
    } catch (error) {
      setError(error.message);
    } finally {
      setOpening(false);
    }
  }

  if (!inbox) return error ? <span role="alert">{error}</span> : null;

  return (
    <details className="notification-bell">
      <summary
  className="notification-icon"
  aria-label={`Notifications, ${inbox.unread_count} unread`}
  title="Notifications"
>
  <span aria-hidden="true">🔔</span>

  {inbox.unread_count > 0 && (
    <span className="notification-count" aria-hidden="true">
      {inbox.unread_count > 99 ? '99+' : inbox.unread_count}
    </span>
  )}
</summary>
      <div className="notification-menu">
        {inbox.notifications.length === 0 && <p>No notifications yet.</p>}

        {inbox.notifications.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={opening}
            onClick={() => void openNotification(item)}
          >
            {!item.read_at && <strong>New · </strong>}
            {item.data.kind === 'missed_video_call' ? (
  <>Missed video call from <bdi>{item.data.sender_name}</bdi></>
) : (
  <><bdi>{item.data.sender_name}</bdi> sent you a message</>
)}
          </button>
        ))}

        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  );
}