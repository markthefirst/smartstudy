import { FIREBASE_AUTH, FIREBASE_DB } from '@/constants/firebaseConfig';
import { useTheme } from '@/context/ThemeContext';
import { generateFlashcards, generateSummary } from '@/services/geminiService'; // Import the new summary function
import { MaterialIcons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { collection, deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';


// --- TYPE DEFINITIONS ---
interface Note {
    id: string;
    title: string;
    content: string;
    userId: string;
    createdAt: Date;
    updatedAt: Date;
    summary?: string; // Field for AI summary
}

// --- UTILITY: Debouncer for auto-save (FIXED Errors 2554 and 2322) ---
const useDebounce = (callback: () => void, delay: number) => {
    const handler = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const memoizedCallback = useCallback(callback, [callback]);

    useEffect(() => {
        return () => {
            if (handler.current) {
                // The correct function is clearTimeout from the Node global scope (used in RN)
                clearTimeout(handler.current);
            }
        };
    }, []);

    useEffect(() => {
        // Clear previous timeout
        if (handler.current) {
            clearTimeout(handler.current);
        }
        // Set new timeout
        handler.current = setTimeout(() => {
            memoizedCallback();
        }, delay);
        
        // Cleanup on unmount or dependency change
        return () => {
            if (handler.current) {
                clearTimeout(handler.current);
            }
        };
    }, [memoizedCallback, delay]);

    return;
};

// --- MAIN COMPONENT ---
export default function NoteEditorScreen() {
    const { colors } = useTheme();
    const params = useLocalSearchParams();
    const noteId = params.id as string;
    const user = FIREBASE_AUTH.currentUser;

    const [note, setNote] = useState<Note | null>(null);
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [summary, setSummary] = useState<string | undefined>(undefined);
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isAIGenerating, setIsAIGenerating] = useState(false);
    const [saveStatus, setSaveStatus] = useState('Saved');


    // --- FIREBASE OPERATIONS ---

    const getNoteRef = useCallback(() => {
        if (!user) return null;
        return doc(collection(FIREBASE_DB, 'notes'), noteId);
    }, [user, noteId]);

    const saveNote = useCallback(async (currentTitle: string, currentContent: string, currentSummary?: string) => {
        if (!user || !noteId || !currentTitle.trim()) return;

        setIsSaving(true);
        setSaveStatus('Saving...');
        
        try {
            const noteRef = getNoteRef();
            if (noteRef) {
                const now = new Date();
                
                // Build note data without undefined values
                const noteData: any = {
                    title: currentTitle,
                    content: currentContent,
                    updatedAt: now,
                };
                
                // Only add summary if it's defined
                if (currentSummary !== undefined) {
                    noteData.summary = currentSummary;
                }

                // Determine if we are creating a new note (ID is 'new') or updating
                if (noteId === 'new') {
                    // Create a reference for a new document and replace the router's current ID
                    const newDocRef = doc(collection(FIREBASE_DB, 'notes'));
                    await setDoc(newDocRef, { 
                        ...noteData, 
                        id: newDocRef.id, 
                        userId: user.uid, 
                        createdAt: now,
                    });
                    // Replace the route to reflect the real ID
                    router.replace(`/notes/editor/${newDocRef.id}`);
                } else {
                    await setDoc(noteRef, noteData, { merge: true });
                }
                
                setSaveStatus('Saved');
            }
        } catch (error) {
            console.error("Error saving note:", error);
            setSaveStatus('Save Failed!');
        } finally {
            setIsSaving(false);
        }
    }, [user, noteId, getNoteRef]);

    const deleteNote = useCallback(async () => {
        if (!user || noteId === 'new') {
            router.back();
            return;
        }

        Alert.alert(
            "Delete Note",
            "Are you sure you want to delete this note? This action cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Delete", 
                    style: "destructive", 
                    onPress: async () => {
                        try {
                            const noteRef = getNoteRef();
                            if (noteRef) {
                                await deleteDoc(noteRef);
                                Alert.alert("Deleted", "Note successfully deleted.");
                                router.back();
                            }
                        } catch (error) {
                            console.error("Error deleting note:", error);
                            Alert.alert("Error", "Could not delete note. Please try again.");
                        }
                    } 
                },
            ]
        );
    }, [user, noteId, getNoteRef]);

    // --- AI GENERATION LOGIC ---
    // Renamed from handleAIGenerate to be more specific
    const generateNoteSummary = useCallback(async () => {
        const MIN_CONTENT_LENGTH = 100; // Require at least 100 characters
        
        if (!content.trim()) {
            Alert.alert("Input Required", "Please write some content first to generate a summary.");
            return;
        }

        // Prevent calls for tiny input to conserve API quota
        if (content.trim().length < MIN_CONTENT_LENGTH) {
            Alert.alert("Content Too Short", `Please provide at least ${MIN_CONTENT_LENGTH} characters of content to generate a meaningful summary.`);
            return;
        }
        
        setIsAIGenerating(true);
        setSaveStatus('Generating Summary...');
        
        try {
            // Enhanced prompt for better summaries
            const summaryPrompt = `Create a concise, well-structured summary of the following notes. Focus on key concepts, main ideas, and important details. Use clear language and bullet points if helpful:\n\n${content}`;
            const generatedSummary = await generateSummary(summaryPrompt);

            if (generatedSummary && !generatedSummary.includes('Error') && !generatedSummary.includes('failed')) {
                setSummary(generatedSummary);
                // Auto-save the note with the new summary
                await saveNote(title, content, generatedSummary);
                setSaveStatus('Summary Saved');
            } else {
                setSaveStatus('Ready');
                Alert.alert(
                    "AI Error", 
                    "Could not generate summary. The AI service may be overloaded. Please try again in a moment."
                );
            }
        } catch (error: any) {
            console.error("AI Generation Error:", error);
            setSaveStatus('Ready');
            const isOverloaded = error?.message?.includes('503') || error?.message?.includes('overloaded');
            Alert.alert(
                "AI Error", 
                isOverloaded
                    ? "The AI service is currently overloaded. Please try again in a few moments."
                    : "Failed to connect to the AI service. Please check your connection and API key."
            );
        } finally {
            setIsAIGenerating(false);
        }
    }, [content, title, saveNote]);


    // --- NEW: Generate Flashcards from Note Content ---
    const generateFlashcardsFromNote = useCallback(async () => {
        const MIN_CONTENT_LENGTH = 200; // Require more content for flashcards
        const MAX_CONTENT_LENGTH = 3000; // Prevent overloading API with too much content
        
        if (!content.trim()) {
            Alert.alert("Input Required", "Please write some content first to generate flashcards.");
            return;
        }

        const contentLength = content.trim().length;
        
        if (contentLength < MIN_CONTENT_LENGTH) {
            Alert.alert("Content Too Short", `Please provide at least ${MIN_CONTENT_LENGTH} characters of content to generate meaningful flashcards.`);
            return;
        }
        
        // Warn about large content and offer to truncate
        if (contentLength > MAX_CONTENT_LENGTH) {
            Alert.alert(
                "Large Content Detected",
                `Your note is ${contentLength} characters. To avoid overloading the API, we'll use the first ${MAX_CONTENT_LENGTH} characters. Continue?`,
                [
                    { text: "Cancel", style: "cancel" },
                    { 
                        text: "Continue", 
                        onPress: async () => {
                            await generateFlashcardsInternal(content.trim().substring(0, MAX_CONTENT_LENGTH));
                        }
                    }
                ]
            );
            return;
        }
        
        await generateFlashcardsInternal(content.trim());
    }, [content, title]);
    
    const generateFlashcardsInternal = useCallback(async (contentToUse: string) => {
        setIsAIGenerating(true);
        setSaveStatus('Generating Flashcards...');
        
        try {
            const generatedCards = await generateFlashcards(contentToUse);
            
            if (generatedCards && generatedCards.length > 0) {
                setSaveStatus('Ready');
                // Navigate to flashcard creation with pre-filled cards
                router.push({
                    pathname: '/(tabs)/flashcards/create',
                    params: { 
                        prefilledCards: JSON.stringify(generatedCards),
                        noteTitle: title || 'Generated from Notes'
                    }
                });
            } else {
                setSaveStatus('Ready');
                Alert.alert(
                    "Generation Failed", 
                    "Could not generate flashcards. The AI may be overloaded. Please try again in a moment or simplify your content."
                );
            }
        } catch (error: any) {
            console.error("Flashcard generation error:", error);
            setSaveStatus('Ready');
            const isOverloaded = error?.message?.includes('503') || error?.message?.includes('overloaded');
            Alert.alert(
                "Error", 
                isOverloaded 
                    ? "The AI service is currently overloaded. Please try again in a few moments."
                    : "Failed to generate flashcards. Please check your connection and try again."
            );
        } finally {
            setIsAIGenerating(false);
        }
    }, [title]);


    // --- DATA FETCHING & INITIALIZATION ---

    useEffect(() => {
        if (!user || noteId === 'new') {
            setLoading(false);
            setSaveStatus('Unsaved');
            return;
        }

        const fetchNote = async () => {
            setLoading(true);
            const noteRef = getNoteRef();
            if (noteRef) {
                try {
                    const docSnap = await getDoc(noteRef);
                    if (docSnap.exists()) {
                        const data = docSnap.data() as Omit<Note, 'id' | 'createdAt' | 'updatedAt'> & { createdAt: any, updatedAt: any };
                        setNote({
                            ...data,
                            id: docSnap.id,
                            createdAt: data.createdAt?.toDate() || new Date(),
                            updatedAt: data.updatedAt?.toDate() || new Date(),
                        } as Note);
                        setTitle(data.title);
                        setContent(data.content);
                        setSummary(data.summary);
                    } else {
                        Alert.alert("Not Found", "This note does not exist.");
                        router.back();
                    }
                } catch (error) {
                    console.error("Error fetching note:", error);
                    Alert.alert("Error", "Could not load note data.");
                } finally {
                    setLoading(false);
                }
            }
        };

        fetchNote();
    }, [user, noteId, getNoteRef]);


    // --- AUTO-SAVE (Debounced) ---

    // The current note state is what we want to save
    const noteDataToSave = useMemo(() => ({ title, content, summary }), [title, content, summary]);
    useDebounce(() => {
        // Only run save if there's actual content to save and not currently generating AI content
        if (title.trim() || content.trim()) {
            saveNote(noteDataToSave.title, noteDataToSave.content, noteDataToSave.summary);
        }
    }, 2000); // 2 seconds debounce


    // --- HEADER CONFIGURATION ---

    const HeaderLeft = () => (
        <TouchableOpacity 
            onPress={() => router.back()} 
            style={styles.headerButton}
            disabled={isSaving || isAIGenerating}
        >
            <MaterialIcons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
    );

    const HeaderRight = () => (
        <View style={styles.headerRight}>
            <Text style={[styles.saveStatus, { color: colors.secondaryText, opacity: isSaving ? 0.7 : 1 }]}>
                {saveStatus}
            </Text>
            {isSaving && <ActivityIndicator size="small" color={colors.primary} style={{ marginLeft: 5 }} />}
            <TouchableOpacity onPress={deleteNote} style={styles.headerButton} disabled={isSaving || isAIGenerating}>
                <MaterialIcons name="delete-outline" size={24} color={colors.text} />
            </TouchableOpacity>
        </View>
    );

    const HeaderTitle = () => (
        <Text style={[styles.titleInput, { color: colors.text }]} numberOfLines={1}>
            {noteId === 'new' ? 'New Note' : title || 'Untitled'}
        </Text>
    );

    if (loading) {
        return (
            <View style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }
    
    // --- RENDER ---
    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <Stack.Screen 
                options={{ 
                    headerTitle: () => <HeaderTitle />, 
                    headerLeft: () => <HeaderLeft />,
                    headerRight: () => <HeaderRight />,
                }}
            />
            <KeyboardAvoidingView 
                style={styles.keyboardContainer}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={100} // Adjust this value as needed for your app's header height
            >
                <ScrollView contentContainerStyle={styles.scrollContent}>
                    
                    {/* Title Input */}
                    <TextInput
                        placeholder="Title"
                        value={title}
                        onChangeText={setTitle}
                        style={[styles.titleInput, { color: colors.text, borderBottomColor: colors.border }]}
                        placeholderTextColor={colors.secondaryText}
                    />

                    {/* AI Actions */}
                    <View style={styles.aiActionsContainer}>
                        <TouchableOpacity 
                            onPress={generateNoteSummary} 
                            style={[styles.aiActionButton, { backgroundColor: colors.primary }]}
                            disabled={isAIGenerating || !content.trim()}
                        >
                            {isAIGenerating ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <>
                                    <MaterialIcons name="auto-fix-high" size={20} color="#fff" style={{ marginRight: 5 }} />
                                    <Text style={styles.aiButtonText}>Generate Summary</Text>
                                </>
                            )}
                        </TouchableOpacity>
                        
                        <TouchableOpacity 
                            onPress={generateFlashcardsFromNote} 
                            style={[styles.aiActionButton, { backgroundColor: colors.secondary }]}
                            disabled={isAIGenerating || !content.trim()}
                        >
                            {isAIGenerating ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <>
                                    <MaterialIcons name="style" size={20} color="#fff" style={{ marginRight: 5 }} />
                                    <Text style={styles.aiButtonText}>Create Flashcards</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>

                    {/* AI Summary Box */}
                    {summary ? (
                        <View style={[styles.summaryBox, { borderColor: colors.primary, backgroundColor: colors.card }]}>
                            <Text style={[styles.summaryTitle, { color: colors.primary }]}>AI Summary</Text>
                            <Text style={[styles.summaryText, { color: colors.text }]}>{summary}</Text>
                        </View>
                    ) : null}

                    {/* Content Input (Main Notes Area) */}
                    <TextInput
                        placeholder="Start typing your notes here..."
                        value={content}
                        onChangeText={setContent}
                        // FIX: Increased minHeight significantly to ensure all AI content is visible
                        style={[styles.contentInput, { color: colors.text, borderColor: colors.border }]} 
                        placeholderTextColor={colors.secondaryText}
                        multiline={true} 
                        textAlignVertical="top"
                    />

                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}


// --- STYLING ---
const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    keyboardContainer: { flex: 1 },
    centeredContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    headerRight: { 
        flexDirection: 'row', 
        alignItems: 'center',
        marginRight: 5,
    },
    headerButton: {
        padding: 5,
        marginLeft: 10,
    },
    saveStatus: {
        fontSize: 14,
        fontWeight: '500',
    },
    scrollContent: {
        padding: 20,
    },
    titleInput: {
        fontSize: 24,
        fontWeight: 'bold',
        paddingBottom: 10,
        marginBottom: 15,
        borderBottomWidth: 1,
    },
    contentInput: {
        fontSize: 16,
        lineHeight: 24,
        minHeight: 500, // <--- UI FIX: Increased minimum height for clear viewing of AI notes
        marginTop: 10,
        borderWidth: 1,
        borderRadius: 8,
        padding: 10,
        // The flex/scroll behavior is primarily controlled by the ScrollView and KeyboardAvoidingView
    },
    summaryBox: {
        padding: 15,
        borderRadius: 10,
        borderWidth: 1,
        marginBottom: 20,
    },
    summaryTitle: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 5,
    },
    summaryText: {
        fontSize: 16,
        lineHeight: 24,
    },
    aiActionsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
        marginHorizontal: -5, // Compensate for button margin
    },
    aiActionButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 10,
        marginHorizontal: 5,
    },
    aiButtonText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 14,
    },
});