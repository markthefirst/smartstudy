// app/(tabs)/notes/index.tsx
import { FIREBASE_AUTH, FIREBASE_DB } from '@/constants/firebaseConfig';
import { useTheme } from '@/context/ThemeContext';
import { MaterialIcons } from '@expo/vector-icons';
import { Stack, router } from 'expo-router';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const { height } = Dimensions.get('window');

// --- TYPE DEFINITIONS ---
interface Note {
    id: string;
    title: string;
    content: string;
    userId: string;
    createdAt: Date;
    updatedAt: Date;
}

// --- MAIN COMPONENT ---
export default function NotesListScreen() {
    const { colors } = useTheme();
    const user = FIREBASE_AUTH.currentUser;

    const [notes, setNotes] = useState<Note[]>([]);
    const [loading, setLoading] = useState(true);

    // Fetch and listen for real-time note updates
    useEffect(() => {
        if (!user) {
            setLoading(false);
            Alert.alert("Authentication Required", "Please log in to view your notes.");
            return;
        }

        const notesRef = collection(FIREBASE_DB, 'notes');
        
        // Query only notes belonging to the current user
        const q = query(
            notesRef, 
            where('userId', '==', user.uid),
            // Client-side sorting is used here:
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedNotes: Note[] = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    title: data.title || "Untitled Note",
                    content: data.content || "",
                    userId: data.userId as string,
                    createdAt: data.createdAt?.toDate() || new Date(),
                    updatedAt: data.updatedAt?.toDate() || new Date(),
                } as Note;
            }).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()); // Sort by newest first

            setNotes(fetchedNotes);
            if (loading) setLoading(false);
        }, (error) => {
            console.error("Error fetching notes:", error);
            Alert.alert("Error", "Failed to load notes.");
            if (loading) setLoading(false);
        });

        return () => unsubscribe();
    }, [user]);

    // Navigate to the Note Editor screen (Create or Edit)
    const handleNotePress = useCallback((noteId: string) => {
        router.push({
            pathname: "/notes/editor/[id]",
            params: { id: noteId },
        });
    }, []);

    // Navigate to the new note creation screen
    const handleCreateNewNote = useCallback(() => {
        // Pushes to the editor with a special 'new' identifier
        router.push({
            pathname: "/notes/editor/[id]",
            params: { id: 'new' },
        });
    }, []);

    const renderNoteItem = ({ item }: { item: Note }) => {
        const preview = item.content.trim().split('\n')[0] || "No content.";
        
        return (
            <TouchableOpacity 
                style={[styles.noteCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => handleNotePress(item.id)}
            >
                <View style={styles.textContainer}>
                    <Text style={[styles.noteTitle, { color: colors.text }]} numberOfLines={1}>
                        {item.title}
                    </Text>
                    <Text style={[styles.notePreview, { color: colors.secondaryText }]} numberOfLines={2}>
                        {preview}
                    </Text>
                </View>
                {/* FIX: Replaced colors.tertiaryText with colors.secondaryText */}
                <Text style={[styles.noteDate, { color: colors.secondaryText }]}>
                    {item.updatedAt.toLocaleDateString()}
                </Text>
                <MaterialIcons name="chevron-right" size={24} color={colors.secondaryText} />
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <View style={[styles.statusContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.statusText, { color: colors.secondaryText }]}>
                    Loading notes...
                </Text>
            </View>
        );
    }
    
    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <Stack.Screen 
                options={{ 
                    title: 'Your Notes',
                    headerRight: () => (
                        <TouchableOpacity onPress={handleCreateNewNote} style={styles.headerButton}>
                            <MaterialIcons name="add" size={28} color={colors.primary} />
                        </TouchableOpacity>
                    ),
                }} 
            />
            
            <FlatList
                data={notes}
                keyExtractor={item => item.id}
                renderItem={renderNoteItem}
                contentContainerStyle={notes.length === 0 ? styles.emptyContainer : styles.listContent}
                ListEmptyComponent={() => (
                    <View style={[styles.emptyContent, { height: height * 0.75 }]}>
                        <MaterialIcons name="event-note" size={60} color={colors.secondaryText} />
                        <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                            Start taking notes!
                        </Text>
                        <Text style={[styles.emptySubText, { color: colors.secondaryText }]}>
                            Organize your thoughts, lecture summaries, or study plans here.
                        </Text>
                        <TouchableOpacity onPress={handleCreateNewNote} style={[styles.createButton, { backgroundColor: colors.primary }]}>
                            <MaterialIcons name="add" size={24} color="#fff" />
                            <Text style={styles.createButtonText}>Create New Note</Text>
                        </TouchableOpacity>
                    </View>
                )}
            />
        </SafeAreaView>
    );
}

// --- STYLING ---
const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    statusContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    statusText: {
        marginTop: 10,
        fontSize: 16,
    },
    listContent: {
        padding: 10,
    },
    noteCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 10,
    },
    textContainer: {
        flex: 1,
        marginRight: 10,
    },
    noteTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 4,
    },
    notePreview: {
        fontSize: 14,
        fontWeight: '400',
        opacity: 0.8,
    },
    noteDate: {
        fontSize: 12,
        marginRight: 10,
    },
    headerButton: {
        padding: 5,
        marginRight: 5,
    },
    emptyContainer: {
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyContent: {
        alignItems: 'center',
        padding: 40,
        maxWidth: 400,
        justifyContent: 'center', 
    },
    emptyText: {
        fontSize: 20,
        fontWeight: 'bold',
        marginTop: 20,
        textAlign: 'center',
    },
    emptySubText: {
        fontSize: 15,
        marginTop: 10,
        marginBottom: 30,
        textAlign: 'center',
    },
    createButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 10,
    },
    createButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
        marginLeft: 8,
    },
});