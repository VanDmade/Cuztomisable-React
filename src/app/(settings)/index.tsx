// src/app/(settings)/index.tsx
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FormScreen, ListItem, ListTitle } from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { useMessage } from '../../contexts/MessageContext';
import { useSettings } from '../../contexts/SettingsContext';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useNavigateTo } from '../../hooks/useNavigateTo';
import { useConfig } from '../../providers/ConfigProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { imageDefault as themeImages } from '../../theme/images';
import { appVersionWithBuild } from '../../utils/appVersion';

export default function SettingsScreen({ profileImageSource }: { profileImageSource?: any }) {
    const theme = useTheme();
    const config = useConfig();
    const router = useRouter();
    const navigateTo = useNavigateTo();
    const { busy, runAction } = useAsyncAction();
    const { showMessage } = useMessage();
    const { user, refreshUser, logout } = useAuth();
    const { updateTwoFactor } = useSettings();
    const [twoFactor, setTwoFactor] = useState<boolean>(user?.mfa ?? false);

    useEffect(() => {
        (async () => {
            await refreshUser();
        })();
    }, []); 
    useEffect(() => {
        setTwoFactor(user?.multi_factor_authentication ?? false);
    }, [user]);

    const handleLogout = async () => {
        await logout();
        router.replace('/login');
    };

    const handleTwoFactor = async (value: boolean) => {
        return runAction(async () => {
            setTwoFactor(value);
            return updateTwoFactor(value).then((data) => {
                if (value !== data.enabled) {
                    setTwoFactor(data.enabled);
                }
                showMessage(data.message, 'success');
                return refreshUser();
            });
        }, 2500).catch((err) => {
            setTwoFactor(!value);
        });
    };

    // Their own name (the real one - it's their settings), and when they signed up
    const name = user?.name || user?.username || '';
    const joinDate = user?.created_at ? new Date(user.created_at).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric', year: 'numeric' }) : null;

    return (
        <FormScreen paddingTop="{0}">
            {() => (
                <ScrollView contentContainerStyle={theme.utils.pbsm}>
                    <View style={[styles.headerRow, theme.utils.pmd]}>
                        <Image
                            source={user?.image ? {uri: user.image} : (profileImageSource || themeImages.profile)}
                            style={[styles.image, {borderColor: theme.color.primary}]}
                            resizeMode="contain" />
                        <View style={[styles.headerTextWrapper]}>
                            <Text style={[styles.name, { color: theme.color.text }]}>{name}</Text>
                            {!!joinDate && <Text style={[styles.description, { color: theme.color.text }]}>Join Date: {joinDate}</Text>}
                        </View>
                    </View>
                    <ListTitle title="My Account"></ListTitle>
                    <ListItem title="Edit Profile" onPress={() => navigateTo('/(settings)/profile')} />
                    <ListItem title="Change Password" onPress={() => navigateTo('/(settings)/password')} />
                    <ListItem
                        title="Two Factor Authentication"
                        subtitle={twoFactor ? 'Enabled' : 'Disabled'}
                        toggle={twoFactor}
                        onToggle={handleTwoFactor}
                        busy={busy} />
                    {(config.accountItems ?? []).map((item: { title: string; subtitle?: string; href: string }) => (
                        <ListItem key={item.href} title={item.title} subtitle={item.subtitle} onPress={() => navigateTo(item.href)} />
                    ))}

                    <ListTitle title="App"></ListTitle>
                    {(config.settingsItems ?? []).map((item: { title: string; subtitle?: string; href: string }) => (
                        <ListItem key={item.href} title={item.title} subtitle={item.subtitle} onPress={() => navigateTo(item.href)} />
                    ))}
                    <ListItem title="Appearance" subtitle={theme.mode.charAt(0).toUpperCase() + theme.mode.slice(1)} onPress={() => navigateTo('/(settings)/appearance')} />
                    {!!config.push?.enabled && (
                        <ListItem title="Notifications" onPress={() => navigateTo('/(settings)/notifications')} />
                    )}
                    {/* Only with somewhere to rate it (config.rateUrl) */}
                    {!!config.rateUrl && (
                        <ListItem title="Rate this App" onPress={() => Linking.openURL(config.rateUrl as string).catch(() => {})} />
                    )}
                    <ListItem title="Privacy Policy" subtitle={`Last Updated: ${config.privacyPolicyLastUpdated}`} onPress={() => navigateTo('/(settings)/privacy')} />
                    <ListItem title={`About ${config.appName}`} onPress={() => navigateTo('/(settings)/about')} />
                    <ListItem title={`Version: ${appVersionWithBuild(config.version)}`} />

                    <ListTitle title="Account Actions"></ListTitle>
                    <ListItem title="Logout" onPress={handleLogout} danger />
                </ScrollView>
            )}
        </FormScreen>
    );
}

const styles = StyleSheet.create({
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    image: {
        width: 86,
        height: 86,
        marginRight: 12,
        borderWidth: 2,
        borderRadius: 50,
    },
    headerTextWrapper: {
        flexShrink: 1,
    },
    name: {
        fontSize: 18,
        marginBottom: 4,
    },
    description: {
        fontSize: 14,
    },
});
