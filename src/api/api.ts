import axios, { AxiosInstance } from 'axios';

import { getConfig } from '../providers/ConfigProvider';
import { clientHeaders } from './headers';
import { attachInterceptors } from './interceptors';

export function getApi(): AxiosInstance {
    const config = getConfig();
    const api = axios.create({
        baseURL: config.baseUrl,
        timeout: config.requestTimeoutMs,
        headers: clientHeaders(),
    });
    attachInterceptors(api);
    return api;
}
