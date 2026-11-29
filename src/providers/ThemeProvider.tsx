import * as SecureStore from 'expo-secure-store';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, AppState } from 'react-native';
import { createTheme, Theme, ThemeOverrides } from '../theme/theme';

type AppearanceMode = 'default' | 'light' | 'dark';

type ThemeProviderProps = {
    overrides?: ThemeOverrides;
    children: React.ReactNode;
};

type ThemeContextValue = Theme & {
    appearance: AppearanceMode;
    setAppearance: (mode: AppearanceMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const APPEARANCE_KEY = 'app_appearance';

// One object for "no overrides", so the theme isn't rebuilt on every render
const NO_OVERRIDES: ThemeOverrides = {};

// The phone's own light/dark setting, as 'light' or 'dark'
function systemScheme(): 'light' | 'dark' {
    return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

export const ThemeProvider = ({
    overrides = NO_OVERRIDES,
    children,
}: ThemeProviderProps) => {
    // Kept up to date as the phone's setting changes - read once per render it went stale, and the screens already
    // drawn kept the old colours while new ones got the new, so parts of the app were light and parts dark
    const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(systemScheme);

    const [appearance, setAppearanceState] = useState<AppearanceMode>('default');
    const [loaded, setLoaded] = useState(false);

    // 🔥 Load persisted value
    useEffect(() => {
        (async () => {
            try {
                const stored = await SecureStore.getItemAsync(APPEARANCE_KEY);
                if (stored === 'light' || stored === 'dark' || stored === 'default') {
                    setAppearanceState(stored);
                }
            } catch {}
            setLoaded(true);
        })();
    }, []);

    // Follows the phone's setting - but only while the app is open. iOS briefly reports the opposite mode while it takes
    // the app-switcher snapshot in the background, and taking that flipped the app's colours until it was reopened.
    useEffect(() => {
        const appearanceChange = Appearance.addChangeListener(({ colorScheme }) => {
            if (AppState.currentState === 'active') {
                setSystemTheme(colorScheme === 'dark' ? 'dark' : 'light');
            }
        });
        // Coming back to the app - whatever the setting is now (it may have changed while it was in the background)
        const stateChange = AppState.addEventListener('change', (state) => {
            if (state === 'active') {
                setSystemTheme(systemScheme());
            }
        });
        return () => {
            appearanceChange.remove();
            stateChange.remove();
        };
    }, []);

    // The phone's own pieces - the keyboard, alerts, date pickers - follow the app's choice too, not just the app's
    // screens. 'unspecified' hands them back to the phone's setting.
    useEffect(() => {
        if (!loaded) {
            return;
        }
        try {
            Appearance.setColorScheme(appearance === 'default' ? 'unspecified' : appearance);
        } catch {}
        if (appearance === 'default') {
            setSystemTheme(systemScheme());
        }
    }, [appearance, loaded]);

    // 🔥 Persist on change
    const setAppearance = async (mode: AppearanceMode) => {
        setAppearanceState(mode);
        try {
            await SecureStore.setItemAsync(APPEARANCE_KEY, mode);
        } catch {}
    };

    const mode = useMemo<'light' | 'dark'>(() => {
        if (appearance === 'light' || appearance === 'dark') {
            return appearance;
        }
        return systemTheme;
    }, [appearance, systemTheme]);

    const theme = useMemo(() => {
        return createTheme(mode, overrides);
    }, [mode, overrides]);

    // 🔥 Prevent flicker before loading stored preference
    if (!loaded) {
        return null;
    }

    return (
        <ThemeContext.Provider
            value={{
                ...theme,
                appearance,
                setAppearance,
            }}>
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = (): ThemeContextValue => {
    const ctx = useContext(ThemeContext);
    if (!ctx) {
        throw new Error('useTheme must be used within ThemeProvider');
    }
    return ctx;
};