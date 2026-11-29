// The app's version - config.version when the app sets one, otherwise the version it was built with (its Expo
// config). One place, so the User-Agent the backend checks (EnsureValidMobileAgent: "AppName/v1.0.0 (Android)") and
// Settings > Version always agree.
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// "1.2.0" - without a leading v
export function appVersion(configured?: string | null): string {
    const version = (configured || Constants.expoConfig?.version || '1.0.0').trim();
    return version.replace(/^v/i, '');
}

// "v1.2.0" - as the User-Agent carries it
export function userAgentVersion(configured?: string | null): string {
    return `v${appVersion(configured)}`;
}

// "1.2.0 (14)" - with the build number where there is one, for showing in Settings
export function appVersionWithBuild(configured?: string | null): string {
    const expo = Constants.expoConfig;
    const build = Platform.OS === 'ios' ? expo?.ios?.buildNumber : expo?.android?.versionCode;
    return build && !configured ? `${appVersion(configured)} (${build})` : appVersion(configured);
}
