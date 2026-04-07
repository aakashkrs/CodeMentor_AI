import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import axiosClient from "../utils/axiosClient";
import { Bot, Send, User2 } from 'lucide-react';

function ChatAi({problem}) {
    const [messages, setMessages] = useState([
        { role: 'model', parts:[{text: "Ask me for hints, edge cases, brute-force ideas, or a cleaner approach for this problem."}]}
    ]);
    const [isSending, setIsSending] = useState(false);

    const { register, handleSubmit, reset,formState: {errors} } = useForm();
    const messagesEndRef = useRef(null);

    const promptSuggestions = ["Small hint", "Optimal approach", "Edge cases"];

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const onSubmit = async (data) => {
        if (!data.message?.trim()) return;

        const nextUserMessage = { role: 'user', parts:[{text: data.message}] };
        const nextMessages = [...messages, nextUserMessage];

        setMessages(nextMessages);
        reset();
        setIsSending(true);

        try {
            
            const response = await axiosClient.post("/ai/chat", {
                messages: nextMessages,
                title:problem.title,
                description:problem.description,
                testCases: problem.visibleTestCases,
                startCode:problem.startCode
            });

           
            setMessages(prev => [...prev, { 
                role: 'model', 
                parts:[{text: response.data.message}] 
            }]);
        } catch (error) {
            console.error("API Error:", error);
            setMessages(prev => [...prev, { 
                role: 'model', 
                parts:[{
                    text: error.response?.data?.message || error.response?.data || "Error from AI Chatbot"
                }]
            }]);
        } finally {
            setIsSending(false);
        }
    };

    return (
        <div className="overflow-hidden rounded-2xl border border-base-300 bg-base-100">
            <div className="border-b border-base-300 bg-base-200/40 p-4 sm:p-5">
                <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-base-100 text-base-content">
                        <Bot size={18} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs font-medium uppercase tracking-[0.16em] text-base-content/55">
                            Question
                        </p>
                        <h3 className="mt-1 text-base font-semibold text-base-content sm:text-lg">
                            {problem?.title}
                        </h3>
                        <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-base-content/70">
                            {problem?.description}
                        </p>
                    </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                    {promptSuggestions.map((prompt) => (
                        <button
                            key={prompt}
                            type="button"
                            className="rounded-full border border-base-300 bg-base-100 px-3 py-1.5 text-xs text-base-content/75 transition hover:bg-base-200"
                            onClick={() => onSubmit({ message: prompt })}
                            disabled={isSending}
                        >
                            {prompt}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex items-center justify-between border-b border-base-300 bg-base-100 px-4 py-3 sm:px-5">
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-base-content/55">
                    Conversation
                </p>
                <p className="text-xs text-base-content/45">
                    Keep it simple
                </p>
            </div>

            <div className="max-h-[420px] min-h-[320px] space-y-4 overflow-y-auto p-4 sm:max-h-[480px] sm:p-5">
                {messages.map((msg, index) => (
                    <div 
                        key={index} 
                        className={`flex items-end gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                        {msg.role !== "user" && (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-base-200 text-base-content">
                                <Bot size={16} />
                            </div>
                        )}
                        <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[75%] ${
                            msg.role === "user"
                                ? "rounded-br-md bg-base-content text-base-100"
                                : "rounded-bl-md bg-base-200 text-base-content"
                        }`}>
                            {msg.parts[0].text}
                        </div>
                        {msg.role === "user" && (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-base-200 text-base-content">
                                <User2 size={16} />
                            </div>
                        )}
                    </div>
                ))}
                {isSending && (
                    <div className="flex items-end gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-base-200 text-base-content">
                            <Bot size={16} />
                        </div>
                        <div className="rounded-2xl rounded-bl-md bg-base-200 px-4 py-3">
                            <span className="loading loading-dots loading-sm"></span>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            <form 
                onSubmit={handleSubmit(onSubmit)} 
                className="border-t border-base-300 bg-base-100 p-4 sm:p-5"
            >
                <div className="flex items-center gap-2 rounded-2xl border border-base-300 bg-base-100 p-2 pl-4">
                    <input 
                        placeholder="Ask for a hint, complexity help, or debugging guidance..." 
                        className="input h-11 flex-1 border-0 bg-transparent px-0 text-sm shadow-none outline-none focus:outline-none sm:text-base" 
                        {...register("message", { required: true, minLength: 2 })}
                    />
                    <button 
                        type="submit" 
                        className={`btn shrink-0 rounded-full px-4 ${isSending ? 'btn-disabled' : 'btn-ghost'}`}
                        disabled={errors.message || isSending}
                    >
                        <Send size={18} />
                    </button>
                </div>
                <p className="mt-3 text-xs text-base-content/45">
                    Ask for hints, edge cases, or debugging help.
                </p>
            </form>
        </div>
    );
}

export default ChatAi;
