// Looks after push notifications while the app's running - put one inside AuthProvider, next to the app's screens. It
// registers this phone once they're signed in (if they've allowed notifications - it never asks), shows ones that arrive
// with the app open, and opens the right screen when one's tapped: the notification's data.url, like '/challenge/12'.
// Draws nothing.
import { useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';

import { useAuth } from '../contexts/AuthContext';
import { useConfig } from '../providers/ConfigProvider';
import { pushModule, syncPush } from '../services/push.service';

// Where they're still on the way in - opening a screen now would be undone when the app moves on
const ENTRY = ['(auth)', '(onboarding)', '(questionnaire)'];

const quietly = (error: unknown) => console.warn('Push notifications:', error);

export function PushNotifications() {
    const config = useConfig();
    const router = useRouter();
    const segments = useSegments() as string[];
    const { signedIn, user } = useAuth();
    const enabled = !!config.push?.enabled;
    const userId = signedIn ? user?.id : null;
    // The screen a tapped notification opens, until it can be
    const [url, setUrl] = useState<string | null>(null);

    useEffect(() => {
        const notifications = enabled ? pushModule() : null;
        if (!notifications) {
            return;
        }
        // Without this, one that arrives while the app's open isn't shown at all
        notifications.setNotificationHandler({
            handleNotification: async () => ({
                shouldShowBanner: true,
                shouldShowList: true,
                shouldPlaySound: false,
                shouldSetBadge: false,
            }),
        });
        const opened = (response: { notification: { request: { content: { data?: Record<string, unknown> | null } } } } | null) => {
            const target = response?.notification.request.content.data?.url;
            // Only ever one of the app's own screens
            if (typeof target === 'string' && target.startsWith('/')) {
                setUrl(target);
            }
            // Handled - otherwise it's still the last one tapped the next time this runs
            notifications.clearLastNotificationResponse();
        };
        // The one that started the app, then any tapped from here on
        const first = notifications.getLastNotificationResponse();
        if (first) {
            opened(first);
        }
        const taps = notifications.addNotificationResponseReceivedListener(opened);
        return () => taps.remove();
    }, [enabled]);

    useEffect(() => {
        const notifications = enabled && userId ? pushModule() : null;
        if (!notifications) {
            return;
        }
        syncPush().catch(quietly);
        // The phone's been given a new token. Registering can announce the same one again, which would go round forever
        let last: unknown = null;
        const tokens = notifications.addPushTokenListener(({ data }) => {
            if (data !== last) {
                last = data;
                syncPush().catch(quietly);
            }
        });
        return () => tokens.remove();
    }, [enabled, userId]);

    // Once they're signed in and past the launch screen (which has no segments)
    const inside = !!userId && segments.length > 0 && !ENTRY.includes(segments[0]);
    useEffect(() => {
        if (url && inside) {
            setUrl(null);
            router.push(url as any);
        }
    }, [url, inside]);

    return null;
}
