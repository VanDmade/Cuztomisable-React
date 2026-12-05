// The headers every request to the server carries - axios's (api.ts) and the login renewal's own fetch
// (interceptors.ts). The backend turns away a mobile request without the User-Agent.
import { Platform } from 'react-native';

import { getConfig } from '../providers/ConfigProvider';
import { userAgentVersion } from '../utils/appVersion';

export function clientHeaders(): Record<string, string> {
    const config = getConfig();
    const device = Platform.OS === 'android' ? 'Android' : Platform.OS === 'ios' ? 'iOS' : 'Other';
    return {
        'X-App-Platform': 'mobile',
        // "PRQuest/v1.0.0 (Android)"
        'User-Agent': `${config.appName}/${userAgentVersion(config.version)} (${device})`,
        Accept: 'application/json',
    };
}
