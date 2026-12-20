import { createContext, useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ConversationChat } from './Chat.jsx';
import NotificationBell from './NotificationBell.jsx';
import { VideoCallProvider } from './VideoCall.jsx';

const ChatDockContext = createContext(null);
const jsonHeaders = { Accept: 'application/json' };

export function ChatDockProvider({ children }) {
  const { pathname } = useLocation();
  const [user, setUser] = useState(undefined);
  const [panel, setPanel] = useState(null);
  const [minimized, setMinimized] = useState(false);
  const [conversations, setConversations] = useState(null);
  const [inboxError, setInboxError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/me', { headers: jsonHeaders, signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((account) => {
        if (!controller.signal.aborted) setUser(account);
      })
      .catch(() => {
        if (!controller.signal.aborted) setUser(null);
      });

    return () => controller.abort();
  }, [pathname]);

  useEffect(() => {
    if (!user || panel !== 'inbox') return;

    const controller = new AbortController();

    fetch('/api/conversations', {
      headers: jsonHeaders,
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load conversations.');
        return response.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setConversations(
            Array.isArray(data) ? data : data.conversations ?? data.data ?? [],
          );
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setInboxError('Could not load conversations.');
        }
      });

    return () => controller.abort();
  }, [user, panel]);

  function openInbox() {
    setInboxError('');
    setPanel('inbox');
    setMinimized(false);
  }

  function openConversation(id) {
    setPanel(String(id));
    setMinimized(false);
  }

  function clearSession() {
    setUser(null);
    setPanel(null);
    setConversations(null);
    setInboxError('');
  }

  return (
    <ChatDockContext.Provider value={{ user, openInbox, openConversation, clearSession }}>
      <VideoCallProvider userId={user?.id}>
        {children}

        {user && panel && (
          <aside className="chat-dock" aria-label="Messages">
            <header className="chat-dock-header">
              <strong>{panel === 'inbox' ? 'Messages' : 'Conversation'}</strong>

              <div>
                {panel !== 'inbox' && !minimized && (
                  <button
                    type="button"
                    className="messages-icon"
                    onClick={openInbox}
                    aria-label="Messages"
                    title="Messages"
                  >
                    <span aria-hidden="true">💬</span>
                  </button>
                )}

                <button type="button" onClick={() => setMinimized(!minimized)}>
                  {minimized ? 'Open' : 'Minimize'}
                </button>

                <button type="button" onClick={() => setPanel(null)}>
                  Close
                </button>
              </div>
            </header>

            <div className="chat-dock-content" hidden={minimized}>
              {panel === 'inbox' ? (
                <>
                  {inboxError && <p role="alert">{inboxError}</p>}
                  {!inboxError && !conversations && <p>Loading…</p>}
                  {conversations?.length === 0 && <p>No conversations yet.</p>}

                  {conversations?.map((conversation) => (
                    <button
                      className="chat-dock-item"
                      key={conversation.id}
                      type="button"
                      onClick={() => openConversation(conversation.id)}
                    >
                      {conversation.property?.title || `Conversation #${conversation.id}`}
                    </button>
                  ))}
                </>
              ) : (
                <ConversationChat key={panel} id={panel} embedded />
              )}
            </div>
          </aside>
        )}
      </VideoCallProvider>
    </ChatDockContext.Provider>
  );
}

export function AccountNav() {
  const { user, openInbox, openConversation, clearSession } = useContext(ChatDockContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  async function signOut() {
    setError('');

    const cookie = document.cookie
      .split('; ')
      .find((entry) => entry.startsWith('XSRF-TOKEN='));
    const headers = { ...jsonHeaders };

    if (cookie) {
      headers['X-XSRF-TOKEN'] = decodeURIComponent(
        cookie.slice('XSRF-TOKEN='.length),
      );
    }

    try {
      const response = await fetch('/api/logout', { method: 'POST', headers });
      if (!response.ok && response.status !== 401) throw new Error();

      clearSession();
      navigate('/');
    } catch {
      setError('Could not sign out.');
    }
  }

  if (user === undefined) return null;

  if (!user) {
    return (
      <Link
        to="/login"
        state={{ returnTo: location.pathname + location.search + location.hash }}
      >
        Sign in
      </Link>
    );
  }

  return (
    <div className="account-nav">
      <bdi>{user.name}</bdi>

      <button
        type="button"
        className="messages-icon"
        onClick={openInbox}
        aria-label="Messages"
        title="Messages"
      >
        <span aria-hidden="true">💬</span>
      </button>

      <NotificationBell onOpenConversation={openConversation} />

      <button type="button" onClick={signOut}>
        Sign out
      </button>

      {error && <span role="alert">{error}</span>}
    </div>
  );
}