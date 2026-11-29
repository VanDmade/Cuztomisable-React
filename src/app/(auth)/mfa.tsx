// src/app/(auth)/mfa.tsx
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Button, FormCheckbox, FormHeader, FormInput, FormScreen, LinkText } from '../../components';
import { useAuth } from '../../contexts/AuthContext';
import { useMessage } from '../../contexts/MessageContext';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useCountdown } from '../../hooks/useCountdown';
import { useConfig } from '../../providers/ConfigProvider';
import { useTheme } from '../../providers/ThemeProvider';

// The server's names for where the code goes (SendRequest: email, phone - or resend, the same place again)
type Channel = 'email' | 'phone';

// How long before the code can be sent again - the server's login.multi_factor_authentication.resend_after; asking
// sooner is turned down
const RESEND_AFTER_SECONDS = 60;

export default function MfaScreen() {
    const theme = useTheme();
    const config = useConfig();
    const router = useRouter();
    const { verifyMfaToken, sendMfaCode, finalizeMfa } = useAuth();
    const { busy, errors, runAction, setErrors } = useAsyncAction();
    const { showMessage } = useMessage();
    const { isDone, reset } = useCountdown(RESEND_AFTER_SECONDS);
    const { token } = useLocalSearchParams<{ token: string }>();
    const [channel, setChannel] = useState<Channel>('email');
    const [code, setCode] = useState('');
    const [email, setEmail] = useState<string | null>(null);
    const [phone, setPhone] = useState<string | null>(null);
    const [sent, setSent] = useState(false);
    // The sign-in link's no good (expired, or already used) - why, and a way back to log in
    const [failed, setFailed] = useState<string | null>(null);

    useEffect(() => {
        if (!token) {
            return;
        }

        let mounted = true;

        const run = async () => {
            try {
                const data = await verifyMfaToken(token);

                if (!mounted) {
                    return;
                }

                setEmail(data.email);
                setPhone(data.phone);

                // Already sent (an earlier try) - straight to typing it in
                if (data.sent) {
                    setSent(true);
                    return;
                }

                // Only one place it can go - send it there straight away rather than ask (it used to say it had been
                // sent without ever sending it)
                if (data.email == null || data.phone == null) {
                    const only: Channel = data.phone != null ? 'phone' : 'email';
                    setChannel(only);
                    try {
                        const sentData = await sendMfaCode(token, only);
                        if (mounted) {
                            showMessage(sentData.message ?? `The code was sent to ${data.phone ?? data.email}.`, 'success');
                        }
                    } catch (sendError: any) {
                        // Sent a moment ago, most likely - the code box still lets them type it in, or resend in a bit
                        if (mounted) {
                            showMessage(sendError?.message ?? "Couldn't send the code", 'danger');
                        }
                    }
                    if (mounted) {
                        setSent(true);
                        reset();
                    }
                }
            } catch (err: any) {
                if (!mounted) {
                    return;
                }
                setFailed(err?.message ?? 'This sign-in has expired - please log in again.');
            }
        };

        run();

        return () => {
            mounted = false;
        };
    }, [token]); // ✅ ONLY token

    const onSubmit = async () => {
        return runAction(async () => {
            const data = await finalizeMfa(token, code);
            showMessage(data.message, 'success');
            router.replace(config.homeRoute);
        });
    };
    // The first send, to the place they picked
    const onSend = async () => {
        return runAction(async () => {
            const data = await sendMfaCode(token, channel);
            setSent(true);
            showMessage(data.message, 'success');
            reset();
        });
    };

    // Sending it again, to the same place - a message either way, never an error under the code box (it isn't
    // about the code they typed)
    const [resending, setResending] = useState(false);
    const onResend = async () => {
        if (resending) {
            return;
        }
        setResending(true);
        try {
            const data = await sendMfaCode(token, 'resend');
            showMessage(data.message, 'success');
            reset();
        } catch (err: any) {
            showMessage(err?.message ?? "Couldn't send the code again", 'danger');
        } finally {
            setResending(false);
        }
    };

    return (
        <FormScreen centered>
            {() => (
                <View style={[theme.styles.container, theme.styles.background, theme.utils.pxmd]}>
                    <FormHeader
                        theme={theme}
                        title="Two-Step Verification"
                        subtitle="Where should the code to be sent."
                        logoSource={theme.image.logo}
                    />
                    {failed ? (
                        // Nothing to send or check - back to log in for a fresh code
                        <>
                            <Text style={[theme.typography.variants.muted, theme.utils.mtlg, { textAlign: 'center' }]}>{failed}</Text>
                            <Button
                                title="Back to login"
                                onPress={() => router.replace('/(auth)/login')}
                                containerStyle={theme.utils.mtmd} />
                        </>
                    ) : !sent ? (
                        <>
                            <View style={[theme.utils.mtlg, theme.utils.widthFull]}>
                                {email && (
                                    <FormCheckbox
                                        label={email}
                                        value={channel === 'email'}
                                        onValueChange={() => setChannel('email')}
                                        disabled={busy}
                                        fullWidthPressable />
                                )}
                                {phone && (
                                    <FormCheckbox
                                        label={phone}
                                        value={channel === 'phone'}
                                        onValueChange={() => setChannel('phone')}
                                        disabled={busy}
                                        fullWidthPressable />
                                )}
                            </View>
                            <Button
                                title="Send Code"
                                onPress={onSend}
                                disabled={busy || (!email && !phone)}
                                containerStyle={theme.utils.mtmd} />
                        </>
                    ) : (
                        <>
                            <View style={[theme.utils.mtlg, theme.utils.widthFull]}>
                                <FormInput
                                    theme={theme}
                                    placeholder="Code"
                                    autoCapitalize="none"
                                    value={code}
                                    onChangeText={setCode}
                                    disabled={busy}
                                    capitalOnly
                                    onClearError={() => setErrors(prev => ({ ...prev, code: undefined }))}
                                    error={errors?.code} />
                            </View>
                            <Button
                                title="Verify"
                                onPress={onSubmit}
                                disabled={busy || code.trim().length < 4}
                                containerStyle={theme.utils.mtmd} />
                            {isDone && (
                                <LinkText onPress={onResend} style={theme.utils.mtmd} muted disabled={busy || resending}>
                                    Still haven&#39;t received the code?{' '}
                                    <Text
                                        style={[
                                            theme.typography.variants.link,
                                            (busy || resending) && theme.typography.variants.muted,
                                        ]}>Resend</Text>
                                </LinkText>
                            )}
                        </>
                    )}
                </View>
            )}
        </FormScreen>
    );
}
