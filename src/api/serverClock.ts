// How far off this phone's clock is from the server's - learned from the Date header on the server's replies. Every
// request also sends the phone's own time (X-Client-Time), so the server can move the times the phone sends onto its
// clock (the backend's App\Support\ClientClock). The app uses serverNow() wherever it compares its own times with the
// server's - e.g. whether an activity started before or after a race went out.
let offsetMs = 0;

// Seconds-precise (that's all a Date header has) - only changed when it's clearly off, so it doesn't jitter
const IGNORE_UNDER_MS = 2000;

export function noteServerDate(header: string | null | undefined, sentAt: number, receivedAt: number): void {
    if (!header) {
        return;
    }
    const server = Date.parse(header);
    if (Number.isNaN(server)) {
        return;
    }
    // The server stamped its reply somewhere between sending and receiving - the middle is the best guess
    const measured = server - (sentAt + receivedAt) / 2;
    offsetMs = Math.abs(measured) < IGNORE_UNDER_MS ? 0 : measured;
}

// Milliseconds to add to this phone's clock to get the server's
export function serverClockOffsetMs(): number {
    return offsetMs;
}

// Now, by the server's clock
export function serverNow(): number {
    return Date.now() + offsetMs;
}

// A time taken on this phone (epoch ms), on the server's clock
export function toServerTime(phoneTime: number): number {
    return phoneTime + offsetMs;
}
