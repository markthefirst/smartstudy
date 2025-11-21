import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ColorSchemeName, useColorScheme } from 'react-native';

// --- 1. DEFINE TYPES ---
export interface ThemeColors {
    background: string;
    card: string;
    text: string;
    secondaryText: string;
    primary: string; // Used for primary actions (buttons, highlights)
    secondary: string; // ★ NEW: Used for alerts, prompts, and flashcard answers
    danger: string; // Used for delete/destructive actions
    border: string; // Used for input borders and separators
    borderLight: string; // Lighter border for subtle separation
    warning: string; // Used for warning messages
    activeAccent: string; // Used for success/active states
    success: string; // Used for success messages and indicators
}

interface ThemeContextType {
    theme: ColorSchemeName;
    colors: ThemeColors;
    toggleTheme: () => void;
}

// --- 2. DEFINE COLOR PALETTES ---
// Kabarak-inspired Maroon/Gold (Primary: Maroon, Secondary: Gold/Orange)

const LIGHT_COLORS: ThemeColors = {
    background: '#f8f8f8', // Very light gray background
    card: '#ffffff',       // White card backgrounds
    text: '#333333',       // Dark text
    secondaryText: '#666666', // Lighter text for secondary info
    primary: '#6b0010',    // Kabarak Maroon (Dark Red)
    secondary: '#ff9900',  // Bright Gold/Orange (for accent)
    danger: '#e74c3c',     // Red for deletion
    border: '#cccccc',     // Light gray for borders
    borderLight: '#e0e0e0', // Lighter gray for subtle separation
    warning: '#f39c12', // Used for warning messages
    activeAccent: '#27AE60', // Success/Active
    success: '#34C759', // iOS Green for success
};

const DARK_COLORS: ThemeColors = {
    background: '#121212', // Very dark background
    card: '#1e1e1e',       // Darker card backgrounds
    text: '#ffffff',       // White text
    secondaryText: '#cccccc', // Lighter gray text
    primary: '#a8001e',    // Brighter Maroon for visibility
    secondary: '#ffae42',  // Gold/Orange (slightly adjusted for dark mode)
    danger: '#e74c3c',     // Red for deletion
    border: '#333333',     // Dark gray for borders
    borderLight: '#444444', // Lighter dark gray for subtle separation
    warning: '#ffc107', // Used for warning messages
    activeAccent: '#34D8A4', // Brighter Green
    success: '#32D74B', // Brighter iOS Green
};

const THEMES: Record<string, ThemeColors> = {
    light: LIGHT_COLORS,
    dark: DARK_COLORS,
};

// --- 3. CREATE CONTEXT ---
const ThemeContext = createContext<ThemeContextType>({
    theme: 'light',
    colors: LIGHT_COLORS,
    toggleTheme: () => {},
});

// --- 4. THEME PROVIDER ---
export function ThemeProvider({ children }: { children: React.ReactNode }) {
    // Get user's system preference
    const systemTheme = useColorScheme(); 
    
    // State to hold the current theme (starts with system preference)
    const [theme, setTheme] = useState<ColorSchemeName>(systemTheme);

    // Load saved theme on mount
    useEffect(() => {
        const loadTheme = async () => {
            try {
                const savedTheme = await AsyncStorage.getItem('theme');
                if (savedTheme) {
                    setTheme(savedTheme as ColorSchemeName);
                } else if (systemTheme) {
                    setTheme(systemTheme);
                }
            } catch (error) {
                console.error('Failed to load theme', error);
            }
        };
        loadTheme();
    }, []);

    // Function to manually switch themes
    const toggleTheme = useCallback(async () => {
        setTheme(prevTheme => {
            const newTheme = prevTheme === 'light' ? 'dark' : 'light';
            AsyncStorage.setItem('theme', newTheme).catch(err => console.error('Failed to save theme', err));
            return newTheme;
        });
    }, []);

    // Get the actual color object based on the current theme state
    const colors = useMemo(() => {
        return THEMES[theme || 'light'] || LIGHT_COLORS;
    }, [theme]);

    const contextValue = useMemo(() => ({
        theme,
        colors,
        toggleTheme,
    }), [theme, colors, toggleTheme]);

    return (
        <ThemeContext.Provider value={contextValue}>
            {children}
        </ThemeContext.Provider>
    );
}

// --- 5. CUSTOM HOOK ---
export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (context === undefined) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};
