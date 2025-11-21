// components/FloatingActionButton.tsx

import { Colors } from '@/constants/Colors';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

export default function FloatingActionButton() {
    const { colors } = useTheme();
    const destinationPath = '/(tabs)/chat'; 

    return (
        <Pressable
            style={({ pressed }) => [
                styles.fab, 
                { 
                    backgroundColor: colors.primary, 
                    opacity: pressed ? 0.8 : 1, 
                    shadowColor: colors.text 
                },
            ]}
            onPress={() => router.push(destinationPath as any)} 
        >
            {/* THIS SHOULD BE THE NEW ICON */}
            <MaterialIcons name="psychology" size={24} color={Colors.buttonText} /> 
        </Pressable>
    );
}

const styles = StyleSheet.create({
    fab: {
        position: 'absolute',
        bottom: 90, 
        right: 20,
        width: 60,
        height: 60,
        borderRadius: 30,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 6, 
    },
});