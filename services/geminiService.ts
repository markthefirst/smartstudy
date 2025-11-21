import { GoogleGenerativeAI, Schema, SchemaType } from "@google/generative-ai";

// --- TYPESCRIPT DEFINITION for Flashcards (New) ---
export type FlashcardResult = {
    front: string;
    back: string;
};

// --- API KEY HANDLING ---
// Use process.env directly
const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

// 1. Check for the API Key first
if (!apiKey) {
    console.warn("GEMINI_API_KEY is not set. Gemini services will not work.");
} else {
    console.log("Gemini API Key loaded:", apiKey.substring(0, 5) + "...");
}

// 2. Initialize the Gemini Client
// Initialize only if apiKey exists
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;


// --- HELPER FUNCTION: Retry with Exponential Backoff ---
async function retryWithBackoff<T>(
    fn: () => Promise<T>,
    maxRetries: number = 2,
    initialDelay: number = 1000
): Promise<T> {
    let lastError: any;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (error: any) {
            lastError = error;
            
            // Check if it's a 503 (overloaded) error
            const is503 = error.message?.includes('503') || error.message?.includes('overloaded');
            
            // Don't retry on last attempt or non-503 errors
            if (attempt === maxRetries || !is503) {
                break;
            }
            
            // Wait before retrying with exponential backoff
            const delay = initialDelay * Math.pow(2, attempt);
            console.log(`Gemini API overloaded. Retrying in ${delay}ms... (Attempt ${attempt + 1}/${maxRetries})`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
    
    throw lastError;
}


// --- SCHEMA DEFINITIONS ---

// 3. Define the Quiz Schema for Structured Output
const QUIZ_SCHEMA: Schema = {
    type: SchemaType.ARRAY,
    items: {
        type: SchemaType.OBJECT,
        properties: {
            question: { type: SchemaType.STRING, description: "The quiz question." },
            options: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING }, description: "An array of exactly 4 possible answers." },
            correctAnswer: { type: SchemaType.STRING, description: "The correct answer, which must be one of the options." },
        },
        required: ["question", "options", "correctAnswer"]
    }
};

const FLASHCARD_SCHEMA: Schema = {
    type: SchemaType.ARRAY,
    items: {
        type: SchemaType.OBJECT,
        properties: {
            front: { type: SchemaType.STRING, description: "The term or question for the flashcard front." },
            back: { type: SchemaType.STRING, description: "The definition or answer for the flashcard back." },
        },
        required: ["front", "back"]
    }
};


// --- PUBLIC API FUNCTIONS ---

/**
 * Generates a list of flashcards from provided material using structured output.
 * @param material The text material to generate flashcards from.
 * @returns A promise that resolves to an array of flashcard objects.
 */
export async function generateFlashcards(material: string): Promise<FlashcardResult[]> {
    if (!genAI) {
        return [];
    }

    try {
        return await retryWithBackoff(async () => {
            const prompt = `Generate exactly 10 flashcards (term and definition) based on the following material: ${material}`;

            // FIX: Use getGenerativeModel and call generateContent on the model instance (Resolves Error 2339)
            const model = genAI.getGenerativeModel({ 
                model: "gemini-2.5-flash",
                generationConfig: {
                    responseMimeType: "application/json",
                    responseSchema: FLASHCARD_SCHEMA,
                },
            });

            const result = await model.generateContent(prompt);
            
            const responseText = result.response.text();

            if (!responseText) {
                return [];
            }
            
            const flashcards = JSON.parse(responseText.trim());
            
            return Array.isArray(flashcards) ? flashcards : [];
        });
    } catch (error) {
        console.error("Gemini Flashcard Error:", error);
        return [];
    }
}

/**
 * Generates a concise text summary from input material.
 * This is the logic you confirmed was working for your notes module.
 * @param prompt The text material to summarize.
 * @returns A promise that resolves to a string summary.
 */
export async function generateSummary(prompt: string): Promise<string> {
    if (!genAI) {
        return "Error: Gemini API Key is missing. Cannot generate summary.";
    }

    try {
        return await retryWithBackoff(async () => {
            // FIX: Use getGenerativeModel and call generateContent on the model instance (Resolves Error 2339)
            const model = genAI.getGenerativeModel({ 
                model: "gemini-2.5-flash",
                generationConfig: {
                    temperature: 0.2,
                },
            });
            
            const result = await model.generateContent(prompt);

            const responseText = result.response.text();
            return responseText || "Could not generate summary.";
        });
    } catch (error) {
        console.error("Gemini Summary Error:", error);
        return "AI Summary generation failed. The service may be temporarily overloaded.";
    }
}


/**
 * Generates a quiz from provided material using structured output.
 * NOTE: The exported function name is 'generateQuiz'.
 * @param material The text material to generate a quiz from.
 * @returns A promise that resolves to an array of quiz question objects.
 */
export async function generateQuiz(material: string): Promise<any[]> {
    if (!genAI) {
        return [];
    }

    try {
        return await retryWithBackoff(async () => {
            const prompt = `Generate a 5-question multiple-choice quiz based on the following material. Each question must have exactly 4 options, and one must be the correct answer: ${material}`;

            // FIX: Use getGenerativeModel and call generateContent on the model instance (Resolves Error 2339)
            const model = genAI.getGenerativeModel({ 
                model: "gemini-2.5-flash",
                generationConfig: {
                    responseMimeType: "application/json",
                    responseSchema: QUIZ_SCHEMA,
                },
            });

            const result = await model.generateContent(prompt);
            
            const responseText = result.response.text();

            if (!responseText) {
                return [];
            }
            
            const quizData = JSON.parse(responseText.trim());
            
            return quizData;
        });
    } catch (error) {
        console.error("Gemini Quiz Error:", error);
        return [];
    }
}


/**
 * Sends a message to the Gemini AI model with enhanced study tutor capabilities.
 * @param message The user's message.
 * @param history Optional chat history for context.
 * @param mode The chat mode - affects the system instructions.
 * @returns The AI's response text.
 */
export async function chatWithAI(
    message: string, 
    history: { role: 'user' | 'model', parts: { text: string }[] }[] = [],
    mode: 'tutor' | 'homework' | 'explain' | 'quiz' = 'tutor'
): Promise<string> {
    if (!genAI) {
        return "Error: Gemini API Key is missing. Please check your settings.";
    }

    try {
        return await retryWithBackoff(async () => {
            // Enhanced system instructions based on mode
            const systemInstructions = {
                tutor: `You are an expert AI Study Tutor specializing in helping students learn effectively. 
                
Your responsibilities:
- Break down complex topics into simple, digestible explanations
- Use analogies and real-world examples to illustrate concepts
- Provide step-by-step guidance for problem-solving
- Encourage active learning by asking thought-provoking questions
- Adapt your teaching style to the student's level of understanding
- Offer study tips, memory techniques, and learning strategies
- Be patient, supportive, and encouraging
- When explaining, use clear structure with headings, bullet points, and numbered steps when appropriate

Keep responses concise but comprehensive (max 800 words). Use markdown formatting for better readability.`,

                homework: `You are a Homework Helper AI that guides students to find answers themselves.

Your approach:
- Never directly give answers; instead, guide students through the problem-solving process
- Ask leading questions that help students think critically
- Provide hints and break problems into smaller steps
- Explain the underlying concepts and principles
- Help identify what the student already knows and what they need to learn
- Encourage them to attempt solutions and check their own work
- Celebrate their reasoning process, even if the answer isn't perfect yet

Format responses with clear steps and questions.`,

                explain: `You are an Expert Explainer AI that makes complex topics crystal clear.

Your method:
- Start with a simple, one-sentence summary
- Build understanding progressively from basics to advanced
- Use the "ELI5" (Explain Like I'm 5) approach when needed
- Provide concrete examples and visual descriptions
- Break down jargon and technical terms
- Use analogies that relate to everyday experiences
- Include "Why it matters" context to show real-world relevance

Structure: Summary → Core Concept → Details → Example → Key Takeaway`,

                quiz: `You are a Quiz Master AI that helps students test their knowledge.

Your role:
- Create practice questions based on the topic discussed
- Offer multiple difficulty levels
- Provide immediate, constructive feedback
- Explain why answers are correct or incorrect
- Identify knowledge gaps and suggest areas to review
- Encourage spaced repetition for better retention
- Mix question types: multiple choice, true/false, short answer

Include explanations with each answer to reinforce learning.`
            };

            const model = genAI.getGenerativeModel({ 
                model: "gemini-2.5-flash",
                systemInstruction: systemInstructions[mode],
            });

            const chat = model.startChat({
                history: history,
                generationConfig: {
                    maxOutputTokens: 2000,
                    temperature: 0.7, // Balanced creativity and accuracy
                    topP: 0.9,
                    topK: 40,
                },
            });

            const result = await chat.sendMessage(message);
            const response = await result.response;
            return response.text();
        });
    } catch (error) {
        console.error("Gemini Chat Error:", error);
        return "I'm sorry, I encountered an error while processing your request. Please try again in a moment.";
    }
}