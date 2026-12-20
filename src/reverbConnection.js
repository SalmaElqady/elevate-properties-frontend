export function reverbConnectionOptions() {
  return {
    wsHost: window.location.hostname,
    wsPort: 8080,
    wssPort: 443,
    forceTLS: window.location.protocol === 'https:',
    enabledTransports: ['ws', 'wss'],
  };
}