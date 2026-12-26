export function socketOfAttempt() {
    const sockets: WebSocket[] = [];

    class AttemptSocket extends WebSocket {
        public constructor(url: string | URL, protocols?: string | string[]) {
            super(url, protocols);
            sockets.push(this);
        }
    }

    return {
        WebSocket: AttemptSocket,
        giveUp: (): void => {
            for (const socket of sockets) {
                if (socket.readyState === WebSocket.CONNECTING) {
                    socket.close();
                }
            }
        },
    };
}
