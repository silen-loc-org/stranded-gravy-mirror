// Everything that changes on the client goes through this one event target:
// 'state' (server snapshot), 'log' (server message), 'toast' (local message),
// and 'lost' (the server no longer knows this player).
export const bus = new EventTarget();

export function emit(type, detail) {
  bus.dispatchEvent(new CustomEvent(type, { detail }));
}
