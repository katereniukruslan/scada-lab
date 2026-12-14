// State of the one SignalR connection to the server (ADR-0006, ADR-0014: core/realtime).
// The connection indicator in layout shows it; the SignalR client that sets it comes with TelemetryStream.

/** Every state the connection can be in. */
export const CONNECTION_STATES = ['connected', 'reconnecting', 'disconnected'] as const;

export type ConnectionState = (typeof CONNECTION_STATES)[number];
