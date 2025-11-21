// Central color definitions for SmartStudy application

export interface ThemeColors {
  primary: string;
  primaryLight?: string;
  primaryDark?: string;
  activeAccent: string;
  accentRed: string;
  background: string;
  surface: string;
  textPrimary: string;
  mediumGrey: string;
  textSecondary: string;
  inputBorder: string;
  buttonText: string;
  border: string;
}

export const Colors = {
  light: {
    primary: '#800000',      // Kabarak Maroon
    primaryLight: '#B03A2E',  
    activeAccent: '#27AE60',  // Success/Active
    accentRed: '#E74C3C',     // Destructive/Error

    background: '#FFFFFF',    // Main screen background
    surface: '#F5F5F5',       // Card/Surface background

    textPrimary: '#333333',   // Dark Grey for main text
    mediumGrey: '#A9A9A9',
    textSecondary: '#9E9E9E', // Medium Grey for secondary text
    inputBorder: '#E0E0E0',
    buttonText: '#FFFFFF',
    border: '#cccccc',
  } as ThemeColors,
  dark: {
    primary: '#B03A2E',      // Lighter Maroon (Pops on dark)
    primaryDark: '#800000',   // Dark Maroon (Subtle accent)
    activeAccent: '#34D8A4',  // Brighter Green
    
    accentRed: '#E74C3C',     // Maintained Red

    background: '#121212',    // True dark background
    surface: '#1E1E1E',       // Card/Surface background
    
    textPrimary: '#F5F5F5',   // Light text for contrast
    textSecondary: '#A0A0Af', // Medium light text
    inputBorder: '#3A3A3A',
    buttonText: '#FFFFFF',
    mediumGrey: '#666666',
    border: '#333333',
  } as ThemeColors,
};
