import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Send, Sparkles, User, MessageSquare, Bot, HelpCircle, ArrowDown } from "lucide-react";
import { ChatMessage, UserProfile, DayTask } from "../types";

interface AiMentorProps {
  userProfile: UserProfile;
  currentDayContent?: DayTask;
}

export const AiMentor: React.FC<AiMentorProps> = ({ userProfile, currentDayContent }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const quickPrompts = [
    "Run a mock interview on today's topic",
    "Help me optimize my practice solution",
    "How do I highlight my CGPA on my resume?",
    "What are the core interview rounds at Stripe?",
  ];

  // Initialize with welcome message if empty
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          id: "welcome",
          sender: "mentor",
          text: `Hello ${userProfile.name}! 👋 I am your dedicated AI Placement Coach. \n\nI have fully reviewed your Placement MRI. I see your target role is **${userProfile.targetRole}**, and you're currently aiming to close skill gaps in topics like **${userProfile.skillGaps.map((g) => g.skill).join(", ") || "General Prep"}**.\n\nHow can I help you today? You can ask me to run a mock interview, review your resume details, or give you hints on today's coding/business challenges!`,
          timestamp: Date.now(),
        },
      ]);
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: textToSend,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setIsLoading(true);

    try {
      const chatHistoryForApi = [...messages, userMsg].map((m) => ({
        sender: m.sender,
        text: m.text,
      }));

      const response = await fetch("/api/mentor-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: chatHistoryForApi,
          userProfile,
          currentDayContent,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to get mentor response.");
      }

      const data = await response.json();

      const mentorMsg: ChatMessage = {
        id: `mentor-${Date.now()}`,
        sender: "mentor",
        text: data.text || "I apologize, but I had some issues compiling my thoughts. Let me try again.",
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, mentorMsg]);
    } catch (error: any) {
      console.warn("Mentor chat network issue, generating smart local guidance:", error);
      
      const lower = textToSend.toLowerCase();
      let fallbackText = `That's a great point regarding your preparation for ${userProfile.targetRole}! \n\nWhen tackling technical or behavioral questions in interviews:\n1. Break down the problem into key components.\n2. State any assumptions clearly before diving into code or case structures.\n3. Always walk through an edge case or boundary test.\n\nHow else can I help you refine today's practice tasks?`;

      if (lower.includes("hello") || lower.includes("hi") || lower.includes("hey")) {
        fallbackText = `Hello ${userProfile.name}! 👋 I am your dedicated AI Placement Coach. I'm here to guide you step-by-step to crack your dream role as a ${userProfile.targetRole}. What concept or challenge can I help you understand today?`;
      } else if (lower.includes("mock") || lower.includes("interview")) {
        fallbackText = `Let's run a quick mock check for ${userProfile.targetRole}! \n\n**Question:** Imagine a customer reports a 500 Server Error during high-traffic checkout. How do you systematically debug this bottleneck?\n\nTake a moment to write out your approach using the STAR or structured framework!`;
      } else if (lower.includes("stuck") || lower.includes("error") || lower.includes("help") || lower.includes("code")) {
        fallbackText = `Don't worry, ${userProfile.name}! Getting stuck is a natural part of mastering ${userProfile.targetRole} concepts. \n\n💡 **Pro Tip:** Add console statements or step-by-step logs to track your variable states, check array boundaries, and verify return types!`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `mentor-${Date.now()}`,
          sender: "mentor",
          text: fallbackText,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div id="ai-mentor-container" className="max-w-7xl mx-auto px-4 md:px-8 py-6 h-[calc(100vh-115px)] flex flex-col relative z-10 font-sans">
      <div className="bg-slate-900/60 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl overflow-hidden flex-1 flex flex-col">
        {/* Coach Header */}
        <div className="bg-white/5 border-b border-white/10 p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-11 h-11 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-md shadow-blue-500/25">
                <Bot className="w-6 h-6" />
              </div>
              <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-slate-900 rounded-full"></span>
            </div>
            <div>
              <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
                Elite AI Coach
                <span className="text-[10px] bg-blue-500/10 border border-blue-500/20 text-blue-200 px-2.5 py-0.5 rounded-full font-black uppercase">
                  PATHFINDER MENTOR
                </span>
              </h3>
              <p className="text-slate-400 text-xs font-medium">Access to your Placement MRI & 8-Week Roadmap</p>
            </div>
          </div>
          <div className="text-xs text-slate-200 flex items-center gap-1 bg-white/10 border border-white/10 px-3 py-1.5 rounded-xl font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
            Gemini 3.5 Active
          </div>
        </div>

        {/* Message Panel */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-white/0.02">
          <AnimatePresence initial={false}>
            {messages.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                <div className={`flex items-start gap-3 max-w-[85%] ${m.sender === "user" ? "flex-row-reverse" : ""}`}>
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shadow-sm shrink-0 ${
                    m.sender === "user" ? "bg-white/10 text-slate-200 border border-white/10" : "bg-blue-600 text-white"
                  }`}>
                    {m.sender === "user" ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div className={`p-4 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                    m.sender === "user"
                      ? "bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-medium shadow-lg shadow-blue-500/10"
                      : "bg-white/10 border border-white/10 text-white shadow-xl backdrop-blur-md"
                  }`}>
                    {m.text}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {isLoading && (
            <div className="flex justify-start">
              <div className="flex items-start gap-3 max-w-[85%]">
                <div className="w-8 h-8 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="p-4 bg-white/10 border border-white/10 rounded-2xl shadow-xl backdrop-blur-md">
                  <div className="flex gap-1.5 items-center py-1.5 px-3">
                    <span className="w-2.5 h-2.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
                    <span className="w-2.5 h-2.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
                    <span className="w-2.5 h-2.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
                  </div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Prompts & Form Input */}
        <div className="p-6 border-t border-white/10 bg-slate-950/40">
          {/* Quick Prompts Row */}
          {messages.length === 1 && (
            <div className="mb-4">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-2">Suggested Prompts</span>
              <div className="flex flex-wrap gap-2">
                {quickPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(prompt)}
                    className="px-3.5 py-2 bg-white/5 border border-white/10 hover:border-blue-400/50 hover:bg-white/10 rounded-xl text-xs font-semibold text-slate-200 transition-all cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendMessage(inputText)}
              placeholder="Ask your AI Placement Coach anything..."
              className="flex-1 px-4 py-3.5 bg-white/5 border border-white/15 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all text-sm text-white placeholder-slate-500"
            />
            <button
              onClick={() => handleSendMessage(inputText)}
              className="px-5 py-3.5 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-2xl shadow-lg shadow-blue-500/25 cursor-pointer flex items-center justify-center transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
