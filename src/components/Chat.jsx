import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { VideoCallButton } from './VideoCall.jsx';

window.Pusher = Pusher;

function csrfHeaders() {
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith('XSRF-TOKEN='));

  return cookie
    ? { 'X-XSRF-TOKEN': decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) }
    : {};
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { Accept: 'application/json', ...options.headers },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.message || `Request failed (${response.status}).`);
  }

  return data;
}

function mergeMessages(current, incoming) {
  const byId = new Map(current.map((message) => [message.id, message]));

  for (const message of incoming) {
    byId.set(message.id, message);
  }

  return [...byId.values()].sort((first, second) => first.id - second.id);
}

export function ConversationChat({ id, embedded = false }) {
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [liveStatus, setLiveStatus] = useState('Connecting…');
  const endpoint = `/api/conversations/${id}/messages`;

  useEffect(() => {
    const controller = new AbortController();

    async function loadMessages() {
      try {
        const history = await requestJson(endpoint, { signal: controller.signal });

        if (!controller.signal.aborted) {
          setMessages((current) => mergeMessages(current, history));
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error.message);
        }
      }
    }

    void loadMessages();

    const key = import.meta.env.VITE_REVERB_APP_KEY;
    if (!key) {
      setLiveStatus('Missing VITE_REVERB_APP_KEY.');
      return () => controller.abort();
    }

    const echo = new Echo({
      broadcaster: 'reverb',
      key,
      wsHost: window.location.hostname,
      wsPort: 8080,
      forceTLS: false,
      enabledTransports: ['ws'],
      channelAuthorization: {
        endpoint: '/api/broadcasting/auth',
        transport: 'ajax',
        headersProvider: () => ({ Accept: 'application/json', ...csrfHeaders() }),
      },
    });

    echo.private(`conversations.${id}`)
      .listen('.message.sent', (message) => {
        setMessages((current) => mergeMessages(current, [message]));
      })
      .subscribed(() => {
        setLiveStatus('Live');
        void loadMessages();
      })
      .error(() => setLiveStatus('Could not join the live chat.'));

    return () => {
      controller.abort();
      echo.leave(`conversations.${id}`);
      echo.disconnect();
    };
  }, [endpoint, id]);

  async function handleSend(event) {
    event.preventDefault();
    const text = body.trim();
    if (!text || sending) return;

    setSending(true);
    setError('');

    try {
      const message = await requestJson(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...csrfHeaders() },
        body: JSON.stringify({ body: text }),
      });
      setMessages((current) => mergeMessages(current, [message]));
      setBody('');
    } catch (error) {
      setError(error.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="property-details">
      {!embedded && <Link to="/">Back to properties</Link>}
      <h1>Property conversation</h1>
      <VideoCallButton conversationId={id} />
      <p role="status">{liveStatus}</p>

      <ul className="chat-messages">
  {messages.map((message) => {
    const senderName = message.sender?.name?.trim();
    const initials = senderName
      ?.split(/\s+/)
      .slice(0, 2)
      .map((part) => Array.from(part)[0])
      .join('')
      .toUpperCase();

    return (
      <li key={message.id} className="chat-message">
        <span className="chat-avatar" aria-hidden="true">
          {initials || '?'}
        </span>
        <div className="chat-message-content">
          <strong dir="auto">{senderName || 'Unknown sender'}</strong>
          <div className="chat-message-body" dir="auto">{message.body}</div>
        </div>
      </li>
    );
  })}
</ul>
     <form className="chat-composer" onSubmit={handleSend}>
  <label className="chat-composer-label" htmlFor="chat-message">
    Your message
  </label>

  <textarea
    id="chat-message"
    placeholder="Write a message…"
    dir="auto"
    rows={2}
    value={body}
    onChange={(event) => setBody(event.target.value)}
    maxLength={2000}
    disabled={sending}
    required
  />

  <button type="submit" disabled={sending || !body.trim()}>
    {sending ? 'Sending…' : 'Send'}
  </button>
</form>

      {error && <p role="alert">{error}</p>}
    </main>
  );
}

export default function Chat() {
  const { id } = useParams();
  return <ConversationChat key={id} id={id} />;
}