// The page's end of live updates (#3): listens to the server's event stream
// (server/events.js) and hands each change to `onChange`. Not used in
// read-only mode: there is no server to listen to.
//
// The browser reconnects by itself when the stream drops (e.g. the server
// restarted). Changes made meanwhile were missed, so `onReconnect` is called
// once the stream is back.

/**
 * @param {(change: { scenario, file, version } | { index: true }) => void} onChange
 * @param {{ onReconnect?: () => void }} [options]
 * @returns {() => void} stop listening
 */
export function listenForChanges(onChange, { onReconnect } = {}) {
  const source = new EventSource('/api/events');
  let connected = false;
  source.addEventListener('ready', () => {
    if (connected) onReconnect?.();
    connected = true;
  });
  source.addEventListener('change', (event) => onChange(JSON.parse(event.data)));
  return () => source.close();
}
