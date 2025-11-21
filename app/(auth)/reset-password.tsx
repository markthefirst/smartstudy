import React, { useState } from 'react';
import { 
    View, 
    Text, 
    TextInput, 
    TouchableOpacity, 
    StyleSheet, 
    Alert, 
    ActivityIndicator 
} from 'react-native';
import { useTheme } from '@react-navigation/native';
import { Stack, useRouter } from 'expo-router';
import { sendPasswordResetEmail } from 'firebase/auth'; 
import { FIREBASE_AUTH } from '../../constants/firebaseConfig'; 

export default function ResetPasswordScreen() {
    const { colors } = useTheme();
    const router = useRouter();
    
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const auth = FIREBASE_AUTH;
    
    const isButtonDisabled = loading || !email.trim(); // Check for loading OR empty/whitespace email

    const handleReset = async () => {
        if (isButtonDisabled) return; // Prevent action if button is disabled (defensive)
        
        setLoading(true);

        try {
            // Trim the email before sending it
            await sendPasswordResetEmail(auth, email.trim());
        } catch (error) {
            // Log the error for debugging purposes
            console.error("Password Reset Attempt Failed:", error);
            // NOTE: We intentionally proceed to show the success message 
            // even on certain Firebase errors (like user-not-found) to 
            // prevent exposing valid emails (email enumeration attack).
        } finally {
            setLoading(false);
        }
        
        // --- Security-Conscious Success Message ---
        Alert.alert(
            "Link Sent", 
            "If an account exists for that email, a password reset link has been sent."
        );
        
        // Navigate back after a small delay to allow the user to read the Alert
        setTimeout(() => {
            router.back();
        }, 500);
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Stack.Screen options={{ 
                headerShown: true, 
                title: "Password Reset",
                headerStyle: { backgroundColor: colors.background },
                headerTintColor: colors.text,
            }} />
            
            <Text style={[styles.title, { color: colors.text }]}>
                Reset Your Password
            </Text>
            <Text style={[styles.subtitle, { color: colors.text }]}>
                Enter your email address to receive a password reset link.
            </Text>
            
            {/* Email Input - Added autofill and `editable` prop */}
            <TextInput
                style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                placeholder="Kabarak Email Address"
                placeholderTextColor={colors.text + '80'}
                onChangeText={setEmail}
                value={email}
                keyboardType="email-address"
                autoCapitalize="none"
                textContentType="emailAddress" // Added for iOS autofill
                autoComplete="email"         // Added for Android autofill
                editable={!loading}          // Disabled input while loading
            />
            
            {/* Reset Button - Styling updated for disabled state */}
            <TouchableOpacity 
                style={[styles.button, { backgroundColor: isButtonDisabled ? `${colors.primary}99` : colors.primary }]} // Dims button when disabled
                onPress={handleReset}
                disabled={isButtonDisabled} // Uses combined check
                accessibilityLabel="Send password reset link"
            >
                {loading ? (
                    <ActivityIndicator color="#fff" />
                ) : (
                    <Text style={styles.buttonText}>Send Reset Link</Text>
                )}
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 30,
        alignItems: 'center',
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        marginTop: 50,
        marginBottom: 10,
    },
    subtitle: {
        fontSize: 16,
        textAlign: 'center',
        marginBottom: 40,
    },
    input: {
        width: '100%',
        padding: 15,
        borderWidth: 1,
        borderRadius: 10,
        marginBottom: 20,
        fontSize: 16,
    },
    button: {
        width: '100%',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
    },
    buttonText: {
        color: '#fff', 
        fontSize: 18,
        fontWeight: '700',
    },
});