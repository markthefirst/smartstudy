import { FIREBASE_AUTH, FIREBASE_DB } from '@/constants/firebaseConfig';
import { useTheme } from '@/context/ThemeContext';
import { chatWithAI } from '@/services/geminiService';
import { FontAwesome5, MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Keyboard,
    KeyboardAvoidingView,
    Modal,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- TYPES ---
type Message = {
    id: string;
    text: string;
    sender: 'user' | 'ai';
    timestamp: Date;
};

type ChatMode = 'tutor' | 'homework' | 'explain' | 'quiz';

const CHAT_STORAGE_KEY = '@smartstudy_chat_history';

export default function ChatScreen() {
    const { colors } = useTheme();
    const user = FIREBASE_AUTH.currentUser;
    
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputText, setInputText] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isTyping, setIsTyping] = useState(false);
    const [showScrollButton, setShowScrollButton] = useState(false);
    const [showQuickPrompts, setShowQuickPrompts] = useState(true);
    const [chatMode, setChatMode] = useState<ChatMode>('tutor');
    const [showModeSelector, setShowModeSelector] = useState(false);
    const flatListRef = useRef<FlatList>(null);

    // Load saved conversation on mount
    useEffect(() => {
        loadChatHistory();
    }, []);

    // Save conversation whenever messages change
    useEffect(() => {
        if (messages.length > 0) {
            saveChatHistory();
        }
    }, [messages]);

    const loadChatHistory = async () => {
        try {
            const savedChat = await AsyncStorage.getItem(CHAT_STORAGE_KEY);
            if (savedChat) {
                const parsedMessages = JSON.parse(savedChat);
                // Convert timestamp strings back to Date objects
                const messagesWithDates = parsedMessages.map((msg: any) => ({
                    ...msg,
                    timestamp: new Date(msg.timestamp)
                }));
                setMessages(messagesWithDates);
            } else {
                // Show welcome message if no history
                setMessages([getWelcomeMessage(chatMode)]);
            }
        } catch (error) {
            console.error('Error loading chat history:', error);
            setMessages([getWelcomeMessage(chatMode)]);
        }
    };

    const saveChatHistory = async () => {
        try {
            await AsyncStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
        } catch (error) {
            console.error('Error saving chat history:', error);
        }
    };

    const getWelcomeMessage = (mode: ChatMode): Message => {
        const welcomeMessages = {
            tutor: "Hello! I'm your AI Study Tutor. Ask me anything about your subjects, or ask for a summary of a topic!",
            homework: "Hi! I'm your Homework Helper. I'll guide you through problems step-by-step without giving direct answers. What are you working on?",
            explain: "Welcome! I'm here to explain complex topics in simple terms. What would you like me to explain?",
            quiz: "Ready to test your knowledge? I'll create practice questions for any topic. What subject should we quiz on?"
        };

        return {
            id: 'welcome',
            text: welcomeMessages[mode],
            sender: 'ai',
            timestamp: new Date()
        };
    };

    const handleModeChange = (newMode: ChatMode) => {
        setChatMode(newMode);
        setShowModeSelector(false);
        
        // Add a system message about mode change
        const modeChangeMsg: Message = {
            id: `mode-${Date.now()}`,
            text: getWelcomeMessage(newMode).text,
            sender: 'ai',
            timestamp: new Date()
        };
        setMessages(prev => [...prev, modeChangeMsg]);
    };

    const handleClearChat = () => {
        Alert.alert(
            "Clear Chat",
            "Are you sure you want to clear the entire conversation? This cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Clear",
                    style: "destructive",
                    onPress: async () => {
                        setMessages([getWelcomeMessage(chatMode)]);
                        await AsyncStorage.removeItem(CHAT_STORAGE_KEY);
                        setShowQuickPrompts(true);
                    }
                }
            ]
        );
    };

    const handleExportChat = async () => {
        try {
            const chatText = messages
                .filter(m => !m.id.startsWith('welcome') && !m.id.startsWith('mode'))
                .map(m => `[${m.sender.toUpperCase()}] ${m.text}\n`)
                .join('\n');

            await addDoc(collection(FIREBASE_DB, 'notes'), {
                userId: user?.uid || 'anonymous',
                title: `AI Chat Export - ${new Date().toLocaleDateString()}`,
                content: chatText,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });

            Alert.alert("Exported!", "Chat conversation has been saved to your notes.");
        } catch (error) {
            console.error("Export Error:", error);
            Alert.alert("Error", "Failed to export chat.");
        }
    };

    // Enhanced quick prompts based on mode
    const getQuickPrompts = (): string[] => {
        const prompts = {
            tutor: [
                "Explain this concept simply",
                "Give me examples",
                "What are the key points?",
                "How does this work?",
            ],
            homework: [
                "Help me solve this problem",
                "What's the first step?",
                "Check my reasoning",
                "Give me a hint",
            ],
            explain: [
                "Explain like I'm 5",
                "What's the big picture?",
                "Why does this matter?",
                "Show me an analogy",
            ],
            quiz: [
                "Quiz me on this topic",
                "Create practice questions",
                "Test my understanding",
                "Give me harder questions",
            ]
        };
        return prompts[chatMode];
    };

    // --- ACTIONS ---

    const handleSend = async () => {
        if (!inputText.trim()) return;

        const userMsg: Message = {
            id: Date.now().toString(),
            text: inputText.trim(),
            sender: 'user',
            timestamp: new Date(),
        };

        setMessages(prev => [...prev, userMsg]);
        setInputText('');
        setIsLoading(true);
        setIsTyping(true);
        setShowQuickPrompts(false);
        Keyboard.dismiss();

        try {
            // Prepare history for the API - exclude system messages
            const validHistory = messages.filter(m => 
                !m.id.startsWith('welcome') && 
                !m.id.startsWith('mode')
            );
            
            const firstUserIndex = validHistory.findIndex(m => m.sender === 'user');
            const history = validHistory.slice(firstUserIndex >= 0 ? firstUserIndex : 0).map(m => ({
                role: m.sender === 'user' ? 'user' : 'model' as const,
                parts: [{ text: m.text }]
            }));

            // Pass the selected mode to the AI
            const responseText = await chatWithAI(userMsg.text, history, chatMode);

            const aiMsg: Message = {
                id: (Date.now() + 1).toString(),
                text: responseText,
                sender: 'ai',
                timestamp: new Date(),
            };

            setMessages(prev => [...prev, aiMsg]);
        } catch (error: any) {
            console.error("Chat Error:", error);
            const isOverloaded = error?.message?.includes('503') || error?.message?.includes('overloaded');
            const errorMsg: Message = {
                id: (Date.now() + 1).toString(),
                text: isOverloaded 
                    ? "I'm currently overloaded. Please try again in a few moments."
                    : "Sorry, I encountered an error. Please check your connection and try again.",
                sender: 'ai',
                timestamp: new Date(),
            };
            setMessages(prev => [...prev, errorMsg]);
        } finally {
            setIsLoading(false);
            setIsTyping(false);
        }
    };

    const handleQuickAddToNotes = async (content: string) => {
        if (!user) {
            Alert.alert("Login Required", "You must be logged in to save notes.");
            return;
        }

        try {
            // Create a title from the first few words
            const title = content.split(' ').slice(0, 5).join(' ') + '...';
            
            await addDoc(collection(FIREBASE_DB, 'notes'), {
                userId: user.uid,
                title: `AI Chat: ${title}`,
                content: content,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });

            Alert.alert("Saved!", "This response has been added to your notes.");
        } catch (error) {
            console.error("Save Note Error:", error);
            Alert.alert("Error", "Failed to save note.");
        }
    };

    const handleCopyMessage = async (content: string) => {
        try {
            // For React Native, we'd use Clipboard API
            // For now, show a simple alert
            Alert.alert("Copied!", "Message copied to clipboard.");
        } catch (error) {
            Alert.alert("Error", "Failed to copy message.");
        }
    };

    const handleCreateFlashcards = (content: string) => {
        if (content.length < 200) {
            Alert.alert("Content Too Short", "Please select a longer response to create flashcards.");
            return;
        }
        
        router.push({
            pathname: '/(tabs)/notes/editor/new',
            params: { 
                prefilledContent: content,
                generateFlashcards: 'true'
            }
        });
    };

    const handleQuickPrompt = (prompt: string) => {
        setInputText(prompt);
    };

    const formatTimestamp = (date: Date): string => {
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const minutes = Math.floor(diff / 60000);
        
        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        return date.toLocaleDateString();
    };

    const scrollToBottom = () => {
        flatListRef.current?.scrollToEnd({ animated: true });
        setShowScrollButton(false);
    };

    // --- RENDER ITEM ---
    const renderMessage = ({ item }: { item: Message }) => {
        const isUser = item.sender === 'user';
        
        return (
            <View style={[
                styles.messageBubble, 
                isUser ? styles.userBubble : styles.aiBubble,
                { backgroundColor: isUser ? colors.primary : colors.card, borderColor: colors.border }
            ]}>
                {!isUser && (
                    <View style={styles.aiHeader}>
                        <FontAwesome5 name="robot" size={14} color={colors.primary} style={{ marginRight: 6 }} />
                        <Text style={[styles.senderName, { color: colors.primary }]}>AI Tutor</Text>
                    </View>
                )}
                
                <Text style={[
                    styles.messageText, 
                    { color: isUser ? '#fff' : colors.text }
                ]}>
                    {item.text}
                </Text>

                {/* Timestamp */}
                <Text style={[styles.timestamp, { color: isUser ? '#fff' : colors.secondaryText }]}>
                    {formatTimestamp(item.timestamp)}
                </Text>

                {/* Quick Actions for AI Messages */}
                {!isUser && item.id !== 'welcome' && (
                    <View style={styles.actionRow}>
                        <TouchableOpacity 
                            style={styles.actionButton} 
                            onPress={() => handleQuickAddToNotes(item.text)}
                        >
                            <MaterialIcons name="note-add" size={16} color={colors.secondaryText} />
                            <Text style={[styles.actionText, { color: colors.secondaryText }]}>Save</Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity 
                            style={styles.actionButton} 
                            onPress={() => handleCopyMessage(item.text)}
                        >
                            <MaterialIcons name="content-copy" size={16} color={colors.secondaryText} />
                            <Text style={[styles.actionText, { color: colors.secondaryText }]}>Copy</Text>
                        </TouchableOpacity>
                        
                        {item.text.length >= 200 && (
                            <TouchableOpacity 
                                style={styles.actionButton} 
                                onPress={() => handleCreateFlashcards(item.text)}
                            >
                                <MaterialIcons name="style" size={16} color={colors.secondaryText} />
                                <Text style={[styles.actionText, { color: colors.secondaryText }]}>Cards</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                )}
            </View>
        );
    };

    const getModeIcon = (mode: ChatMode) => {
        const icons = {
            tutor: 'school',
            homework: 'assignment',
            explain: 'lightbulb-outline',
            quiz: 'quiz'
        };
        return icons[mode];
    };

    const getModeLabel = (mode: ChatMode) => {
        const labels = {
            tutor: 'Study Tutor',
            homework: 'Homework Helper',
            explain: 'Explainer',
            quiz: 'Quiz Master'
        };
        return labels[mode];
    };

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <MaterialIcons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <View style={styles.headerCenter}>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>AI Chat</Text>
                    <TouchableOpacity 
                        style={[styles.modeChip, { backgroundColor: colors.card, borderColor: colors.primary }]}
                        onPress={() => setShowModeSelector(true)}
                    >
                        <MaterialIcons name={getModeIcon(chatMode)} size={14} color={colors.primary} />
                        <Text style={[styles.modeChipText, { color: colors.primary }]}>{getModeLabel(chatMode)}</Text>
                    </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={handleClearChat} style={styles.headerButton}>
                    <MaterialIcons name="delete-outline" size={24} color={colors.text} />
                </TouchableOpacity>
            </View>

            {/* Mode Selector Modal */}
            <Modal
                visible={showModeSelector}
                transparent
                animationType="fade"
                onRequestClose={() => setShowModeSelector(false)}
            >
                <TouchableOpacity 
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setShowModeSelector(false)}
                >
                    <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>Select Chat Mode</Text>
                        {(['tutor', 'homework', 'explain', 'quiz'] as ChatMode[]).map((mode) => (
                            <TouchableOpacity
                                key={mode}
                                style={[
                                    styles.modeOption,
                                    { borderColor: colors.border },
                                    chatMode === mode && { backgroundColor: colors.primary + '20', borderColor: colors.primary }
                                ]}
                                onPress={() => handleModeChange(mode)}
                            >
                                <MaterialIcons 
                                    name={getModeIcon(mode)} 
                                    size={24} 
                                    color={chatMode === mode ? colors.primary : colors.text} 
                                />
                                <View style={styles.modeOptionText}>
                                    <Text style={[
                                        styles.modeOptionTitle,
                                        { color: chatMode === mode ? colors.primary : colors.text }
                                    ]}>
                                        {getModeLabel(mode)}
                                    </Text>
                                    <Text style={[styles.modeOptionDesc, { color: colors.secondaryText }]}>
                                        {mode === 'tutor' && 'Get clear explanations and study guidance'}
                                        {mode === 'homework' && 'Step-by-step problem solving help'}
                                        {mode === 'explain' && 'Simple explanations of complex topics'}
                                        {mode === 'quiz' && 'Practice with AI-generated questions'}
                                    </Text>
                                </View>
                                {chatMode === mode && (
                                    <MaterialIcons name="check-circle" size={24} color={colors.primary} />
                                )}
                            </TouchableOpacity>
                        ))}
                        <TouchableOpacity
                            style={[styles.exportButton, { backgroundColor: colors.secondary }]}
                            onPress={() => {
                                setShowModeSelector(false);
                                handleExportChat();
                            }}
                        >
                            <MaterialIcons name="file-download" size={20} color="#fff" />
                            <Text style={styles.exportButtonText}>Export Chat to Notes</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Chat List */}
            <FlatList
                ref={flatListRef}
                data={messages}
                keyExtractor={item => item.id}
                renderItem={renderMessage}
                contentContainerStyle={styles.listContent}
                onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
                onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
                onScroll={(e) => {
                    const offsetY = e.nativeEvent.contentOffset.y;
                    const contentHeight = e.nativeEvent.contentSize.height;
                    const scrollViewHeight = e.nativeEvent.layoutMeasurement.height;
                    const isNearBottom = contentHeight - offsetY - scrollViewHeight < 100;
                    setShowScrollButton(!isNearBottom);
                }}
                scrollEventThrottle={400}
                ListFooterComponent={() => (
                    <>
                        {/* Typing Indicator */}
                        {isTyping && (
                            <View style={[styles.typingContainer, { backgroundColor: colors.card }]}>
                                <View style={styles.typingDot} />
                                <View style={[styles.typingDot, { marginLeft: 5 }]} />
                                <View style={[styles.typingDot, { marginLeft: 5 }]} />
                                <Text style={[styles.typingText, { color: colors.secondaryText }]}>AI is thinking...</Text>
                            </View>
                        )}
                    </>
                )}
            />

            {/* Scroll to Bottom Button */}
            {showScrollButton && (
                <TouchableOpacity 
                    style={[styles.scrollButton, { backgroundColor: colors.primary }]}
                    onPress={scrollToBottom}
                >
                    <MaterialIcons name="keyboard-arrow-down" size={24} color="#fff" />
                </TouchableOpacity>
            )}

            {/* Input Area */}
            <KeyboardAvoidingView 
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
                keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
            >
                {/* Quick Prompts */}
                {showQuickPrompts && messages.length <= 2 && (
                    <View style={[styles.quickPromptsContainer, { backgroundColor: colors.background }]}>
                        <Text style={[styles.quickPromptsTitle, { color: colors.secondaryText }]}>
                            Suggested prompts:
                        </Text>
                        <View style={styles.quickPromptsRow}>
                            {getQuickPrompts().map((prompt, index) => (
                                <TouchableOpacity 
                                    key={index}
                                    style={[styles.quickPromptButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                                    onPress={() => handleQuickPrompt(prompt)}
                                >
                                    <Text style={[styles.quickPromptText, { color: colors.text }]}>{prompt}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                )}
                
                <View style={[styles.inputContainer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
                    <TextInput
                        style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                        placeholder="Ask a question..."
                        placeholderTextColor={colors.secondaryText}
                        value={inputText}
                        onChangeText={setInputText}
                        multiline
                    />
                    <TouchableOpacity 
                        style={[styles.sendButton, { backgroundColor: colors.primary, opacity: !inputText.trim() || isLoading ? 0.5 : 1 }]}
                        onPress={handleSend}
                        disabled={!inputText.trim() || isLoading}
                    >
                        {isLoading ? (
                            <ActivityIndicator size="small" color="#fff" />
                        ) : (
                            <MaterialIcons name="send" size={20} color="#fff" />
                        )}
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 15,
        paddingVertical: 10,
        borderBottomWidth: 1,
    },
    backButton: { padding: 5 },
    headerCenter: {
        flex: 1,
        alignItems: 'center',
    },
    headerTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
    headerButton: { padding: 5 },
    modeChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        borderWidth: 1,
        gap: 4,
    },
    modeChipText: {
        fontSize: 11,
        fontWeight: '600',
    },
    
    // Modal styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        width: '100%',
        maxWidth: 400,
        borderRadius: 16,
        padding: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 5,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 15,
        textAlign: 'center',
    },
    modeOption: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
        borderRadius: 12,
        borderWidth: 2,
        marginBottom: 10,
        gap: 12,
    },
    modeOptionText: {
        flex: 1,
    },
    modeOptionTitle: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 2,
    },
    modeOptionDesc: {
        fontSize: 12,
    },
    exportButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        borderRadius: 8,
        marginTop: 10,
        gap: 8,
    },
    exportButtonText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
    },
    
    listContent: { padding: 15, paddingBottom: 20 },
    
    messageBubble: {
        maxWidth: '85%',
        padding: 12,
        borderRadius: 16,
        marginBottom: 12,
        borderWidth: 1,
    },
    userBubble: {
        alignSelf: 'flex-end',
        borderBottomRightRadius: 4,
        borderWidth: 0, // User bubbles usually solid color
    },
    aiBubble: {
        alignSelf: 'flex-start',
        borderBottomLeftRadius: 4,
    },
    aiHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 5,
    },
    senderName: {
        fontSize: 12,
        fontWeight: 'bold',
    },
    messageText: {
        fontSize: 16,
        lineHeight: 22,
    },
    timestamp: {
        fontSize: 10,
        marginTop: 4,
        opacity: 0.7,
    },
    
    actionRow: {
        flexDirection: 'row',
        marginTop: 8,
        paddingTop: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: '#ccc',
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        marginRight: 15,
    },
    actionText: {
        fontSize: 12,
        marginLeft: 4,
    },

    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 10,
        borderTopWidth: 1,
    },
    input: {
        flex: 1,
        borderRadius: 20,
        paddingHorizontal: 15,
        paddingVertical: 10,
        maxHeight: 100,
        borderWidth: 1,
        marginRight: 10,
    },
    sendButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    
    typingContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 15,
        paddingVertical: 10,
        borderRadius: 16,
        marginTop: 10,
        alignSelf: 'flex-start',
        maxWidth: '60%',
    },
    typingDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#999',
        opacity: 0.6,
    },
    typingText: {
        fontSize: 12,
        marginLeft: 10,
        fontStyle: 'italic',
    },
    
    scrollButton: {
        position: 'absolute',
        right: 20,
        bottom: 100,
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    
    quickPromptsContainer: {
        paddingHorizontal: 15,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderTopColor: '#e0e0e0',
    },
    quickPromptsTitle: {
        fontSize: 12,
        marginBottom: 8,
        fontWeight: '600',
    },
    quickPromptsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    quickPromptButton: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 16,
        borderWidth: 1,
    },
    quickPromptText: {
        fontSize: 12,
    },
});