// The package's API client, for apps to import from '@vandmade/cuztomisable' (not from src/api/... - those paths can
// change)
export { getApi, getApi as api } from './api';
export { attachInterceptors, onSessionExpired, refreshAccessToken } from './interceptors';
export type { NormalizedError as ApiError } from './interceptors';
export { postMultipart, toFormData } from './multipart';
export { serverClockOffsetMs, serverNow, toServerTime } from './serverClock';

// (optional) tiny helpers so callers don't import axios types everywhere
export type { AxiosRequestConfig } from 'axios';
