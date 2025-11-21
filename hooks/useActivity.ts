// D:\New folder (2)\smartstudy\hooks\useActivity.ts

import { useState, useEffect } from 'react';
import { 
    collection, 
    query, 
    onSnapshot, 
    orderBy, 
    limit
} from 'firebase/firestore'; 
// NOTE: Adjust the path below if your firebaseConfig is elsewhere
import { FIREBASE_DB, FIREBASE_AUTH } from '../constants/firebaseConfig'; 
import { Activity } from '../app/(tabs)/index'; 

/**
 * Custom hook to fetch and manage recent user activity from Firebase Firestore.
 * This sets up a real-time listener for the last 5 activities.
 */
export function useActivity() {
    const [activity, setActivity] = useState<Activity[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const user = FIREBASE_AUTH.currentUser;
        if (!user) {
            // Handle unauthenticated state gracefully
            setError("User not authenticated for activity tracking.");
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        setError(null);
        
        // 1. Create a query for the 'activity' collection
        const activityQuery = query(
            collection(FIREBASE_DB, 'activity'),
            // In a real app, you must add a 'where' clause here 
            // where('userId', '==', user.uid), 
            orderBy('date', 'desc'), 
            limit(5)
        );

        // 2. Set up the real-time listener
        const unsubscribe = onSnapshot(activityQuery, (snapshot) => {
            try {
                const fetchedActivity: Activity[] = snapshot.docs.map(doc => {
                    const data = doc.data();
                    
                    // Convert date (assuming it's a Firestore Timestamp)
                    const dateString = data.date 
                        ? data.date.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                        : 'Unknown Date';

                    return {
                        id: doc.id,
                        title: data.title || 'Unknown Activity',
                        type: data.type || 'Task', // 'Task' or 'Quiz'
                        status: data.status || 'completed', // 'completed' or 'started'
                        date: dateString,
                    } as Activity;
                });
                
                setActivity(fetchedActivity);
                setIsLoading(false);
                
            } catch (err) {
                console.error("Firebase Activity Listener Error:", err);
                setError("Failed to fetch recent activity.");
                setIsLoading(false);
            }
        }, (dbError) => {
            console.error("Firebase Snapshot Error:", dbError);
            setError("Connection error: Could not listen for activity.");
            setIsLoading(false);
        });

        // 3. Cleanup function
        return () => unsubscribe();
        
    }, []); 

    return {
        activity,
        isLoading,
        error,
    };
}