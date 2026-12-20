import { createContext, useContext, useEffect, useState } from 'react';
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import CallMedia from './CallMedia.jsx';
import { reverbConnectionOptions } from '../reverbConnection.js';

const VideoCallContext = createContext(null);

function requestHeaders() {
  const headers = { Accept: 'application/json' };
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith('XSRF-TOKEN='));

  if (cookie) {
    headers['X-XSRF-TOKEN'] = decodeURIComponent(
      cookie.slice('XSRF-TOKEN='.length),
    );
  }

  return headers;
}

async function callRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...requestHeaders(), ...options.headers },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.message || `Call request failed (${response.status}).`);
  }

  return data;
}

function sendCallSignal(callId, signal) {
  return callRequest(`/api/video-calls/${callId}/signal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(signal),
  });
}

function mergeCall(current, update) {
  if (!current) return update;

  const currentId = Number(current.id);
  const updatedId = Number(update.id);

  if (updatedId < currentId) return current;

  if (
    updatedId === currentId &&
    current.status !== 'ringing' &&
    update.status === 'ringing'
  ) {
    return current;
  }

  return update;
}

export function VideoCallProvider({ userId, children }) {
  const [call, setCall] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [signalChannel, setSignalChannel] = useState(null);

  const key = import.meta.env.VITE_REVERB_APP_KEY;

  useEffect(() => {
    if (!userId || !key) return;

    const controller = new AbortController();
    let updates = 0;

    async function loadActiveCall() {
      const version = updates;

      try {
        const data = await callRequest('/api/video-calls/active', {
          signal: controller.signal,
        });

        if (!controller.signal.aborted && version === updates && data.call) {
          setCall((current) => mergeCall(current, data.call));
        }
      } catch (error) {
        if (!controller.signal.aborted) setError(error.message);
      }
    }

    window.Pusher = Pusher;

    const echo = new Echo({
      broadcaster: 'reverb',
      key,
      ...reverbConnectionOptions(),
      channelAuthorization: {
        endpoint: '/api/broadcasting/auth',
        transport: 'ajax',
        headersProvider: requestHeaders,
      },
    });

    const channel = echo.private(`App.Models.User.${userId}`);

    channel
      .listen('.video-call.updated', (update) => {
        updates += 1;
        setCall((current) => mergeCall(current, update));
      })
      .subscribed(() => {
        setSignalChannel(channel);
        void loadActiveCall();
      });

    return () => {
      controller.abort();
      echo.disconnect();
    };
  }, [userId, key]);

  const visibleCall = userId && call &&
    [call.caller_id, call.recipient_id].some((id) => String(id) === String(userId))
    ? call
    : null;

  const isRinging = visibleCall?.status === 'ringing';
  const isAccepted = visibleCall?.status === 'accepted';
  const isIncoming = isRinging && String(visibleCall.recipient_id) === String(userId);

  async function startCall(conversationId) {
    setBusy(true);
    setError('');

    try {
      const update = await callRequest(
        `/api/conversations/${conversationId}/video-calls`,
        { method: 'POST' },
      );
      setCall((current) => mergeCall(current, update));
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeCall(action) {
    setBusy(true);
    setError('');

    try {
      const update = await callRequest(`/api/video-calls/${visibleCall.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      setCall((current) => mergeCall(current, update));
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  function closePanel() {
    setCall(null);
    setError('');
  }

  return (
    <VideoCallContext.Provider value={{ startCall, busy: busy || isRinging || isAccepted }}>
      {children}

      {userId && (visibleCall || error) && (
        <aside className="video-call-panel" aria-label="Video call">
          {isIncoming && <strong>Incoming video call</strong>}
          {isRinging && !isIncoming && <strong>Calling…</strong>}

          {isAccepted && signalChannel && (
            <CallMedia
              key={visibleCall.id}
              callId={visibleCall.id}
              channel={signalChannel}
              isCaller={String(visibleCall.caller_id) === String(userId)}
              sendSignal={sendCallSignal}
            />
          )}

          {visibleCall?.status === 'declined' && <strong>Call declined</strong>}
          {visibleCall?.status === 'ended' && <strong>Call ended</strong>}
          {visibleCall?.status === 'missed' && <strong>Missed call</strong>}

          {error && <p role="alert">{error}</p>}

          <div className="video-call-actions">
            {isIncoming && (
              <>
                <button type="button" disabled={busy} onClick={() => void changeCall('accept')}>
                  Accept
                </button>
                <button type="button" disabled={busy} onClick={() => void changeCall('decline')}>
                  Decline
                </button>
              </>
            )}

            {((isRinging && !isIncoming) || isAccepted) && (
              <button type="button" disabled={busy} onClick={() => void changeCall('end')}>
                {isRinging ? 'Cancel call' : 'End call'}
              </button>
            )}

            {!isRinging && !isAccepted && (
              <button type="button" onClick={closePanel}>Close</button>
            )}
          </div>
        </aside>
      )}
    </VideoCallContext.Provider>
  );
}

export function VideoCallButton({ conversationId }) {
  const { startCall, busy } = useContext(VideoCallContext);

  return (
    <button type="button" disabled={busy} onClick={() => void startCall(conversationId)}>
      Video call
    </button>
  );
}