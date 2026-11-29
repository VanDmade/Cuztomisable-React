import axios, { AxiosInstance } from 'axios';
import { userAgentVersion } from '../utils/appVersion';
import { Platform } from 'react-native';
import { getConfig } from '../providers/ConfigProvider'; // 👈 add this
import { attachInterceptors } from './interceptors';

export function getApi(): AxiosInstance {
    const config = getConfig();

    const DEVICE_TYPE =
        Platform.OS === 'android'
            ? 'Android'
            : Platform.OS === 'ios'
            ? 'iOS'
            : 'Other';
    const api = axios.create({
        baseURL: config.baseUrl,
        timeout: config.requestTimeoutMs,
        headers: {
            'X-App-Platform': 'mobile',
            // "PRQuest/v1.0.0 (Android)" - the backend turns away a mobile request without it
            'User-Agent': `${config.appName}/${userAgentVersion(config.version)} (${DEVICE_TYPE})`,
            Accept: 'application/json',
        },
    });
    attachInterceptors(api);
    return api;
}