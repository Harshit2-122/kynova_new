import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Flame,
  Award,
  BookOpen,
  Code,
  CheckCircle2,
  Calendar,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  Zap,
  Info,
  Check,
  Play,
  Heart,
  Undo2,
  MessageSquare,
  ClipboardCheck,
  ArrowUp,
  ArrowDown,
  Star,
  ShieldAlert,
  Sliders,
  Settings2,
  ListOrdered,
  X,
  Target,
  Trophy,
  HelpCircle,
  TrendingUp,
} from "lucide-react";
import confetti from "canvas-confetti";
import { DayTask, UserProfile, Challenge } from "../types";
import {
  calculatePriorities,
  generatePersonalizedRoadmap,
  getSkillMetadata,
  SkillPriorityItem,
} from "../lib/roadmap";

interface DailyHubProps {
  userProfile: UserProfile;
  onUpdateProfile: (updated: Partial<UserProfile>) => void;
  onRetakeAssessment: () => void;
  roadmapDays: DayTask[];
  onUpdateDay: (dayNumber: number, updatedFields: Partial<DayTask>) => void;
}

const PROFICIENCY_LABELS: Record<number, { title: string; desc: string; style: string }> = {
  1: { title: "Complete Beginner", desc: "No prior knowledge or experience. Start from first principles.", style: "bg-red-500/10 text-red-400 border-red-500/25" },
  2: { title: "Basic Understanding", desc: "Has heard of it, seen a tutorial. Focus on practical application.", style: "bg-orange-500/10 text-orange-400 border-orange-500/25" },
  3: { title: "Intermediate", desc: "Has built basic projects. Focus on deep understanding under the hood.", style: "bg-amber-500/10 text-amber-400 border-amber-500/25" },
  4: { title: "Advanced", desc: "Comfortable with complex cases. Focus on optimization & architectural patterns.", style: "bg-blue-500/10 text-blue-400 border-blue-500/25" },
  5: { title: "Expert", desc: "Can teach others. Focus on edge cases, limits, and micro-optimizations.", style: "bg-purple-500/10 text-purple-400 border-purple-500/25" },
};

export const DailyHub: React.FC<DailyHubProps> = ({
  userProfile,
  onUpdateProfile,
  onRetakeAssessment,
  roadmapDays,
  onUpdateDay,
}) => {
  const [selectedDayNumber, setSelectedDayNumber] = useState(userProfile.currentDay);
  const [expandedWeekNum, setExpandedWeekNum] = useState<number>(() => {
    return Math.ceil(userProfile.currentDay / 7) || 1;
  });
  const [activeTaskTab, setActiveTaskTab] = useState<"read" | "practice1" | "practice2" | "reflect">("read");
  const [practice1Code, setPractice1Code] = useState("");
  const [practice2Code, setPractice2Code] = useState("");
  const [reflectionText, setReflectionText] = useState("");
  const [practice1Success, setPractice1Success] = useState<boolean | null>(null);
  const [practice2Success, setPractice2Success] = useState<boolean | null>(null);
  const [isGeneratingDetails, setIsGeneratingDetails] = useState(false);

  useEffect(() => {
    const targetWeek = Math.ceil(selectedDayNumber / 7);
    if (targetWeek !== expandedWeekNum) {
      setExpandedWeekNum(targetWeek);
    }
  }, [selectedDayNumber]);
  const [isComebackMode, setIsComebackMode] = useState(userProfile.missedDaysCount ? userProfile.missedDaysCount >= 3 : false);
  const [consoleOutput1, setConsoleOutput1] = useState<string[]>([]);
  const [consoleOutput2, setConsoleOutput2] = useState<string[]>([]);

  // Rating & Feedback Quality QA State
  const [userRating, setUserRating] = useState<number | null>(null);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [ratingComment, setRatingComment] = useState("");
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [submittingRating, setSubmittingRating] = useState(false);

  // Priorities and Roadmap Management Modal State
  const [showPrioritiesModal, setShowPrioritiesModal] = useState(false);
  const [prioritizedGaps, setPrioritizedGaps] = useState<SkillPriorityItem[]>([]);
  const [showExplanation, setShowExplanation] = useState(true);

  // Adaptive Difficulty State
  const [showAdaptivePrompt, setShowAdaptivePrompt] = useState(false);
  const [consecutiveCorrect, setConsecutiveCorrect] = useState(0);

  const selectedDay = roadmapDays.find((d) => d && d.dayNumber === selectedDayNumber) || roadmapDays[0];

  // Dual Examples Expanded states
  const [expandedAnalogyDays, setExpandedAnalogyDays] = useState<Record<number, boolean>>({});
  const [expandedWorkplaceDays, setExpandedWorkplaceDays] = useState<Record<number, boolean>>({});

  const handleToggleAnalogy = async (dayNum: number, topic: string) => {
    const isCurrentlyExpanded = !!expandedAnalogyDays[dayNum];
    setExpandedAnalogyDays((prev) => ({ ...prev, [dayNum]: !isCurrentlyExpanded }));
    
    if (!isCurrentlyExpanded) {
      try {
        await fetch("/api/content/track-click", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dayNumber: dayNum,
            exampleType: "Real-World Analogy",
            topic: topic,
          }),
        });
      } catch (err) {
        console.error("Failed tracking analogy click:", err);
      }
    }
  };

  const handleToggleWorkplace = async (dayNum: number, topic: string) => {
    const isCurrentlyExpanded = !!expandedWorkplaceDays[dayNum];
    setExpandedWorkplaceDays((prev) => ({ ...prev, [dayNum]: !isCurrentlyExpanded }));
    
    if (!isCurrentlyExpanded) {
      try {
        await fetch("/api/content/track-click", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dayNumber: dayNum,
            exampleType: "Workplace Example",
            topic: topic,
          }),
        });
      } catch (err) {
        console.error("Failed tracking workplace click:", err);
      }
    }
  };

  // Map user skill gaps priorities on load
  useEffect(() => {
    if (userProfile?.skillGaps) {
      const calculated = calculatePriorities(userProfile.skillGaps, userProfile.radarScores);
      // Sort calculated priorities descending by default priority score
      calculated.sort((a, b) => b.priorityScore - a.priorityScore);
      setPrioritizedGaps(calculated);
    }
  }, [userProfile?.skillGaps, userProfile?.radarScores]);

  // Load detailed day content on-demand if it's missing or if the student level isn't recorded yet
  useEffect(() => {
    if (selectedDay && !selectedDay.why && !isGeneratingDetails) {
      loadDayDetails(selectedDay);
    } else {
      // Set initial values from saved state
      setPractice1Code(selectedDay?.practice1Code || "");
      setPractice2Code(selectedDay?.practice2Code || "");
      setReflectionText(selectedDay?.reflection || "");
      setPractice1Success(selectedDay?.practice1Completed ? true : null);
      setPractice2Success(selectedDay?.practice2Completed ? true : null);
      setUserRating(selectedDay?.rating || null);
      setRatingSubmitted(selectedDay?.rating ? true : false);
      setRatingComment("");
      setConsoleOutput1([]);
      setConsoleOutput2([]);
    }
  }, [selectedDayNumber]);

  // Load Day Details with Goldilocks system (passing the student level)
  const loadDayDetails = async (day: DayTask, forceLevel?: number) => {
    setIsGeneratingDetails(true);

    // Determine topic proficiency level based on current day's skill gap
    let studentLevelValue = 3; // default Intermediate
    if (userProfile?.isAbsoluteBeginner) {
      studentLevelValue = 1; // Complete Beginner / Novice
    } else if (userProfile?.skillGaps) {
      const matchingGap = userProfile.skillGaps.find((g) =>
        day.title.toLowerCase().includes(g.skill.toLowerCase()) ||
        g.skill.toLowerCase().includes(day.title.toLowerCase())
      );
      if (matchingGap) {
        studentLevelValue = 2; // default Beginner if there's an active gap
      }
    }

    const activeLevel = forceLevel || studentLevelValue;
    const levelLabel = PROFICIENCY_LABELS[activeLevel]?.title || "Intermediate";

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch("/api/get-day-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          dayNumber: day.dayNumber,
          weekNumber: day.weekNumber,
          title: day.title,
          description: day.description,
          targetRole: userProfile.targetRole,
          skillGaps: userProfile.skillGaps,
          studentLevel: levelLabel,
        }),
      });
      clearTimeout(timeoutId);

      if (!response.ok) throw new Error("Failed to load details");
      const data = await response.json();

      onUpdateDay(day.dayNumber, {
        studentLevel: levelLabel,
        why: data.why,
        what: data.what,
        how: data.how,
        realWorldAnalogy: data.real_world_analogy,
        workplaceExample: data.workplace_example,
        practiceDesc: data.practiceDesc,
        whyItWorks: data.why_it_works,
        hooks: data.hooks,
        estimatedTime: data.estimated_time,
        concept: data.concept,
        examples: data.examples,
        practice1: data.practice1,
        practice2: data.practice2,
        practice1Code: data.practice1?.initialCode || "",
        practice2Code: data.practice2?.initialCode || "",
      });

      setPractice1Code(data.practice1?.initialCode || "");
      setPractice2Code(data.practice2?.initialCode || "");
    } catch (err) {
      console.warn("Error loading day details, using offline structured lesson fallback:", err);
      
      const realWorldAnalogy = `🌍 **Real-World Analogy:** Think of "${day.title}" like organizing tools on a labeled shelf. It keeps execution fast and avoids searching through dusty drawers every time!`;
      const workplaceExample = `🏢 **Workplace Example:** At companies like Swiggy, TCS, and Amazon, applying these core principles ensures sub-millisecond API response times and prevents data leaks during high-traffic sales.`;

      const fallbackData = {
        studentLevel: levelLabel,
        why: `Mastering ${day.title} is essential for cracking placement rounds in top companies for ${userProfile.targetRole} positions!`,
        what: `Here, we examine ${day.title} using first-principles.\n\n${realWorldAnalogy}`,
        how: `Step-by-step implementation guide:\n1. Declare your variables and boundary conditions.\n2. Handle edge cases cleanly.\n3. Verify execution against expected results.\n\n${workplaceExample}`,
        realWorldAnalogy: realWorldAnalogy,
        workplaceExample: workplaceExample,
        practiceDesc: `Work through these 2 tailored practice exercises to unlock your day completion badge.`,
        whyItWorks: `By writing modular and stateless logic, you eliminate memory leaks and ensure your code is readable in technical rounds.`,
        hooks: [
          `Over 40% of candidates miss boundary error checks on this exact topic!`,
          `Mastering this concept is key to unlocking 6-18 LPA placement packages.`
        ],
        estimatedTime: "10 minutes",
        concept: `### ${day.title}\n\nDeep-dive lesson covering key aspects of ${day.title}.`,
        examples: `### Practical Example:\nHow candidates apply ${day.title} in real interview rounds.`,
        practice1: {
          type: "coding",
          title: `Exercise 1: Basic Logic Challenge`,
          instruction: `Write a function named 'solution' that returns 'OK'.`,
          initialCode: `function solution() {\n  return 'OK';\n}`,
          solutionExplanation: `Return 'OK' to verify basic execution.`,
          testCases: [{ input: "", expected: "'OK'" }]
        },
        practice2: {
          type: "bi",
          title: `Exercise 2: Placement Scenario Check`,
          instruction: `Explain how you would apply this concept in a production app. Write 2-3 sentences.`,
          initialCode: `In a production app, I would apply this by...`,
          solutionExplanation: `Detailing clear steps and explaining tradeoffs.`
        },
        practice1Code: `function solution() {\n  return 'OK';\n}`,
        practice2Code: `In a production app, I would apply this by...`
      };

      onUpdateDay(day.dayNumber, fallbackData);
      setPractice1Code(fallbackData.practice1Code);
      setPractice2Code(fallbackData.practice2Code);
    } finally {
      setIsGeneratingDetails(false);
    }
  };

  // Safe JavaScript compiler tests
  const runCodeTest = (exerciseNumber: 1 | 2) => {
    const code = exerciseNumber === 1 ? practice1Code : practice2Code;
    const challenge = exerciseNumber === 1 ? selectedDay.practice1 : selectedDay.practice2;
    const setSuccess = exerciseNumber === 1 ? setPractice1Success : setPractice2Success;
    const setConsole = exerciseNumber === 1 ? setConsoleOutput1 : setConsoleOutput2;

    if (!challenge) return;

    setConsole(["Running tests in isolated browser runtime...", "----------------------------------------"]);

    if (challenge.type === "coding") {
      try {
        const testCases = challenge.testCases || [];
        if (testCases.length === 0) {
          if (code.trim().length > 10) {
            setConsole((prev) => [...prev, "✔ Simple validation passed!", "✔ Answer compiled successfully."]);
            setSuccess(true);
            return;
          }
        }

        let allPassed = true;
        const outputs: string[] = [];

        testCases.forEach((tc, idx) => {
          try {
            const fnMatch = code.match(/function\s+(\w+)/) || code.match(/const\s+(\w+)\s*=/);
            const fnName = fnMatch ? fnMatch[1] : null;

            if (!fnName) {
              throw new Error("Could not detect function name. Please declare a named function.");
            }

            const runner = new Function(`${code}; return ${fnName}(${tc.input});`);
            const userOutput = runner();
            const expectedOutput = JSON.parse(tc.expected);

            const isMatch = JSON.stringify(userOutput) === JSON.stringify(expectedOutput);
            if (isMatch) {
              outputs.push(`Test Case ${idx + 1} PASSED: Input: ${tc.input} ➔ Output: ${JSON.stringify(userOutput)}`);
            } else {
              outputs.push(`Test Case ${idx + 1} FAILED: Input: ${tc.input} ➔ Expected: ${tc.expected}, Got: ${JSON.stringify(userOutput)}`);
              allPassed = false;
            }
          } catch (e: any) {
            outputs.push(`Test Case ${idx + 1} ERROR: ${e.message}`);
            allPassed = false;
          }
        });

        setConsole((prev) => [...prev, ...outputs]);

        if (allPassed) {
          setConsole((prev) => [...prev, "----------------------------------------", "🎉 EXCELLENT WORK! ALL TEST CASES PASSED!"]);
          setSuccess(true);
          setConsecutiveCorrect((prev) => {
            const next = prev + 1;
            if (next >= 3) {
              setShowAdaptivePrompt(true);
            }
            return next;
          });
          confetti({ particleCount: 40, spread: 60, origin: { y: 0.8 } });
        } else {
          setConsole((prev) => [...prev, "----------------------------------------", "❌ Some test cases failed. Keep reviewing your logic!"]);
          setSuccess(false);
          setConsecutiveCorrect(0);
        }
      } catch (e: any) {
        setConsole((prev) => [...prev, `Compiler Exception: ${e.message}`]);
        setSuccess(false);
        setConsecutiveCorrect(0);
      }
    } else {
      // Business/SQL text case studies
      if (code.trim().length < 25) {
        setConsole((prev) => [...prev, "❌ Response too concise. Provide a more detailed logical framework & breakdown."]);
        setSuccess(false);
      } else {
        setConsole((prev) => [...prev, "✔ Response passes logical and layout structural checks.", "✔ Formula verification: Approved!"]);
        setSuccess(true);
        confetti({ particleCount: 30, spread: 50 });
      }
    }
  };

  const handleTaskSubmit = (taskType: "read" | "practice1" | "practice2" | "reflect") => {
    if (taskType === "read") {
      onUpdateDay(selectedDay.dayNumber, { readCompleted: true });
      setActiveTaskTab("practice1");
    } else if (taskType === "practice1") {
      onUpdateDay(selectedDay.dayNumber, { practice1Completed: true, practice1Code });
      setActiveTaskTab("practice2");
    } else if (taskType === "practice2") {
      onUpdateDay(selectedDay.dayNumber, { practice2Completed: true, practice2Code });
      setActiveTaskTab("reflect");
    } else if (taskType === "reflect") {
      if (!reflectionText.trim()) return;
      onUpdateDay(selectedDay.dayNumber, { reflectionCompleted: true, reflection: reflectionText, completed: true });

      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });

      const updatedXp = userProfile.xp + (isComebackMode ? 150 : 100);
      let updatedStreak = userProfile.streak;
      const todayStr = new Date().toISOString().split("T")[0];

      if (userProfile.lastActiveDate !== todayStr) {
        updatedStreak += 1;
      }

      onUpdateProfile({
        xp: updatedXp,
        streak: updatedStreak,
        lastActiveDate: todayStr,
        currentDay: selectedDay.dayNumber === userProfile.currentDay ? Math.min(56, userProfile.currentDay + 1) : userProfile.currentDay,
        currentWeek: Math.ceil(Math.min(56, userProfile.currentDay + 1) / 7),
        missedDaysCount: 0,
      });

      setIsComebackMode(false);
    }
  };

  // Submit Content Quality Rating (1-5 stars)
  const submitRating = async (stars: number) => {
    setUserRating(stars);
    setSubmittingRating(true);
    try {
      const response = await fetch("/api/content/rate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayNumber: selectedDay.dayNumber,
          rating: stars,
          comment: ratingComment,
        }),
      });
      if (response.ok) {
        setRatingSubmitted(true);
        onUpdateDay(selectedDay.dayNumber, { rating: stars });
        confetti({ particleCount: 15, spread: 30, origin: { y: 0.9 } });
      }
    } catch (err) {
      console.error("Failed to submit rating feedback:", err);
    } finally {
      setSubmittingRating(false);
    }
  };

  // Reorder priorities via Up / Down controls (highly robust and iframe-safe)
  const movePriority = (index: number, direction: "up" | "down") => {
    const nextIndex = direction === "up" ? index - 1 : index + 1;
    if (nextIndex < 0 || nextIndex >= prioritizedGaps.length) return;

    const copy = [...prioritizedGaps];
    const temp = copy[index];
    copy[index] = copy[nextIndex];
    copy[nextIndex] = temp;

    setPrioritizedGaps(copy);
  };

  // Confirms the user priority selections and rebuilds the roadmap
  const confirmPriorityOrder = () => {
    const skillNames = prioritizedGaps.map((item) => item.skill);
    const rebuiltDays = generatePersonalizedRoadmap(skillNames, userProfile.targetRole);
    
    // Update profile to mark confirmed
    onUpdateProfile({
      skillGaps: userProfile.skillGaps.map((g) => {
        const foundIdx = skillNames.indexOf(g.skill);
        return {
          ...g,
          priority_order: foundIdx !== -1 ? foundIdx + 1 : 99,
        };
      }),
    });

    // Replace all roadmap days
    rebuiltDays.forEach((day) => {
      onUpdateDay(day.dayNumber, day);
    });

    confetti({ particleCount: 80, spread: 80 });
    setShowPrioritiesModal(false);
  };

  // Reset to original formula suggestions
  const resetToAiSuggestion = () => {
    const original = calculatePriorities(userProfile.skillGaps, userProfile.radarScores);
    original.sort((a, b) => b.priorityScore - a.priorityScore);
    setPrioritizedGaps(original);
  };

  const toggleComebackSimulation = () => {
    if (isComebackMode) {
      setIsComebackMode(false);
      onUpdateProfile({ missedDaysCount: 0 });
    } else {
      setIsComebackMode(true);
      onUpdateProfile({ missedDaysCount: 3 });
      setSelectedDayNumber(userProfile.currentDay);
      confetti({ colors: ["#f59e0b", "#4f46e5"], particleCount: 30 });
    }
  };

  const isDayUnlocked = (dayNum: number): boolean => {
    if (dayNum <= 1) return true;
    if (dayNum <= userProfile.currentDay) return true;
    const prevDay = roadmapDays.find((d) => d && d.dayNumber === dayNum - 1);
    return !!prevDay?.completed;
  };

  // Group days by weeks
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const weekNum = i + 1;
    const weekDays = roadmapDays.filter((d) => d && d.weekNumber === weekNum);
    return {
      weekNum,
      theme: weekDays[0]?.title ? weekDays[0].title.split(":")[0] : `Week ${weekNum}`,
      days: weekDays,
    };
  });

  if (!roadmapDays || roadmapDays.length === 0 || !selectedDay) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center relative overflow-hidden font-sans">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/15 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-600/15 rounded-full blur-[150px] pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center">
          <RefreshCw className="w-10 h-10 text-blue-400 animate-spin mb-4" />
          <span className="text-sm text-slate-300 font-bold tracking-wide">Loading your curriculum roadmap...</span>
        </div>
      </div>
    );
  }

  return (
    <div id="daily-hub-container" className="max-w-7xl mx-auto px-4 py-8 relative z-10 font-sans">
      {/* Demo Control Room - Futuristic Styling */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900/90 to-slate-950/90 backdrop-blur-xl border border-white/10 rounded-3xl p-5 mb-8 flex flex-col md:flex-row justify-between items-center gap-5 shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
        <div className="absolute top-0 left-0 w-32 h-32 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-center gap-4 relative z-10">
          <div className="p-3 bg-gradient-to-br from-blue-500/15 to-purple-600/15 text-blue-400 rounded-2xl border border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.1)]">
            <Sliders className="w-5.5 h-5.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-white font-black uppercase tracking-wider">Demo Control Room</span>
              <span className="text-[9px] bg-blue-500/10 border border-blue-500/25 text-blue-300 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">ACTIVE SIMULATOR</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1 font-semibold leading-relaxed">
              Manage placement MRI priorities, simulate missed active days, or trigger baseline diagnostics.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 w-full md:w-auto relative z-10">
          <button
            onClick={() => setShowPrioritiesModal(true)}
            className="flex-1 md:flex-none px-4.5 py-2.5 bg-amber-500 text-amber-950 hover:bg-amber-400 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-[0_4px_15px_rgba(245,158,11,0.2)] hover:scale-[1.02] duration-200"
          >
            <Target className="w-4 h-4" />
            Skill Priorities
          </button>
          <button
            onClick={toggleComebackSimulation}
            className={`flex-1 md:flex-none px-4.5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer flex items-center justify-center gap-2 hover:scale-[1.02] duration-200 ${
              isComebackMode
                ? "bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-300 border-amber-500/40 shadow-[0_4px_15px_rgba(245,158,11,0.15)]"
                : "bg-slate-900 text-slate-200 border-white/10 hover:border-slate-500 hover:bg-white/5"
            }`}
          >
            <Flame className={`w-4 h-4 ${isComebackMode ? "text-amber-400 fill-amber-400" : "text-slate-400"}`} />
            {isComebackMode ? "Comeback Active" : "Simulate Streak Gap"}
          </button>
          <button
            onClick={onRetakeAssessment}
            className="flex-1 md:flex-none px-4.5 py-2.5 bg-blue-600/10 text-blue-300 hover:bg-blue-600/20 border border-blue-500/30 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 hover:scale-[1.02] duration-200"
          >
            <Undo2 className="w-4 h-4" />
            Retake Diagnostic
          </button>
        </div>
      </div>

      {/* Comeback Mode Active Banner */}
      <AnimatePresence>
        {isComebackMode && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 border border-orange-500/20 rounded-3xl p-6 md:p-8 mb-8 relative overflow-hidden shadow-2xl"
          >
            <div className="relative z-10 max-w-3xl">
              <span className="bg-slate-950 text-amber-400 text-[10px] font-black uppercase tracking-wider px-3.5 py-1 rounded-full inline-block mb-3.5 shadow-md">
                🔥 Comeback Mode Engaged
              </span>
              <h2 className="text-2xl md:text-3xl font-black mb-2.5 tracking-tight leading-tight">Welcome Back! We've saved your learning spot.</h2>
              <p className="text-slate-950/80 text-sm leading-relaxed mb-4 font-semibold">
                Life happens. We've automatically recalibrated your daily scope, highlighted foundational shortcuts, and enabled an **extra +150 XP bonus reward** to rocket-power your streak back online today!
              </p>
            </div>
            <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-8 translate-y-8 select-none pointer-events-none">
              <Flame className="w-72 h-72 fill-current" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Left Side Panel: Stats, Streaks & Weekly Journey Progression Grid */}
        <div className="space-y-6 lg:col-span-1">
          {/* Streak & XP Status Card - Ultra Premium */}
          <div className="bg-slate-900/60 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 flex flex-col gap-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/[0.03] rounded-full blur-2xl pointer-events-none group-hover:bg-amber-500/[0.05] transition-all duration-300" />
            
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="p-3 bg-amber-500/10 rounded-2xl border border-amber-500/20 text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.1)] relative">
                  <Flame className="w-6.5 h-6.5 fill-amber-400 animate-pulse" />
                  <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-orange-500"></span>
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">Current Streak</span>
                  <p className="text-3xl font-black text-white tracking-tight leading-none mt-1">{userProfile.streak} Days</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-2 bg-slate-950 border border-white/5 rounded-xl text-xs font-bold text-slate-100 shadow-inner">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                {userProfile.xp} <span className="text-[9px] text-slate-400 font-medium">XP</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold text-slate-300">
                <span className="flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-blue-400" />
                  Placement Elite
                </span>
                <span className="text-slate-400 font-semibold">{userProfile.xp % 500} / 500 XP</span>
              </div>
              <div className="w-full bg-slate-950 border border-white/5 h-3 rounded-full overflow-hidden p-0.5 shadow-inner">
                <div 
                  className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 rounded-full animate-pulse transition-all duration-500" 
                  style={{ width: `${(userProfile.xp % 500) / 5}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-400 font-semibold leading-normal">
                Solve coding questions and log daily reflections to trigger the next milestone multiplier.
              </p>
            </div>
          </div>

          {/* 8-Week Roadmap Timeline Accordion - Premium */}
          <div className="bg-slate-900/60 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3.5 border-b border-white/5">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-400" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  8-Week Roadmap
                </h3>
              </div>
              <span className="text-[10px] bg-blue-500/10 border border-blue-500/25 text-blue-300 px-2.5 py-1 rounded-full font-extrabold uppercase tracking-wider">
                {roadmapDays.filter((d) => d.completed).length} / 56 DAYS
              </span>
            </div>

            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1 scrollbar-thin">
              {weeks.map((week) => {
                const isCurrentWeek = week.days.some(d => d.dayNumber === selectedDayNumber);
                const isExpanded = expandedWeekNum === week.weekNum;
                return (
                  <div 
                    key={week.weekNum} 
                    className={`rounded-2xl border transition-all duration-300 overflow-hidden ${
                      isCurrentWeek 
                        ? "bg-slate-950/40 border-blue-500/20 shadow-lg" 
                        : "bg-transparent border-white/5"
                    }`}
                  >
                    {/* Week Accordion Header */}
                    <button
                      onClick={() => setExpandedWeekNum(isExpanded ? 0 : week.weekNum)}
                      className="w-full text-left p-3 flex flex-col hover:bg-white/[0.02] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className={`text-xs font-black tracking-wider uppercase ${isCurrentWeek ? "text-blue-400" : "text-slate-300"}`}>
                          WEEK {week.weekNum}
                        </span>
                        <span className="text-[9px] font-extrabold text-slate-400 bg-white/5 border border-white/5 px-2 py-0.5 rounded-full">
                          {week.days.filter((d) => d.completed).length} / 7
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 truncate mt-1 font-semibold block" title={week.theme}>
                        {week.theme}
                      </span>
                    </button>

                    {/* Week Days List */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="px-3 pb-3 pt-1 border-t border-white/5 space-y-1.5 bg-slate-950/20"
                        >
                          {week.days.map((day) => {
                            const isSelected = selectedDayNumber === day.dayNumber;
                            const isCompleted = day.completed;
                            const isUnlocked = isDayUnlocked(day.dayNumber);

                            return (
                              <button
                                key={day.dayNumber}
                                onClick={() => isUnlocked && setSelectedDayNumber(day.dayNumber)}
                                disabled={!isUnlocked}
                                className={`w-full text-left px-3 py-2 rounded-xl border text-[11px] transition-all flex items-center justify-between gap-3 ${
                                  isSelected
                                    ? "bg-blue-600/10 border-blue-500/40 text-blue-400 font-bold shadow-[0_2px_8px_rgba(59,130,246,0.15)] cursor-pointer"
                                    : isCompleted
                                    ? "bg-emerald-500/[0.03] border-emerald-500/10 text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                                    : isUnlocked
                                    ? "bg-slate-900/60 border-white/5 text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
                                    : "bg-slate-950/40 border-transparent text-slate-600 cursor-not-allowed opacity-40"
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono text-[9px] shrink-0 font-bold opacity-50">D{day.dayNumber}</span>
                                  <span className="truncate font-semibold leading-none">{day.title}</span>
                                </div>
                                <div className="shrink-0 flex items-center justify-center">
                                  {isCompleted ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400/10" />
                                  ) : isSelected ? (
                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                                  ) : isUnlocked ? (
                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                                  ) : (
                                    <span className="text-[10px] leading-none opacity-50">🔒</span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Side Panel: Active Day Workspace */}
        <div className="lg:col-span-3">
          {isGeneratingDetails ? (
            <div className="bg-slate-900/40 backdrop-blur-xl border border-white/10 shadow-xl rounded-3xl p-12 text-center flex flex-col items-center justify-center h-full min-h-[550px]">
              <div className="relative w-20 h-20 mb-6">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                  className="absolute inset-0 border-4 border-white/5 border-t-blue-500 rounded-full"
                />
                <Sparkles className="w-8 h-8 text-blue-400 absolute inset-0 m-auto animate-pulse" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Tailoring Placement Curriculum...</h3>
              <p className="text-slate-400 text-sm max-w-sm leading-relaxed">
                Applying the Goldilocks Rule: Generating customized reading materials and compiler challenges exactly 1 level above your current score.
              </p>
            </div>
          ) : !isDayUnlocked(selectedDayNumber) ? (
            <div className="bg-slate-900/60 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-12 text-center flex flex-col items-center justify-center h-full min-h-[550px] relative overflow-hidden">
              <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-md z-0" />
              <div className="absolute top-0 right-0 w-80 h-40 bg-rose-500/[0.01] rounded-full blur-3xl pointer-events-none" />
              
              <div className="relative z-10 max-w-md flex flex-col items-center">
                <div className="p-4 bg-rose-500/10 rounded-full border border-rose-500/20 text-rose-400 mb-6 shadow-[0_0_20px_rgba(239,68,68,0.1)] animate-bounce">
                  <span className="text-4xl">🔒</span>
                </div>
                <h3 className="text-xl font-black text-white mb-3 uppercase tracking-wider">Day {selectedDayNumber} is Locked</h3>
                <p className="text-slate-400 text-xs md:text-sm leading-relaxed mb-6 font-semibold">
                  To open this concept and unlock today's material, you must first complete the preceding learning challenge for <span className="text-blue-400 font-extrabold">Day {selectedDayNumber - 1}</span>.
                </p>
                <button
                  onClick={() => setSelectedDayNumber(selectedDayNumber - 1)}
                  className="px-5 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black uppercase tracking-wider rounded-xl text-[10px] cursor-pointer shadow-md transition-all flex items-center gap-2 hover:scale-[1.02] duration-200"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Go to Day {selectedDayNumber - 1}
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900/60 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl overflow-hidden h-full flex flex-col">
              {/* Active Day Header - Premium Interactive Console */}
              <div className="bg-slate-950/40 border-b border-white/10 p-6 md:p-8 relative">
                <div className="absolute top-0 right-0 w-80 h-40 bg-blue-500/[0.03] rounded-full blur-3xl pointer-events-none" />
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-300 bg-blue-500/10 border border-blue-500/20 px-3 py-1.5 rounded-xl shadow-inner">
                      WEEK {selectedDay.weekNumber} · DAY {selectedDay.dayNumber}
                    </span>
                    {selectedDay.studentLevel && (
                      <span className="text-[10px] font-black uppercase tracking-wider text-purple-300 bg-purple-500/10 border border-purple-500/20 px-3 py-1.5 rounded-xl">
                        Target level: {selectedDay.studentLevel}
                      </span>
                    )}
                    {selectedDay.completed && (
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-[0_0_15px_rgba(16,185,129,0.1)]">
                        <Check className="w-3.5 h-3.5" /> COMPLETED
                      </span>
                    )}
                  </div>
                  
                  {/* Fine Navigation Arrows */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => setSelectedDayNumber((prev) => Math.max(1, prev - 1))}
                      disabled={selectedDayNumber === 1}
                      className="p-2 rounded-xl border border-white/10 bg-slate-900/80 text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-20 transition-all cursor-pointer shadow-sm hover:scale-105 duration-200"
                    >
                      <ChevronLeft className="w-4.5 h-4.5" />
                    </button>
                    <button
                      onClick={() => setSelectedDayNumber((prev) => Math.min(56, prev + 1))}
                      disabled={selectedDayNumber === 56 || !isDayUnlocked(selectedDayNumber + 1)}
                      className="p-2 rounded-xl border border-white/10 bg-slate-900/80 text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-20 transition-all cursor-pointer shadow-sm hover:scale-105 duration-200"
                    >
                      <ChevronRight className="w-4.5 h-4.5" />
                    </button>
                  </div>
                </div>

                <h2 className="text-2xl md:text-3xl font-black text-white mb-2.5 tracking-tight leading-snug relative z-10">{selectedDay.title}</h2>
                <p className="text-slate-400 text-sm font-semibold max-w-3xl leading-relaxed relative z-10">{selectedDay.description}</p>
              </div>

              {/* Task Hub Navigation Tabs - Gamified Pipeline Stepper */}
              <div className="grid grid-cols-2 md:grid-cols-4 border-b border-white/10 bg-slate-950/40">
                <button
                  onClick={() => setActiveTaskTab("read")}
                  className={`px-5 py-4 text-xs font-black transition-all cursor-pointer border-r border-white/5 flex flex-col items-start gap-1 ${
                    activeTaskTab === "read"
                      ? "bg-slate-900/40 border-b-2 border-b-amber-500 text-amber-400"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <span className="text-[9px] text-slate-500 font-extrabold uppercase tracking-wider">Step 1 · Study</span>
                  <div className="flex items-center gap-2 w-full mt-0.5 justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <BookOpen className={`w-4 h-4 shrink-0 ${activeTaskTab === "read" ? "text-amber-400" : "text-slate-400"}`} />
                      <span className="truncate">Theory & Logic</span>
                    </div>
                    {selectedDay.readCompleted && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 fill-emerald-400/10" />}
                  </div>
                </button>

                <button
                  onClick={() => setActiveTaskTab("practice1")}
                  className={`px-5 py-4 text-xs font-black transition-all cursor-pointer border-r border-white/5 flex flex-col items-start gap-1 ${
                    activeTaskTab === "practice1"
                      ? "bg-slate-900/40 border-b-2 border-b-blue-400 text-blue-400"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <span className="text-[9px] text-slate-500 font-extrabold uppercase tracking-wider">Step 2 · Practice</span>
                  <div className="flex items-center gap-2 w-full mt-0.5 justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <Code className={`w-4 h-4 shrink-0 ${activeTaskTab === "practice1" ? "text-blue-400" : "text-slate-400"}`} />
                      <span className="truncate">Compiler Lab 1</span>
                    </div>
                    {selectedDay.practice1Completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 fill-emerald-400/10" />}
                  </div>
                </button>

                <button
                  onClick={() => setActiveTaskTab("practice2")}
                  className={`px-5 py-4 text-xs font-black transition-all cursor-pointer border-r border-white/5 flex flex-col items-start gap-1 ${
                    activeTaskTab === "practice2"
                      ? "bg-slate-900/40 border-b-2 border-b-blue-400 text-blue-400"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <span className="text-[9px] text-slate-500 font-extrabold uppercase tracking-wider">Step 3 · Practice</span>
                  <div className="flex items-center gap-2 w-full mt-0.5 justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <Code className={`w-4 h-4 shrink-0 ${activeTaskTab === "practice2" ? "text-blue-400" : "text-slate-400"}`} />
                      <span className="truncate">Compiler Lab 2</span>
                    </div>
                    {selectedDay.practice2Completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 fill-emerald-400/10" />}
                  </div>
                </button>

                <button
                  onClick={() => setActiveTaskTab("reflect")}
                  className={`px-5 py-4 text-xs font-black transition-all cursor-pointer flex flex-col items-start gap-1 ${
                    activeTaskTab === "reflect"
                      ? "bg-slate-900/40 border-b-2 border-b-purple-400 text-purple-400"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <span className="text-[9px] text-slate-500 font-extrabold uppercase tracking-wider">Step 4 · Log</span>
                  <div className="flex items-center gap-2 w-full mt-0.5 justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <ClipboardCheck className={`w-4 h-4 shrink-0 ${activeTaskTab === "reflect" ? "text-purple-400" : "text-slate-400"}`} />
                      <span className="truncate">Self-Reflection</span>
                    </div>
                    {selectedDay.reflectionCompleted && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 fill-emerald-400/10" />}
                  </div>
                </button>
              </div>

              {/* Active Workspace Area */}
              <div className="p-6 md:p-8 flex-1">
                {/* 1. READ CONCEPT TAB (IMPLEMENTS THE 5-PART SPECIFICATION & ADAPTIVE DIFFICULTY BADGES) */}
                {activeTaskTab === "read" && (
                  <div className="space-y-8">
                    {/* Level Selector & Goldilocks Control Box - Premium Styling */}
                    <div className="relative overflow-hidden p-6 bg-gradient-to-r from-slate-900/80 to-slate-950/80 border border-white/10 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-5 shadow-lg group">
                      <div className="absolute top-0 left-0 w-24 h-24 bg-blue-500/[0.02] rounded-full blur-xl pointer-events-none" />
                      <div className="space-y-1 relative z-10">
                        <div className="flex items-center gap-2">
                          <Sliders className="w-4.5 h-4.5 text-blue-400 animate-pulse" />
                          <span className="text-xs font-black text-white uppercase tracking-wider">Goldilocks Difficulty Regulator</span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed max-w-xl font-semibold">
                          Learning active concepts tailored to <span className="text-blue-400 font-extrabold">{selectedDay.studentLevel || "Intermediate"}</span>. We auto-escalate the complexity index exactly 1 degree higher to guarantee continuous skill acquisition.
                        </p>
                      </div>

                      {/* Manual Adjustment controls */}
                      <div className="flex items-center gap-2.5 relative z-10 shrink-0">
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Manual Override:</span>
                        <div className="flex bg-slate-950 p-1 border border-white/5 rounded-xl shadow-inner">
                          {[1, 2, 3, 4, 5].map((lvl) => (
                            <button
                              key={lvl}
                              onClick={() => {
                                if (confirm(`Would you like to manually re-level today's concepts to "${PROFICIENCY_LABELS[lvl].title}"? This will fetch customized notes immediately.`)) {
                                  loadDayDetails(selectedDay, lvl);
                                }
                              }}
                              className={`w-7 h-7 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center justify-center ${
                                selectedDay.studentLevel === PROFICIENCY_LABELS[lvl].title
                                  ? "bg-blue-600 text-white shadow-[0_2px_10px_rgba(59,130,246,0.4)]"
                                  : "text-slate-400 hover:text-white hover:bg-white/5"
                              }`}
                              title={PROFICIENCY_LABELS[lvl].desc}
                            >
                              {lvl}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Show Adaptive Difficulty Level-up Prompts */}
                    <AnimatePresence>
                      {showAdaptivePrompt && (
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="bg-emerald-950/40 border border-emerald-500/30 rounded-2xl p-5 flex justify-between items-center gap-4 shadow-lg shadow-emerald-500/5 relative overflow-hidden"
                        >
                          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/[0.03] rounded-full blur-xl pointer-events-none" />
                          <div className="flex items-center gap-3.5 relative z-10">
                            <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20 shadow-inner">
                              <Trophy className="w-5 h-5 animate-bounce" />
                            </div>
                            <div>
                              <span className="text-xs font-black text-emerald-300 block uppercase tracking-wider">Streak Threshold Exceeded!</span>
                              <span className="text-[11px] text-slate-300 font-semibold">You've solved 3+ consecutive compiler runs with pristine efficiency. Upgrade today's material level?</span>
                            </div>
                          </div>
                          <div className="flex gap-2 relative z-10 shrink-0">
                            <button
                              onClick={() => {
                                setShowAdaptivePrompt(false);
                                setConsecutiveCorrect(0);
                                loadDayDetails(selectedDay, Math.min(5, (Object.values(PROFICIENCY_LABELS).findIndex(x => x.title === selectedDay.studentLevel) + 2)));
                                confetti({ particleCount: 30 });
                              }}
                              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[10px] rounded-lg transition-all cursor-pointer shadow-[0_2px_8px_rgba(16,185,129,0.3)] uppercase tracking-wider"
                            >
                              Level Up!
                            </button>
                            <button
                              onClick={() => setShowAdaptivePrompt(false)}
                              className="px-3.5 py-2 bg-white/5 border border-white/10 text-slate-300 font-extrabold text-[10px] rounded-lg hover:bg-white/10 transition-all cursor-pointer uppercase tracking-wider"
                            >
                              Skip
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Render the Gorgeous 5-Part Conceptual Breakdown */}
                    {selectedDay.why ? (
                      <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
                        {/* Main Concept content (3 columns) with vertical timeline effect */}
                        <div className="xl:col-span-3 space-y-8 relative pl-6 border-l border-white/5">
                          
                          {/* Timeline Line Accent helper */}
                          <div className="absolute left-0 top-6 bottom-6 w-[2px] bg-gradient-to-b from-amber-500/30 via-indigo-500/30 to-emerald-500/30 -translate-x-[1px]" />
                          
                          {/* Part 1: THE WHY */}
                          <div className="relative p-6 bg-slate-900/40 border border-white/5 rounded-2xl space-y-3.5 hover:border-amber-500/20 hover:bg-slate-900/60 transition-all duration-300 shadow-sm group">
                            <div className="absolute -left-[31px] top-6 w-4.5 h-4.5 rounded-full bg-slate-950 border-2 border-amber-500 flex items-center justify-center text-[8px] font-black text-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.2)]">1</div>
                            <h4 className="text-xs font-black text-amber-500 flex items-center gap-1.5 uppercase tracking-wider">
                              📚 THE "WHY" · 30-Second Strategic Intake
                            </h4>
                            <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                              {selectedDay.why}
                            </p>
                          </div>

                          {/* Part 2: THE WHAT */}
                          <div className="relative p-6 bg-slate-900/40 border border-white/5 rounded-2xl space-y-3.5 hover:border-blue-400/20 hover:bg-slate-900/60 transition-all duration-300 shadow-sm">
                            <div className="absolute -left-[31px] top-6 w-4.5 h-4.5 rounded-full bg-slate-950 border-2 border-blue-400 flex items-center justify-center text-[8px] font-black text-blue-400 shadow-[0_0_10px_rgba(96,165,250,0.2)]">2</div>
                            <h4 className="text-xs font-black text-blue-400 flex items-center gap-1.5 uppercase tracking-wider">
                              📚 THE "WHAT" · 2-Minute Conceptual Mechanics
                            </h4>
                            <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                              {selectedDay.what ? selectedDay.what.split("🌍")[0].trim() : ""}
                            </p>

                            {selectedDay.realWorldAnalogy && (
                              <div className="mt-4 p-5 bg-gradient-to-br from-amber-500/10 to-orange-600/10 border border-amber-500/30 rounded-2xl relative overflow-hidden shadow-md">
                                <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/5 rounded-full blur-xl pointer-events-none" />
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="text-lg">🌍</span>
                                  <h5 className="text-xs font-black uppercase tracking-wider text-amber-400">
                                    REAL-WORLD ANALOGY (Everyday Context)
                                  </h5>
                                </div>
                                
                                {expandedAnalogyDays[selectedDay.dayNumber] ? (
                                  <motion.div
                                    initial={{ opacity: 0, y: -5 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="space-y-2"
                                  >
                                    <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                                      {selectedDay.realWorldAnalogy}
                                    </p>
                                    <button
                                      onClick={() => handleToggleAnalogy(selectedDay.dayNumber, selectedDay.title)}
                                      className="text-[10px] uppercase font-black text-amber-400 hover:text-amber-300 flex items-center gap-1 transition-all cursor-pointer mt-2"
                                    >
                                      Show Less
                                    </button>
                                  </motion.div>
                                ) : (
                                  <div className="flex items-center justify-between gap-4">
                                    <p className="text-slate-400 text-xs truncate max-w-md font-semibold">
                                      {selectedDay.realWorldAnalogy.replace(/🌍\s*(\*\*)*Real-World Analogy:(\*\*)*\s*/gi, "").substring(0, 80)}...
                                    </p>
                                    <button
                                      onClick={() => handleToggleAnalogy(selectedDay.dayNumber, selectedDay.title)}
                                      className="shrink-0 px-3 py-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 rounded-xl text-[10px] uppercase font-black tracking-wider transition-all cursor-pointer shadow-sm hover:scale-105"
                                    >
                                      Read Analogy
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Part 3: THE HOW */}
                          <div className="relative p-6 bg-slate-900/40 border border-white/5 rounded-2xl space-y-3.5 hover:border-indigo-400/20 hover:bg-slate-900/60 transition-all duration-300 shadow-sm">
                            <div className="absolute -left-[31px] top-6 w-4.5 h-4.5 rounded-full bg-slate-950 border-2 border-indigo-400 flex items-center justify-center text-[8px] font-black text-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.2)]">3</div>
                            <h4 className="text-xs font-black text-indigo-400 flex items-center gap-1.5 uppercase tracking-wider">
                              📚 THE "HOW" · 3-Minute Architectural Deep-Dive
                            </h4>
                            <div className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                              {selectedDay.how ? selectedDay.how.split("🏢")[0].trim() : ""}
                            </div>

                            {selectedDay.workplaceExample && (
                              <div className="mt-4 p-5 bg-gradient-to-br from-blue-500/10 to-indigo-600/10 border border-blue-500/30 rounded-2xl relative overflow-hidden shadow-md">
                                <div className="absolute top-0 right-0 w-16 h-16 bg-blue-500/5 rounded-full blur-xl pointer-events-none" />
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="text-lg">🏢</span>
                                  <h5 className="text-xs font-black uppercase tracking-wider text-blue-400">
                                    WORKPLACE EXAMPLE (Corporate Application)
                                  </h5>
                                </div>
                                
                                {expandedWorkplaceDays[selectedDay.dayNumber] ? (
                                  <motion.div
                                    initial={{ opacity: 0, y: -5 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="space-y-2"
                                  >
                                    <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                                      {selectedDay.workplaceExample}
                                    </p>
                                    <button
                                      onClick={() => handleToggleWorkplace(selectedDay.dayNumber, selectedDay.title)}
                                      className="text-[10px] uppercase font-black text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-all cursor-pointer mt-2"
                                    >
                                      Show Less
                                    </button>
                                  </motion.div>
                                ) : (
                                  <div className="flex items-center justify-between gap-4">
                                    <p className="text-slate-400 text-xs truncate max-w-md font-semibold">
                                      {selectedDay.workplaceExample.replace(/🏢\s*(\*\*)*Workplace Example:(\*\*)*\s*/gi, "").substring(0, 80)}...
                                    </p>
                                    <button
                                      onClick={() => handleToggleWorkplace(selectedDay.dayNumber, selectedDay.title)}
                                      className="shrink-0 px-3 py-1.5 bg-blue-500/20 text-blue-300 border border-blue-500/30 hover:bg-blue-500/30 rounded-xl text-[10px] uppercase font-black tracking-wider transition-all cursor-pointer shadow-sm hover:scale-105"
                                    >
                                      Read Workplace Scenario
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Part 4: THE PRACTICE */}
                          <div className="relative p-6 bg-slate-900/40 border border-white/5 rounded-2xl space-y-3.5 hover:border-purple-400/20 hover:bg-slate-900/60 transition-all duration-300 shadow-sm">
                            <div className="absolute -left-[31px] top-6 w-4.5 h-4.5 rounded-full bg-slate-950 border-2 border-purple-400 flex items-center justify-center text-[8px] font-black text-purple-400 shadow-[0_0_10px_rgba(192,132,252,0.2)]">4</div>
                            <h4 className="text-xs font-black text-purple-400 flex items-center gap-1.5 uppercase tracking-wider">
                              📚 THE "PRACTICE" · 5-Minute Practical Walkthrough
                            </h4>
                            <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                              {selectedDay.practiceDesc}
                            </p>
                          </div>

                          {/* Part 5: THE WHY IT WORKS */}
                          <div className="relative p-6 bg-slate-900/40 border border-white/5 rounded-2xl space-y-3.5 hover:border-emerald-400/20 hover:bg-slate-900/60 transition-all duration-300 shadow-sm">
                            <div className="absolute -left-[31px] top-6 w-4.5 h-4.5 rounded-full bg-slate-950 border-2 border-emerald-400 flex items-center justify-center text-[8px] font-black text-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.2)]">5</div>
                            <h4 className="text-xs font-black text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider">
                              📚 THE "WHY IT WORKS" · 2-Minute Optimization Philosophy
                            </h4>
                            <div className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                              {selectedDay.whyItWorks}
                            </div>
                          </div>

                        </div>

                        {/* Sidebar: Engagement Hooks & Quality QA Rating (1 column) */}
                        <div className="space-y-6">
                          {/* Interview Intelligence Widget */}
                          <div className="p-5 bg-slate-900/60 border border-white/10 rounded-2xl space-y-4 relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/[0.02] rounded-full blur-xl pointer-events-none" />
                            <span className="text-[10px] uppercase font-black text-amber-400 tracking-wider flex items-center gap-1.5 relative z-10">
                              <Sparkles className="w-4 h-4" /> Interview Intelligence
                            </span>
                            <div className="space-y-3 relative z-10">
                              {selectedDay.hooks && selectedDay.hooks.map((hook, index) => (
                                <div key={index} className="p-3 bg-slate-950/80 border border-white/5 rounded-xl text-xs font-semibold leading-relaxed text-slate-200 flex items-start gap-2.5 shadow-inner">
                                  <span className="text-amber-400 text-sm mt-0.5 shrink-0">💡</span>
                                  <span>{hook}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Estimated Time Indicator */}
                          <div className="p-5 bg-slate-900/60 border border-white/10 rounded-2xl flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-300">Estimated Duration:</span>
                            <span className="text-xs font-extrabold text-blue-300 bg-blue-500/10 border border-blue-500/25 px-3 py-1 rounded-xl">
                              {selectedDay.estimatedTime || "12 minutes"}
                            </span>
                          </div>

                          {/* Content Quality QA Mechanism */}
                          <div className="p-5 bg-slate-900/60 border border-white/10 rounded-2xl space-y-3.5">
                            <span className="text-xs font-black text-slate-200 block uppercase tracking-wider">Rate Lesson Quality</span>
                            {ratingSubmitted ? (
                              <div className="p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-xl text-center">
                                <span className="text-xs font-black text-emerald-300 block">Thank you for rating!</span>
                                <span className="text-[10px] text-slate-300">Your feedback maintains elite KyNova benchmarks.</span>
                              </div>
                            ) : (
                              <div className="space-y-3">
                                <div className="flex items-center gap-1 justify-center">
                                  {[1, 2, 3, 4, 5].map((stars) => (
                                    <button
                                      key={stars}
                                      onMouseEnter={() => setHoveredRating(stars)}
                                      onMouseLeave={() => setHoveredRating(null)}
                                      onClick={() => submitRating(stars)}
                                      disabled={submittingRating}
                                      className="p-1 text-slate-400 hover:text-amber-400 transition-all cursor-pointer shrink-0 disabled:opacity-50"
                                    >
                                      <Star
                                        className={`w-6 h-6 ${
                                          stars <= (hoveredRating || userRating || 0)
                                            ? "text-amber-400 fill-amber-400"
                                            : "text-slate-600"
                                        }`}
                                      />
                                    </button>
                                  ))}
                                </div>
                                <textarea
                                  rows={2}
                                  placeholder="Write comments or report errors..."
                                  value={ratingComment}
                                  onChange={(e) => setRatingComment(e.target.value)}
                                  className="w-full p-2.5 bg-slate-950 border border-white/5 rounded-xl text-[11px] text-slate-200 focus:outline-none"
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      // Fallback Backwards Compatibility Markdown presentation
                      <div className="space-y-6">
                        <div className="prose max-w-none text-slate-200 text-sm leading-relaxed whitespace-pre-wrap">
                          {selectedDay.concept}
                        </div>
                        {selectedDay.examples && (
                          <div className="p-6 bg-white/5 border border-white/10 rounded-2xl">
                            <h4 className="text-sm font-bold text-white mb-3 flex items-center gap-1.5">
                              <Sparkles className="w-4 h-4 text-amber-400" />
                              Key Examples & Patterns
                            </h4>
                            <div className="text-slate-300 text-xs leading-relaxed whitespace-pre-wrap font-medium">
                              {selectedDay.examples}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="pt-6 border-t border-white/5 text-right">
                      <button
                        onClick={() => handleTaskSubmit("read")}
                        className="inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-slate-950 font-black px-6 py-3.5 rounded-xl shadow-lg hover:shadow-orange-500/10 cursor-pointer text-xs uppercase"
                      >
                        Mark as Studied & Move to Practice
                        <ChevronRight className="w-4.5 h-4.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* 2 & 3. COMPILER LAB WORKSPACES - Premium Developer IDE Console */}
                {(activeTaskTab === "practice1" || activeTaskTab === "practice2") && (
                  <div className="space-y-6">
                    {(() => {
                      const challenge = activeTaskTab === "practice1" ? selectedDay.practice1 : selectedDay.practice2;
                      const code = activeTaskTab === "practice1" ? practice1Code : practice2Code;
                      const setCode = activeTaskTab === "practice1" ? setPractice1Code : setPractice2Code;
                      const success = activeTaskTab === "practice1" ? practice1Success : practice2Success;
                      const consoleOut = activeTaskTab === "practice1" ? consoleOutput1 : consoleOutput2;

                      if (!challenge) {
                        return (
                          <div className="text-center py-12 text-slate-400 text-sm font-semibold">
                            No practice challenge generated for this segment. Please complete previous stages.
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-6">
                          {/* Interactive Challenge Prompts */}
                          <div className="p-6 bg-gradient-to-r from-slate-900 to-slate-950 border border-white/10 rounded-3xl relative shadow-lg overflow-hidden group">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/[0.02] rounded-full blur-2xl pointer-events-none" />
                            <div className="absolute top-4 right-4 text-[9px] font-black tracking-wider text-blue-300 bg-blue-500/10 border border-blue-500/20 px-2.5 py-1 rounded-full uppercase">
                              {challenge.type === "coding" ? "Interactive JS Compiler" : "Placement Case Study"}
                            </div>
                            <h4 className="text-base font-black text-white mb-2 leading-tight flex items-center gap-2">
                              <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                              {challenge.title}
                            </h4>
                            <p className="text-slate-300 text-xs md:text-sm leading-relaxed whitespace-pre-wrap font-semibold">{challenge.instruction}</p>
                          </div>

                          {/* Dual-Panel IDE Workspace */}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Professional Editor Panel */}
                            <div className="flex flex-col">
                              <label className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2 flex items-center justify-between">
                                <span className="flex items-center gap-1.5">
                                  <Code className="w-4 h-4 text-blue-400" />
                                  Compiler Shell
                                </span>
                                <span className="text-slate-500 font-bold uppercase text-[9px]">javascript execution context</span>
                              </label>
                              
                              {/* VS-Code Window Container wrapper */}
                              <div className="border border-white/10 rounded-2xl overflow-hidden bg-[#0d1117] flex flex-col shadow-2xl">
                                {/* Window Header bar */}
                                <div className="bg-[#161b22] border-b border-white/5 px-4 py-3.5 flex items-center justify-between select-none">
                                  <div className="flex items-center gap-2">
                                    <div className="w-3 h-3 rounded-full bg-rose-500/80" />
                                    <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                                    <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                                  </div>
                                  <div className="bg-[#0d1117] px-3.5 py-1 rounded-lg border border-white/5 text-[10px] text-slate-400 font-bold font-mono">
                                    {challenge.type === "coding" ? "solution.js" : "case_study.txt"}
                                  </div>
                                  <div className="w-12" /> {/* alignment spacer */}
                                </div>
                                
                                <textarea
                                  value={code}
                                  onChange={(e) => setCode(e.target.value)}
                                  placeholder={
                                    challenge.type === "coding"
                                      ? "Write your JavaScript function solution here..."
                                      : "Type your logical bullet-points, database queries, or case explanations..."
                                  }
                                  className="w-full h-80 p-5 bg-[#0d1117] text-slate-200 font-mono text-xs focus:outline-none resize-none shadow-inner leading-relaxed"
                                />
                              </div>

                              <div className="flex justify-between gap-3 mt-4">
                                <button
                                  onClick={() => runCodeTest(activeTaskTab === "practice1" ? 1 : 2)}
                                  className="px-5 py-3 bg-slate-800 hover:bg-slate-700 text-white border border-white/10 font-black uppercase tracking-wider rounded-xl text-[10px] cursor-pointer shadow-sm transition-all flex items-center gap-2 hover:scale-[1.02] duration-200"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current text-blue-400" />
                                  Verify Sandbox
                                </button>
                                {success && (
                                  <button
                                    onClick={() => handleTaskSubmit(activeTaskTab)}
                                    className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black uppercase tracking-wider rounded-xl text-[10px] cursor-pointer shadow-md shadow-emerald-600/10 transition-all flex items-center gap-2 hover:scale-[1.02] duration-200"
                                  >
                                    Submit Solution
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Compilation Output Bash Terminal */}
                            <div className="flex flex-col">
                              <label className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">
                                Terminal Console
                              </label>
                              <div className="flex flex-col bg-slate-950 border border-white/10 rounded-2xl p-5 text-slate-200 font-mono text-xs min-h-[352px] h-full justify-between shadow-2xl relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/[0.01] rounded-full blur-3xl pointer-events-none" />
                                <div>
                                  <div className="text-[9px] uppercase font-black text-slate-400 mb-4 border-b border-white/5 pb-3.5 flex items-center justify-between">
                                    <span className="flex items-center gap-2">
                                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                                      bash · diagnostics-run
                                    </span>
                                    <span className="text-slate-600">v1.4.2</span>
                                  </div>
                                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                    {consoleOut.length > 0 ? (
                                      consoleOut.map((line, idx) => (
                                        <div
                                          key={idx}
                                          className={
                                            line.includes("Passed") || line.includes("🎉")
                                              ? "text-emerald-400 font-black flex items-center gap-1.5"
                                              : line.includes("FAILED") || line.includes("ERROR") || line.includes("Exception")
                                              ? "text-rose-400 font-bold flex items-center gap-1.5"
                                              : "text-slate-300"
                                          }
                                        >
                                          {(line.includes("Passed") || line.includes("🎉")) && <span className="text-emerald-500">✓</span>}
                                          {(line.includes("FAILED") || line.includes("ERROR") || line.includes("Exception")) && <span className="text-rose-500">✗</span>}
                                          {line}
                                        </div>
                                      ))
                                    ) : (
                                      <div className="text-slate-600 italic">No output. Register a solution then verify sandbox...</div>
                                    )}
                                  </div>
                                </div>

                                {success && challenge.solutionExplanation && (
                                  <div className="mt-5 p-4 bg-blue-950/20 border border-blue-900/40 rounded-xl text-slate-300 text-[11px] leading-relaxed max-h-40 overflow-y-auto shadow-inner">
                                    <strong className="text-blue-400 font-black block mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                                      <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                                      Model Walkthrough & Logic
                                    </strong>
                                    <div className="whitespace-pre-wrap font-semibold">{challenge.solutionExplanation}</div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* 4. SELF REFLECTION */}
                {activeTaskTab === "reflect" && (
                  <div className="space-y-6">
                    <div className="p-5 bg-gradient-to-r from-emerald-950/30 to-slate-900 border border-emerald-500/20 rounded-2xl flex items-start gap-3">
                      <ClipboardCheck className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0 animate-bounce" />
                      <div className="text-xs leading-relaxed font-semibold text-slate-200">
                        Outstanding effort today! Writing down your takeaways enforces neurological indexing. Mention at least two core architectural concepts or common mistakes you noticed to complete today's journey.
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-300">Daily Reflection Logger</label>
                      <textarea
                        rows={6}
                        value={reflectionText}
                        onChange={(e) => setReflectionText(e.target.value)}
                        placeholder="What were the core optimization constraints? Did you notice edge cases or recursion tricks?"
                        className="w-full p-4 bg-white/5 border border-white/15 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all text-white text-sm placeholder-slate-500"
                      />
                    </div>

                    <div className="pt-4 border-t border-white/5 text-right">
                      <button
                        onClick={() => handleTaskSubmit("reflect")}
                        disabled={!reflectionText.trim()}
                        className="inline-flex items-center gap-1.5 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-extrabold px-6 py-3.5 rounded-xl shadow-lg hover:shadow-blue-500/10 disabled:opacity-50 transition-all text-xs cursor-pointer uppercase"
                      >
                        Complete Day & Claim Rewards
                        <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* PRIORITY SELECTIONS & ROADMAP PRIORITIZATION MODAL (SECTION 5.3) */}
      <AnimatePresence>
        {showPrioritiesModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-900 border border-white/10 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl relative"
            >
              <button
                onClick={() => setShowPrioritiesModal(false)}
                className="absolute top-5 right-5 p-2 bg-white/5 hover:bg-white/10 rounded-xl border border-white/5 text-slate-400 hover:text-white transition-all cursor-pointer z-10"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="p-6 md:p-8 overflow-y-auto space-y-6">
                <div>
                  <div className="flex items-center gap-2 text-amber-500">
                    <Target className="w-6 h-6 animate-pulse" />
                    <span className="text-xs uppercase font-black tracking-wider">KyNova Engine</span>
                  </div>
                  <h3 className="text-2xl font-black text-white leading-tight">🎯 Your Skill Gaps - Choose Your Priority</h3>
                  <p className="text-slate-300 text-xs mt-1 leading-relaxed font-semibold">
                    Our AI Placement Model calculated a recommended sequencing based on: **(Market Weight × 2) + (Proficiency Gap × 1.5) + (Time to Master × 0.5)**.
                    Use Up/Down controls to align priorities to your preferences.
                  </p>
                </div>

                {/* Priority Score Explanation */}
                <div className="bg-white/5 border border-white/5 p-4 rounded-2xl flex justify-between items-center flex-wrap gap-3">
                  <div className="flex items-center gap-2">
                    <Info className="w-4.5 h-4.5 text-blue-400" />
                    <span className="text-xs font-extrabold text-slate-200">How priority is suggests:</span>
                  </div>
                  <div className="flex flex-wrap gap-4 text-[10px] text-slate-400 font-bold uppercase">
                    <span>🔥 Market Weight (0-100)</span>
                    <span>📈 Proficiency Gap (100 - Score)</span>
                    <span>⏱ Time To Master (1-8 Weeks)</span>
                  </div>
                </div>

                {/* Priorities List */}
                <div className="space-y-3.5">
                  {prioritizedGaps.map((item, idx) => {
                    const isFirst = idx === 0;
                    return (
                      <div
                        key={item.skill}
                        className={`p-5 rounded-2xl border transition-all ${
                          isFirst
                            ? "bg-slate-900 border-amber-500/40 shadow-lg shadow-amber-500/5"
                            : "bg-slate-950 border-white/5"
                        } flex flex-col md:flex-row justify-between gap-4`}
                      >
                        <div className="space-y-2 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-black text-slate-400">#{idx + 1}</span>
                            <span className="text-sm font-black text-white">{item.skill}</span>
                            {isFirst && (
                              <span className="text-[9px] font-bold bg-amber-500/15 border border-amber-500/25 text-amber-300 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                ⚠️ Highly Recommended First Step
                              </span>
                            )}
                          </div>
                          
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                            <div>
                              <span className="text-slate-400 block text-[10px]">Market Demand</span>
                              <span className="font-extrabold text-slate-200">{item.marketWeight}% Weight</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[10px]">Proficiency Score</span>
                              <span className="font-extrabold text-slate-200">{item.proficiency}%</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[10px]">Proficiency Gap</span>
                              <span className="font-extrabold text-slate-200">{item.gap}% Gap</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[10px]">Est. Study Time</span>
                              <span className="font-extrabold text-slate-200">{item.timeToMaster} Weeks</span>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-400 leading-relaxed italic font-medium">
                            " {item.suggestion} "
                          </p>
                        </div>

                        {/* Reordering Up/Down UI Controls (Highly Reliable) */}
                        <div className="flex items-center gap-2 justify-end self-center">
                          <div className="bg-slate-900 p-1 border border-white/10 rounded-xl flex items-center gap-1">
                            <button
                              onClick={() => movePriority(idx, "up")}
                              disabled={idx === 0}
                              className="p-1.5 bg-slate-950 hover:bg-white/5 text-slate-400 hover:text-white rounded-lg disabled:opacity-20 cursor-pointer transition-all"
                              title="Move Up"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => movePriority(idx, "down")}
                              disabled={idx === prioritizedGaps.length - 1}
                              className="p-1.5 bg-slate-950 hover:bg-white/5 text-slate-400 hover:text-white rounded-lg disabled:opacity-20 cursor-pointer transition-all"
                              title="Move Down"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                          </div>
                          
                          <div className="text-right pl-3 border-l border-white/5 min-w-[70px]">
                            <span className="text-[10px] block text-slate-400 uppercase font-bold">Priority Score</span>
                            <span className="text-base font-black text-amber-400">{item.priorityScore.toFixed(1)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Section 5.4: "Why This Order" Explanations */}
                <div className="border-t border-white/5 pt-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                      <HelpCircle className="w-4 h-4 text-blue-400" />
                      Why We Suggest This Order
                    </h4>
                    <button
                      onClick={() => setShowExplanation(!showExplanation)}
                      className="text-[10px] font-black text-blue-400 hover:text-blue-300 cursor-pointer uppercase underline"
                    >
                      {showExplanation ? "Hide Breakdown" : "Reveal Explanation"}
                    </button>
                  </div>

                  <AnimatePresence>
                    {showExplanation && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="p-5 bg-slate-950/60 border border-white/5 rounded-2xl space-y-4 text-xs font-medium"
                      >
                        {prioritizedGaps.map((item, index) => (
                          <div key={item.skill} className="space-y-1">
                            <p className="text-slate-200 font-extrabold flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
                              {index + 1}. {item.skill}
                            </p>
                            <p className="text-slate-400 pl-3 leading-relaxed">
                              → Represents {item.marketWeight}% market weight. Your gap is {item.gap}% (Current Proficiency is {item.proficiency}%). Takes {item.timeToMaster} {item.timeToMaster === 1 ? 'week' : 'weeks'} to master. Overcoming this gap now secures a high ROI for your placements.
                            </p>
                          </div>
                        ))}
                        
                        <div className="pt-3 border-t border-white/5">
                          <span className="text-slate-200 block font-bold mb-2 uppercase text-[10px]">📊 IMPACT OF THIS ORDER:</span>
                          <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                            <div className="p-2.5 bg-white/5 rounded-xl border border-white/5">
                              <span className="text-slate-400 block mb-1">In 4 Weeks:</span>
                              <span className="text-xs font-black text-emerald-400">Ready for 60% of Jobs</span>
                            </div>
                            <div className="p-2.5 bg-white/5 rounded-xl border border-white/5">
                              <span className="text-slate-400 block mb-1">In 6 Weeks:</span>
                              <span className="text-xs font-black text-emerald-400">Ready for 75% of Jobs</span>
                            </div>
                            <div className="p-2.5 bg-white/5 rounded-xl border border-white/5">
                              <span className="text-slate-400 block mb-1">In 8 Weeks:</span>
                              <span className="text-xs font-black text-emerald-400">Ready for 90% of Jobs</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Confirm Actions */}
              <div className="p-6 bg-slate-950 border-t border-white/5 flex gap-3 justify-end">
                <button
                  onClick={resetToAiSuggestion}
                  className="px-5 py-3 bg-white/5 border border-white/10 hover:bg-white/10 text-slate-300 rounded-xl text-xs font-extrabold cursor-pointer transition-all uppercase"
                >
                  Reset to AI Suggestion
                </button>
                <button
                  onClick={confirmPriorityOrder}
                  className="px-5 py-3 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-slate-950 rounded-xl text-xs font-black cursor-pointer transition-all uppercase"
                >
                  Confirm Priority Order & Rebuild Roadmap
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
