// src/app/(onboarding)/index.tsx

import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
    Dimensions,
    FlatList,
    Image,
    NativeScrollEvent,
    NativeSyntheticEvent,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../components';
import { Slide as OnboardingSlide } from '../../components/onboarding/Slide';
import { useAuth } from '../../contexts/AuthContext';
import { useOnboarding } from '../../hooks/useOnboarding';
import { useConfig } from '../../providers/ConfigProvider';
import { useTheme } from '../../providers/ThemeProvider';

const { width } = Dimensions.get('window');

type Slide = {
    image: any;
    title: string;
    subtitle?: string | null;
    description: string;
};

export default function OnboardingScreen() {
    const router = useRouter();
    const listRef = useRef<FlatList<Slide>>(null);

    const [index, setIndex] = useState(0);
    const [skipDisabled, setSkipDisabled] = useState(true);

    const { markComplete } = useOnboarding();

    const config = useConfig();
    const { signedIn } = useAuth();
    const { image, color } = useTheme();
    const insets = useSafeAreaInsets();
    const isDark = color.background === '#121212';

    const slides: Slide[] = useMemo(() => {
        const onboarding = config.onboarding ?? [];
        return onboarding.map((slide: Slide) => ({
            ...slide,
            image: image.onboarding?.[slide.image] ?? null,
        }));
    }, [config.onboarding, image]);

    const isLast = index === slides.length - 1;

    useEffect(() => {
        const timer = setTimeout(() => setSkipDisabled(false), 5000);
        return () => clearTimeout(timer);
    }, [index]);

    const gotoIndex = (i: number) => {
        listRef.current?.scrollToIndex({ index: i, animated: true });
        setIndex(i);
    };

    const onNext = () => {
        if (!isLast) {
            gotoIndex(index + 1);
        } else {
            completeOnboarding();
        }
    };

    const onSkip = () => completeOnboarding();
    const onDone = () => completeOnboarding();

    const completeOnboarding = async () => {
        try {
            await markComplete();
        } catch {
            // ignore storage errors
        }
        // Home if they're signed in (the intro can be seen again from Settings), otherwise to log in. Not '/', which
        // is this screen's own address too - route groups don't show in it - so it went nowhere.
        router.replace(signedIn ? config.homeRoute : '/(auth)/login');
    };

    const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const x = e.nativeEvent.contentOffset.x;
        const next = Math.round(x / width);
        if (next !== index) {
            setIndex(next);
        }
    };

    const keyExtractor = (_: Slide, i: number) => `slide-${i}`;

    const renderItem = ({ item }: { item: Slide }) => (
        <View style={{ width }}>
            <OnboardingSlide
                image={item.image}
                title={item.title}
                subtitle={item.subtitle}
                description={item.description} />
        </View>
    );

    const Dots = useMemo(
        () => (
            <View style={styles.dotsRow} accessibilityRole="tablist">
                {slides.map((_, i) => {
                    const baseColor = isDark ? color.white : color.text;
                    return (
                        <View
                            key={`dot-${i}`}
                            style={[
                                styles.dot,
                                { backgroundColor: baseColor, opacity: 0.35 },
                                i === index && { ...styles.dotActive, backgroundColor: baseColor, opacity: 0.9 },
                            ]}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: i === index }}
                        />
                    );
                })}
            </View>
        ),
        [index, slides, isDark, color]
    );

    return (
        <View style={[styles.screen, { backgroundColor: color.background }]}> 
            {/* The app's logo and name, top left on every slide - stays put while they swipe */}
            <View style={[styles.brand, { paddingTop: insets.top + 12 }]} accessibilityRole="header">
                {!!image.logo && <Image source={image.logo} style={styles.brandLogo} resizeMode="contain" />}
                <Text style={[styles.brandName, { color: color.text }]}>{config.appName}</Text>
            </View>
            <FlatList
                ref={listRef}
                data={slides}
                renderItem={renderItem}
                keyExtractor={keyExtractor}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={onMomentumEnd}
                scrollEventThrottle={16}
                bounces={false} />
            {Dots}
            <View style={styles.footer}>
                {!isLast && !skipDisabled ? (
                    <Button
                        title="Skip"
                        variant="text"
                        onPress={onSkip}
                        testID="btn-skip"
                        containerStyle={styles.skipBtn}
                        align="center"
                        colors={{ foreground: color.text }}
                    />
                ) : (
                    <View />
                )}

                {!isLast ? (
                    <Button
                        title="Next"
                        variant="solid"
                        onPress={onNext}
                        testID="btn-next"
                        intent="secondary"
                        containerStyle={styles.nextBtn}
                        align="center"
                    />
                ) : (
                    <Button
                        title="Done"
                        variant="solid"
                        onPress={onDone}
                        testID="btn-done"
                        containerStyle={styles.nextBtn}
                        align="center"
                    />
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
    },
    brand: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 20,
        paddingBottom: 4,
    },
    brandLogo: {
        width: 34,
        height: 34,
    },
    brandName: {
        fontSize: 20,
        fontWeight: '800',
        letterSpacing: 0.3,
    },
    dotsRow: {
        flexDirection: 'row',
        alignSelf: 'center',
        gap: 8,
        marginTop: 8,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        opacity: 0.35,
        backgroundColor: '#000',
    },
    dotActive: {
        width: 18,
        opacity: 0.9,
    },
    footer: {
        paddingHorizontal: 48,
        paddingVertical: 16,
        paddingBottom: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    skipBtn: {
        width: '30%',
    },
    nextBtn: {
        flex: 1,
    },
});