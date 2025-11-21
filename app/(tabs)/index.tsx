// D:\New folder (2)\smartstudy\app\(tabs)\index.tsx

import { FontAwesome5, MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, router } from 'expo-router';
import { collection, getDocs } from 'firebase/firestore';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FIREBASE_DB } from '../../constants/firebaseConfig';
import { useTheme } from '../../context/ThemeContext';
import { useActivity } from '../../hooks/useActivity';
import { useTasks } from '../../hooks/useTasks';

const { width } = Dimensions.get('window');

// --- TYPE DEFINITIONS ---
type ThemeColors = ReturnType<typeof useTheme>['colors'];

export type Task = {
    id: string;
    title: string;
    dueDate: string;
    priority: 'High' | 'Medium' | 'Low';
    completed?: boolean;
    deadline?: Date;
};

export type Activity = {
    id: string;
    title: string;
    type: 'Task' | 'Quiz';
    status: 'completed' | 'started';
    date: string;
};

type Stats = {
    totalTasks: number;
    completedTasks: number;
    activeTasks: number;
    totalFlashcards: number;
    totalNotes: number;
    totalQuizzes: number;
};
// ----------------------------

// REMOVED: DUMMY_TASKS and DUMMY_ACTIVITY

// --- STAT CARD COMPONENT ---
const StatCard: React.FC<{ 
    title: string, 
    value: number, 
    icon: string, 
    colors: ThemeColors,
    gradientColors: readonly [string, string, ...string[]],
    onPress?: () => void 
}> = ({ title, value, icon, colors, gradientColors, onPress }) => (
    <TouchableOpacity 
        style={styles.statCard} 
        onPress={onPress}
        disabled={!onPress}
    >
        <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.statCardGradient}
        >
            <MaterialIcons name={icon as any} size={32} color="#fff" />
            <Text style={styles.statValue}>{value}</Text>
            <Text style={styles.statTitle}>{title}</Text>
        </LinearGradient>
    </TouchableOpacity>
);

// --- PROGRESS BAR COMPONENT ---
const ProgressBar: React.FC<{ progress: number, colors: ThemeColors }> = ({ progress, colors }) => (
    <View style={styles.progressContainer}>
        <View style={styles.progressLabels}>
            <Text style={[styles.progressText, { color: colors.text }]}>Progress Today</Text>
            <Text style={[styles.progressPercentage, { color: colors.primary }]}>{Math.round(progress)}%</Text>
        </View>
        <View style={[styles.progressBarBg, { backgroundColor: colors.border }]}>
            <View 
                style={[
                    styles.progressBarFill, 
                    { 
                        backgroundColor: colors.primary,
                        width: `${Math.min(progress, 100)}%` 
                    }
                ]} 
            />
        </View>
    </View>
);

// --- 3. Component for Task Items ---
const TaskItem: React.FC<{ task: Task, colors: ThemeColors }> = ({ task, colors }) => (
    // Note: The /tasks/{id} route will use the file app/tasks/[id].tsx
    <TouchableOpacity onPress={() => router.push(`/tasks/${task.id}` as any)}>
        <View style={[styles.taskItem, { borderLeftColor: task.priority === 'High' ? colors.danger : colors.primary }]}>
            <View style={styles.taskTextContainer}>
                <Text style={[styles.taskTitle, { color: colors.text }]}>{task.title}</Text>
                <Text style={[styles.taskDetails, { color: colors.secondaryText }]}>
                    Due: {task.dueDate} · Priority: {task.priority}
                </Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={colors.primary} />
        </View>
    </TouchableOpacity>
);

// --- 4. Component for Activity Items ---
const ActivityItem: React.FC<{ activity: Activity, colors: ThemeColors }> = ({ activity, colors }) => (
    <View style={[styles.activityItem, { borderBottomColor: colors.border }]}>
        <MaterialIcons 
            name={activity.status === 'completed' ? 'check-circle' : 'play-circle-outline'} 
            size={20} 
            color={colors.secondaryText} 
            style={{ marginRight: 10 }}
        />
        <View style={styles.activityTextContainer}>
            <Text style={[styles.activityTitle, { color: colors.text }]}>{activity.title}</Text>
            <Text style={[styles.activityDetails, { color: colors.secondaryText }]}>
                {activity.type} {activity.status} · {activity.date}
            </Text>
        </View>
    </View>
);

import FloatingActionButton from '../../components/FloatingActionButton';

// --- Tool Button Helper Component ---
const ToolButton: React.FC<{ title: string, icon: string, onPress: () => void, colors: ThemeColors }> = ({ title, icon, onPress, colors }) => (
    <TouchableOpacity style={styles.toolButton} onPress={onPress}>
        <MaterialIcons name={icon as any} size={30} color={colors.primary} />
        <Text style={[styles.toolButtonText, { color: colors.text }]}>{title}</Text>
    </TouchableOpacity>
);

// --- Main Screen Component ---
export default function HomeScreen() {
    const { colors } = useTheme(); 
    const { tasks, isLoading: tasksLoading, error: tasksError } = useTasks(); 
    const { activity, isLoading: activityLoading, error: activityError } = useActivity();
    const [stats, setStats] = useState<Stats>({
        totalTasks: 0,
        completedTasks: 0,
        activeTasks: 0,
        totalFlashcards: 0,
        totalNotes: 0,
        totalQuizzes: 0,
    });
    const [statsLoading, setStatsLoading] = useState(true);
    
    const userName = "Mark"; 

    // Fetch statistics from Firebase
    useEffect(() => {
        const fetchStats = async () => {
            try {
                setStatsLoading(true);

                // Fetch tasks count
                const tasksSnapshot = await getDocs(collection(FIREBASE_DB, 'tasks'));
                const totalTasks = tasksSnapshot.size;
                const completedTasks = tasksSnapshot.docs.filter(doc => doc.data().completed === true).length;
                const activeTasks = totalTasks - completedTasks;

                // Fetch flashcard decks count
                const flashcardsSnapshot = await getDocs(collection(FIREBASE_DB, 'flashcardDecks'));
                const totalFlashcards = flashcardsSnapshot.size;

                // Fetch notes count
                const notesSnapshot = await getDocs(collection(FIREBASE_DB, 'notes'));
                const totalNotes = notesSnapshot.size;

                // Fetch quizzes count
                const quizzesSnapshot = await getDocs(collection(FIREBASE_DB, 'quizzes'));
                const totalQuizzes = quizzesSnapshot.size;

                setStats({
                    totalTasks,
                    completedTasks,
                    activeTasks,
                    totalFlashcards,
                    totalNotes,
                    totalQuizzes,
                });
            } catch (error) {
                console.error('Error fetching stats:', error);
            } finally {
                setStatsLoading(false);
            }
        };

        fetchStats();
    }, [tasks]); // Re-fetch when tasks change

    // Calculate progress percentage
    const progressPercentage = stats.totalTasks > 0 
        ? (stats.completedTasks / stats.totalTasks) * 100 
        : 0;

    // Filter tasks to show only active and upcoming
    const upcomingTasks = tasks
        .filter(task => !task.completed)
        .slice(0, 3);
    
    // Header Right Icons (Profile only)
    const renderHeaderRight = () => (
        <TouchableOpacity 
            style={styles.headerIcon}
            onPress={() => router.push('/profile')} 
            accessibilityLabel="Open User Profile"
        >
            <FontAwesome5 name="user-circle" size={24} color={colors.primary} />
        </TouchableOpacity>
    );

    const navigateToTasks = useCallback(() => {
        router.push('/tasks' as any);
    }, []);

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return "Good Morning";
        if (hour < 18) return "Good Afternoon";
        return "Good Evening";
    };


    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <Stack.Screen 
                options={{
                    headerShown: true, 
                    headerShadowVisible: false, 
                    headerStyle: {
                        backgroundColor: colors.background,
                    },
                    headerRight: renderHeaderRight,
                    headerTitle: '', 
                }}
            />
            
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                
                {/* 1. Enhanced Welcome Message with Greeting */}
                <View style={styles.welcomeContainer}>
                    <Text style={[styles.greetingText, { color: colors.secondaryText }]}>
                        {getGreeting()},
                    </Text>
                    <Text style={[styles.welcomeText, { color: colors.text }]}>{userName}! 👋</Text>
                </View>

                {/* 2. Statistics Cards Grid */}
                {statsLoading ? (
                    <ActivityIndicator size="large" color={colors.primary} style={{ paddingVertical: 20 }} />
                ) : (
                    <>
                        <View style={styles.statsGrid}>
                            <StatCard 
                                title="Active Tasks"
                                value={stats.activeTasks}
                                icon="assignment"
                                colors={colors}
                                gradientColors={['#667eea', '#764ba2']}
                                onPress={navigateToTasks}
                            />
                            <StatCard 
                                title="Flashcards"
                                value={stats.totalFlashcards}
                                icon="style"
                                colors={colors}
                                gradientColors={['#f093fb', '#f5576c']}
                                onPress={() => router.push('/flashcards' as any)}
                            />
                            <StatCard 
                                title="Notes"
                                value={stats.totalNotes}
                                icon="description"
                                colors={colors}
                                gradientColors={['#4facfe', '#00f2fe']}
                                onPress={() => router.push('/notes' as any)}
                            />
                            <StatCard 
                                title="Quizzes"
                                value={stats.totalQuizzes}
                                icon="quiz"
                                colors={colors}
                                gradientColors={['#43e97b', '#38f9d7']}
                                onPress={() => router.push('/quiz' as any)}
                            />
                        </View>

                        {/* 3. Progress Bar */}
                        {stats.totalTasks > 0 && (
                            <View style={[styles.sectionContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <ProgressBar progress={progressPercentage} colors={colors} />
                                <Text style={[styles.progressSubtext, { color: colors.secondaryText }]}>
                                    {stats.completedTasks} of {stats.totalTasks} tasks completed
                                </Text>
                            </View>
                        )}
                    </>
                )}

                {/* 4. Upcoming Tasks Section */}
                <View style={[styles.sectionContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>Upcoming Tasks</Text>
                        {stats.activeTasks > 0 && (
                            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                                <Text style={styles.badgeText}>{stats.activeTasks}</Text>
                            </View>
                        )}
                    </View>
                    {tasksLoading ? (
                        <ActivityIndicator size="small" color={colors.primary} style={{ paddingVertical: 10 }} />
                    ) : tasksError ? (
                        <Text style={[styles.emptyStateText, { color: colors.danger }]}>Error: {tasksError}</Text>
                    ) : upcomingTasks.length > 0 ? (
                        upcomingTasks.map((task) => (
                            <TaskItem key={task.id} task={task} colors={colors} /> 
                        ))
                    ) : (
                        <View style={styles.emptyState}>
                            <MaterialIcons name="check-circle" size={48} color={colors.primary} />
                            <Text style={[styles.emptyStateText, { color: colors.secondaryText }]}>
                                All caught up! No pending tasks.
                            </Text>
                        </View>
                    )}
                    {upcomingTasks.length > 0 && (
                        <TouchableOpacity 
                            style={styles.viewAllButton}
                            onPress={navigateToTasks}
                        >
                            <Text style={[styles.viewAllText, { color: colors.primary }]}>View All Tasks</Text>
                            <MaterialIcons name="arrow-forward" size={16} color={colors.primary} />
                        </TouchableOpacity>
                    )}
                </View>

                {/* 5. Quick Actions Section */}
                <View style={[styles.sectionContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
                    <View style={styles.quickActionsGrid}>
                        <TouchableOpacity 
                            style={[styles.quickActionButton, { backgroundColor: colors.background }]}
                            onPress={() => router.push('/tasks/create' as any)}
                        >
                            <View style={[styles.quickActionIconCircle, { backgroundColor: '#667eea20' }]}>
                                <MaterialIcons name="add-task" size={28} color="#667eea" />
                            </View>
                            <Text style={[styles.quickActionText, { color: colors.text }]}>New Task</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                            style={[styles.quickActionButton, { backgroundColor: colors.background }]}
                            onPress={() => router.push('/notes/editor/new' as any)}
                        >
                            <View style={[styles.quickActionIconCircle, { backgroundColor: '#4facfe20' }]}>
                                <MaterialIcons name="note-add" size={28} color="#4facfe" />
                            </View>
                            <Text style={[styles.quickActionText, { color: colors.text }]}>New Note</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                            style={[styles.quickActionButton, { backgroundColor: colors.background }]}
                            onPress={() => router.push('/flashcards/create' as any)}
                        >
                            <View style={[styles.quickActionIconCircle, { backgroundColor: '#f093fb20' }]}>
                                <MaterialIcons name="style" size={28} color="#f093fb" />
                            </View>
                            <Text style={[styles.quickActionText, { color: colors.text }]}>Flashcards</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                            style={[styles.quickActionButton, { backgroundColor: colors.background }]}
                            onPress={() => router.push('/quiz/create' as any)}
                        >
                            <View style={[styles.quickActionIconCircle, { backgroundColor: '#43e97b20' }]}>
                                <MaterialIcons name="quiz" size={28} color="#43e97b" />
                            </View>
                            <Text style={[styles.quickActionText, { color: colors.text }]}>Quiz</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                            style={[styles.quickActionButton, { backgroundColor: colors.background }]}
                            onPress={() => router.push('/chat' as any)}
                        >
                            <View style={[styles.quickActionIconCircle, { backgroundColor: '#f5576c20' }]}>
                                <MaterialIcons name="chat" size={28} color="#f5576c" />
                            </View>
                            <Text style={[styles.quickActionText, { color: colors.text }]}>AI Tutor</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                            style={[styles.quickActionButton, { backgroundColor: colors.background }]}
                            onPress={() => router.push('/profile' as any)}
                        >
                            <View style={[styles.quickActionIconCircle, { backgroundColor: '#764ba220' }]}>
                                <MaterialIcons name="settings" size={28} color="#764ba2" />
                            </View>
                            <Text style={[styles.quickActionText, { color: colors.text }]}>Settings</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* 6. Recent Activity Section */}
                {activity.length > 0 && (
                    <View style={[styles.sectionContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Activity</Text>
                        {activityLoading ? (
                            <ActivityIndicator size="small" color={colors.primary} style={{ paddingVertical: 10 }} />
                        ) : activityError ? (
                            <Text style={[styles.emptyStateText, { color: colors.danger }]}>Error: {activityError}</Text>
                        ) : (
                            activity.slice(0, 3).map((act) => (
                                <ActivityItem key={act.id} activity={act} colors={colors} />
                            ))
                        )}
                    </View>
                )}

            </ScrollView>
            
            {/* Floating Action Button (FAB) */}
            <FloatingActionButton />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    scrollContent: { paddingHorizontal: 20, paddingBottom: 100 }, 
    headerIcon: { marginRight: 10, padding: 5 },
    
    // Welcome section
    welcomeContainer: { marginTop: 10, marginBottom: 20 },
    greetingText: { fontSize: 16, marginBottom: 4 },
    welcomeText: { fontSize: 32, fontWeight: 'bold' },
    
    // Stats grid
    statsGrid: { 
        flexDirection: 'row', 
        flexWrap: 'wrap', 
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    statCard: { 
        width: (width - 50) / 2, 
        marginBottom: 10,
        borderRadius: 16,
        overflow: 'hidden',
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    statCardGradient: {
        padding: 20,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 120,
    },
    statValue: { 
        fontSize: 32, 
        fontWeight: 'bold', 
        color: '#fff',
        marginTop: 8,
    },
    statTitle: { 
        fontSize: 12, 
        color: '#fff',
        opacity: 0.9,
        marginTop: 4,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    
    // Progress bar
    progressContainer: { marginBottom: 10 },
    progressLabels: { 
        flexDirection: 'row', 
        justifyContent: 'space-between', 
        marginBottom: 8 
    },
    progressText: { fontSize: 14, fontWeight: '600' },
    progressPercentage: { fontSize: 14, fontWeight: 'bold' },
    progressBarBg: { 
        height: 8, 
        borderRadius: 4,
        overflow: 'hidden',
    },
    progressBarFill: { 
        height: '100%', 
        borderRadius: 4,
    },
    progressSubtext: { 
        fontSize: 12, 
        marginTop: 8,
        textAlign: 'center',
    },
    
    // Section containers
    sectionContainer: { 
        borderRadius: 12, 
        padding: 15, 
        marginBottom: 20, 
        borderWidth: 1 
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
    },
    sectionTitle: { 
        fontSize: 20, 
        fontWeight: 'bold',
        flex: 1,
    },
    badge: {
        minWidth: 24,
        height: 24,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 8,
    },
    badgeText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: 'bold',
    },
    
    // Empty states
    emptyState: {
        alignItems: 'center',
        paddingVertical: 20,
    },
    emptyStateText: { 
        fontSize: 14, 
        paddingVertical: 10,
        textAlign: 'center',
    },
    
    // Task items
    taskItem: { 
        flexDirection: 'row', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        paddingVertical: 12, 
        borderLeftWidth: 5, 
        paddingLeft: 10, 
        marginBottom: 5 
    },
    taskTextContainer: { flex: 1 },
    taskTitle: { fontSize: 16, fontWeight: '600' },
    taskDetails: { fontSize: 12, marginTop: 2 },
    
    // View all button
    viewAllButton: { 
        alignItems: 'center',
        paddingTop: 10,
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 4,
    },
    viewAllText: { fontSize: 14, fontWeight: 'bold' },
    
    // Activity items
    activityItem: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        paddingVertical: 10, 
        borderBottomWidth: StyleSheet.hairlineWidth 
    },
    activityTextContainer: { flex: 1 },
    activityTitle: { fontSize: 15, fontWeight: '500' },
    activityDetails: { fontSize: 12, marginTop: 2 },
    
    // Quick actions
    quickActionsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 10,
    },
    quickActionButton: {
        width: (width - 70) / 3,
        alignItems: 'center',
        padding: 15,
        borderRadius: 12,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
    },
    quickActionIconCircle: {
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    quickActionText: {
        fontSize: 12,
        fontWeight: '600',
        textAlign: 'center',
    },
    
    // Legacy styles (kept for compatibility)
    studyToolsContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', marginTop: 5 },
    toolButton: { alignItems: 'center', width: '30%', paddingVertical: 10, borderRadius: 8 },
    toolButtonText: { fontSize: 12, marginTop: 5, fontWeight: '600', textAlign: 'center' },
    fab: {
        position: 'absolute', bottom: 25, right: 25, width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center',
        shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 3.84, elevation: 5,
    },
});