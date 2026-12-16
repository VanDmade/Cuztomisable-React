// cuztomisable/services/push.service.ts
// Push notifications on this phone - asking for permission, telling the server where to send them, and the kinds the
// user's turned on or off. Matches the backend package's /push routes (docs/14-push-notifications.md).
//
// They only work in the app's own build: Expo Go can't receive them, and on Android it throws as soon as
// expo-notifications is loaded. So it's loaded here, when it's first needed and only where it'll work - everywhere else
// pushStatus() is 'unavailable' and the rest does nothing.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { getApi as api } from '../api/api';
import { getConfig } from '../providers/ConfigProvider';

// The token this phone was last registered with, to take it off again
const TOKEN_KEY = 'cuztomisable.push.token';
// They turned notifications off for this phone in Settings - so it isn't registered again on the next launch
const OFF_KEY = 'cuztomisable.push.off';

type NotificationsModule = typeof import('expo-notifications');

let loaded: NotificationsModule | null | undefined;

// expo-notifications, or null where it can't work (Expo Go, the web, or a build made before it was added)
export function pushModule(): NotificationsModule | null {
    if (loaded === undefined) {
        loaded = null;
        if (Platform.OS !== 'web' && !isRunningInExpoGo() && requireOptionalNativeModule('ExpoPushTokenManager')) {
            try {
                loaded = require('expo-notifications') as NotificationsModule;
            } catch (error) {
                console.warn('Push notifications could not be loaded:', error);
            }
        }
    }
    return loaded ?? null;
}

// on / off - off for this phone, or not asked yet; blocked - turned down, so only the phone's own settings can allow it
export type PushStatus = 'unavailable' | 'on' | 'off' | 'blocked';

export type PushType = {
    key: string;
    // The heading it's shown under
    group: string | null;
    title: string;
    description: string | null;
    // Another type's key - with that one off, this one's never sent
    parent: string | null;
    enabled: boolean;
};

export type PushSettings = {
    // Off on the server - nothing's sent to anyone
    enabled: boolean;
    types: PushType[];
};

const turnedOn = () => !!getConfig().push?.enabled;

export async function pushStatus(): Promise<PushStatus> {
    const notifications = pushModule();
    if (!notifications || !turnedOn()) {
        return 'unavailable';
    }
    const permission = await notifications.getPermissionsAsync();
    if (!permission.granted) {
        return permission.canAskAgain ? 'off' : 'blocked';
    }
    return (await AsyncStorage.getItem(OFF_KEY)) ? 'off' : 'on';
}

// Tells the server about this phone. The token can change, so it's sent on every launch
async function register(notifications: NotificationsModule): Promise<void> {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api().post('/push/device', { token, platform: Platform.OS });
    await AsyncStorage.setItem(TOKEN_KEY, token);
}

// Android shows notifications through a channel, and won't ask for permission until there is one
async function prepareChannel(notifications: NotificationsModule): Promise<void> {
    if (Platform.OS === 'android') {
        await notifications.setNotificationChannelAsync('default', {
            name: 'Notifications',
            importance: notifications.AndroidImportance.HIGH,
        });
    }
}

// Registers this phone if they've already allowed notifications - never asks. Run on sign-in and every launch
// (PushNotifications)
export async function syncPush(): Promise<void> {
    const notifications = pushModule();
    if (notifications && (await pushStatus()) === 'on') {
        await prepareChannel(notifications);
        await register(notifications);
    }
}

// Turns notifications on for this phone, asking for permission if need be. Throws if the phone couldn't be registered
export async function enablePush(): Promise<PushStatus> {
    const notifications = pushModule();
    if (!notifications || !turnedOn()) {
        return 'unavailable';
    }
    await prepareChannel(notifications);
    let permission = await notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
        permission = await notifications.requestPermissionsAsync();
    }
    if (!permission.granted) {
        return permission.canAskAgain ? 'off' : 'blocked';
    }
    await register(notifications);
    await AsyncStorage.removeItem(OFF_KEY);
    return 'on';
}

// Takes this phone off the server's list. Run on logout too, so the next person to use it doesn't get their notifications
export async function removePushDevice(): Promise<void> {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) {
        await api().delete('/push/device', { data: { token } });
        await AsyncStorage.removeItem(TOKEN_KEY);
    }
}

// Turns notifications off for this phone, and keeps them off
export async function disablePush(): Promise<PushStatus> {
    await removePushDevice();
    await AsyncStorage.setItem(OFF_KEY, '1');
    return pushStatus();
}

// The kinds of notification the app sends, and whether each is on for this user (on every phone they have)
export async function getPushSettings(): Promise<PushSettings> {
    const { data } = await api().get('/push');
    return { enabled: !!data?.enabled, types: data?.types ?? [] };
}

export async function setPushType(type: string, enabled: boolean): Promise<PushType[]> {
    const { data } = await api().post('/push/preference', { type, enabled });
    return data?.types ?? [];
}
