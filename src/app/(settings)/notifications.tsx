// src/app/(settings)/notifications.tsx
// Notifications on this phone, and a switch for each kind the app sends (the backend's config('cuztomisable.push.types')).
import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react';
import { AppState, Linking, ScrollView, Text, View } from 'react-native';

import { FormHeader, FormScreen, ListItem, ListTitle, Loading } from '../../components';
import { useMessage } from '../../contexts/MessageContext';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useNavigateTo } from '../../hooks/useNavigateTo';
import { useConfig } from '../../providers/ConfigProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { disablePush, enablePush, getPushSettings, pushStatus, setPushType, type PushStatus, type PushType } from '../../services/push.service';

// [words](/path) - the path can have brackets of its own, as in /(settings)/about
const LINK = /\[([^\]]+)\]\((\/(?:\([^)]*\)|[^()])*)\)/;

export default function NotificationsScreen() {
    const theme = useTheme();
    const config = useConfig();
    const { showMessage } = useMessage();
    const { busy, runAction } = useAsyncAction();
    const navigateTo = useNavigateTo();
    const [status, setStatus] = useState<PushStatus | null>(null);
    // null - not loaded yet
    const [types, setTypes] = useState<PushType[] | null>(null);
    const [failed, setFailed] = useState(false);

    const refreshStatus = useCallback(() => {
        pushStatus().then(setStatus).catch(() => setStatus('unavailable'));
    }, []);
    const loadTypes = useCallback(() => {
        setFailed(false);
        getPushSettings().then((settings) => setTypes(settings.types)).catch(() => setFailed(true));
    }, []);
    useEffect(() => {
        refreshStatus();
        loadTypes();
        // Back from the phone's settings - they may have allowed them there
        const appState = AppState.addEventListener('change', (next) => {
            if (next === 'active') {
                refreshStatus();
            }
        });
        return () => appState.remove();
    }, [refreshStatus, loadTypes]);

    const toggle = (on: boolean) => runAction(async () => {
        try {
            const next = on ? await enablePush() : await disablePush();
            setStatus(next);
        } catch (error) {
            console.warn('Push notifications:', error);
            showMessage(`Couldn't turn notifications ${on ? 'on' : 'off'} - try again`, 'danger');
            refreshStatus();
        }
    });

    const toggleType = async (type: PushType, on: boolean) => {
        const show = (enabled: boolean) => setTypes((all) => (all ?? []).map((each) => (each.key === type.key ? { ...each, enabled } : each)));
        show(on);
        try {
            await setPushType(type.key, on);
        } catch {
            show(!on);
            showMessage("Couldn't save that - try again", 'danger');
        }
    };

    // A description with its links - [words](/path) opens that page
    const described = (description: string): ReactNode => description.split(LINK).map((part, index, parts) => {
        // split() gives the text, then each link's words and path: text, words, path, text...
        if (index % 3 === 2) {
            return null;
        }
        return index % 3 === 0 ? part : (
            <Text key={index} onPress={() => navigateTo(parts[index + 1])} accessibilityRole="link" style={{ fontWeight: '700', textDecorationLine: 'underline' }}>
                {part}
            </Text>
        );
    });

    // Both the phone and the server have answered - nothing's shown until then, so no switch jumps
    const loading = status === null || (types === null && !failed);
    // One that wouldn't be sent whatever it's set to - they're off for this phone, or the one it's under is off
    const unused = (type: PushType) => status !== 'on' || (!!type.parent && types?.find((each) => each.key === type.parent)?.enabled === false);

    return (
        <FormScreen paddingTop={20}>
            {() => loading ? (
                <View style={theme.styles.flex}>
                    <View style={theme.utils.pxmd}>
                        <FormHeader theme={theme} title="Notifications" />
                    </View>
                    <Loading size={96} />
                </View>
            ) : (
                <ScrollView contentContainerStyle={theme.utils.pbsm}>
                    <View style={[theme.utils.pxmd, theme.utils.pbsm]}>
                        <FormHeader theme={theme} title="Notifications" />
                        {status === 'unavailable' && (
                            <Text style={[theme.typography.variants.muted, theme.utils.mtmd, { textAlign: 'center' }]}>
                                {`Notifications aren't available in this version of ${config.appName}.`}
                            </Text>
                        )}
                    </View>
                    {/* Turned down before - the phone won't let the app ask again */}
                    {status === 'blocked' && (
                        <ListItem
                            title="Allow Notifications"
                            subtitle="They're blocked in your phone's settings"
                            onPress={() => Linking.openSettings().catch(() => {})} />
                    )}
                    {status !== 'blocked' && (
                        <ListItem title="Push Notifications" toggle={status === 'on'} onToggle={toggle} busy={busy} disabled={status === 'unavailable'} />
                    )}
                    {failed && <ListItem title="Couldn't Load Your Settings" subtitle="Tap to try again" onPress={loadTypes} />}
                    {(types ?? []).map((type, index, all) => (
                        <Fragment key={type.key}>
                            {!!type.group && type.group !== all[index - 1]?.group && <ListTitle title={type.group} />}
                            <ListItem
                                title={type.title}
                                subtitle={type.description ? described(type.description) : undefined}
                                toggle={type.enabled}
                                disabled={unused(type)}
                                onToggle={(on: boolean) => toggleType(type, on)} />
                        </Fragment>
                    ))}
                </ScrollView>
            )}
        </FormScreen>
    );
}
