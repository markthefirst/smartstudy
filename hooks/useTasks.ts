// D:\New folder (2)\smartstudy\hooks\useTasks.ts

import { useState, useEffect } from 'react';
import { 
    collection, 
    query, 
    onSnapshot, 
    orderBy, 
    Timestamp // Import the Timestamp type
} from 'firebase/firestore'; 

import { FIREBASE_DB } from '../constants/firebaseConfig'; 

// Import the Task type definition
import { Task } from '../app/(tabs)/index'; 

// Extend the Task type to match how it's stored in Firestore before conversion
type FirestoreTask = Omit<Task, 'dueDate'> & {
    dueDate: Timestamp; // Dates are stored as Timestamps in Firestore
};


/**
 * Custom hook to fetch and manage user tasks from Firebase Firestore.
 * This sets up a real-time listener for the 'tasks' collection.
 */
export function useTasks() {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setIsLoading(true);
        setError(null);
        
        // 1. Create a query for the 'tasks' collection, ordered by dueDate
        const tasksQuery = query(
            collection(FIREBASE_DB, 'tasks'),
            orderBy('dueDate', 'asc')
        );

        // 2. Set up the real-time listener
        const unsubscribe = onSnapshot(tasksQuery, (snapshot) => {
            try {
                const fetchedTasks: Task[] = snapshot.docs.map(doc => {
                    const data = doc.data() as FirestoreTask;
                    
                    // Convert Firebase Timestamp back to a readable string for the component
                    // We'll use the short format (e.g., "Nov 4")
                    const date = data.dueDate instanceof Timestamp 
                        ? data.dueDate.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                        : 'No Date';

                    return {
                        id: doc.id,
                        title: data.title || 'Untitled Task',
                        dueDate: date,
                        priority: data.priority || 'Low',
                    };
                });
                
                setTasks(fetchedTasks);
                setIsLoading(false);
                
            } catch (err) {
                console.error("Firebase Task Listener Error:", err);
                setError("Failed to fetch tasks from the database.");
                setIsLoading(false);
            }
        }, (dbError) => {
           
            console.error("Firebase Snapshot Error:", dbError);
            setError("Connection error: Could not listen for tasks.");
            setIsLoading(false);
        });

        
        return () => unsubscribe();
        
    }, []); 

    
    return {
        tasks,
        isLoading,
        error,
        
    };
}