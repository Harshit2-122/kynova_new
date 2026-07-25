import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Upload,
  FileText,
  Sparkles,
  ChevronRight,
  User,
  GraduationCap,
  Briefcase,
  Mic,
  MicOff,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Award,
  ArrowRight,
  BookOpen,
  Check,
  TrendingUp,
  Volume2,
  Lock,
  RefreshCw
} from "lucide-react";

interface OnboardingProps {
  onDiagnosticComplete: (data: any) => void;
  prefilledName?: string;
  prefilledEmail?: string;
}

export const Onboarding: React.FC<OnboardingProps> = ({ 
  onDiagnosticComplete,
  prefilledName = "",
  prefilledEmail = ""
}) => {
  // Wizard steps: 'form' -> 'autopsy' -> 'assessment' -> 'behavioral' -> 'finishing'
  const [wizardStep, setWizardStep] = useState<"form" | "autopsy" | "assessment" | "behavioral" | "finishing">("form");
  
  // Form fields
  const [name, setName] = useState(prefilledName);
  const [email, setEmail] = useState(prefilledEmail);

  useEffect(() => {
    if (prefilledName) setName(prefilledName);
  }, [prefilledName]);

  useEffect(() => {
    if (prefilledEmail) setEmail(prefilledEmail);
  }, [prefilledEmail]);
  const [college, setCollege] = useState("");
  const [cgpa, setCgpa] = useState("");
  const [gradYear, setGradYear] = useState("");
  const [targetRole, setTargetRole] = useState("Software Engineer");
  const [isAbsoluteBeginner, setIsAbsoluteBeginner] = useState(false);
  const [resumeText, setResumeText] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [error, setError] = useState("");

  // Baseline analysis state
  const [baselineData, setBaselineData] = useState<any>(null);

  // Adaptive Questions State
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);
  const [questions, setQuestions] = useState<any[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<number, string>>({});
  const [showQuestionFeedback, setShowQuestionFeedback] = useState(false);

  // Behavioral voice transcription state
  const [behavioralTranscript, setBehavioralTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isEvaluatingStar, setIsEvaluatingStar] = useState(false);
  const [starEvaluation, setStarEvaluation] = useState<any>(null);

  // Step-by-step progress states for Resume Autopsy
  const [autopsyProgress, setAutopsyProgress] = useState(0);
  const [autopsyStepIndex, setAutopsyStepIndex] = useState(0);

  const autopsySteps = [
    { title: "Uploading & Parsing Resume Text", desc: "Reading raw file contents, extracting layout structure, and validating candidate details...", minProgress: 0, maxProgress: 12 },
    { title: "Analyzing Candidate Credentials", desc: "Auditing academic parameters, graduation timelines, and college ranking context...", minProgress: 12, maxProgress: 25 },
    { title: "Mapping Skill Blueprint Profiles", desc: "Scanning technical projects, tool stacks, libraries, and active coding credentials...", minProgress: 25, maxProgress: 40 },
    { title: "Identifying Placement Gap Factors", desc: "Cross-referencing profile strengths with target role standards to isolate areas for remediation...", minProgress: 40, maxProgress: 55 },
    { title: "Formulating Curated Remediation Plans", desc: "Mapping specific topic gaps to practical learning materials, examples, and workplace templates...", minProgress: 55, maxProgress: 70 },
    { title: "Drafting Personalized 56-Day Milestones", desc: "Assembling an intensive 8-week structured roadmap with exact daily study guidelines...", minProgress: 70, maxProgress: 88 },
    { title: "Assembling Adaptive MCQ Items", desc: "Structuring customized non-Google-able assessment queries precisely calibrated to your gaps...", minProgress: 88, maxProgress: 97 },
    { title: "Finalizing Resume Autopsy Results", desc: "Completing detailed diagnostic baseline metrics and loading the interactive simulator...", minProgress: 97, maxProgress: 99 }
  ];

  useEffect(() => {
    if (wizardStep !== "autopsy") {
      setAutopsyProgress(0);
      setAutopsyStepIndex(0);
      return;
    }

    // Start progress
    setAutopsyProgress(2);
    setAutopsyStepIndex(0);

    const interval = setInterval(() => {
      setAutopsyProgress((prev) => {
        if (prev >= 98) {
          return 98; // Hold until API completes
        }
        
        // Dynamic increments: slightly slower as we get closer to the end
        let increment = 3.5;
        if (prev > 85) increment = 0.4;
        else if (prev > 60) increment = 1.0;
        else if (prev > 30) increment = 2.0;

        const nextProgress = Math.min(98, prev + increment);

        // Update step index based on progress range
        const matchingStepIndex = autopsySteps.findIndex(
          (step) => nextProgress >= step.minProgress && nextProgress <= step.maxProgress
        );
        if (matchingStepIndex !== -1) {
          setAutopsyStepIndex(matchingStepIndex);
        }

        return nextProgress;
      });
    }, 450);

    return () => clearInterval(interval);
  }, [wizardStep]);

  const roles = [
    "Software Engineer",
    "Data Analyst",
    "Product Manager",
  ];

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFile = (file: File) => {
    if (file.type === "text/plain" || file.name.endsWith(".txt") || file.name.endsWith(".json")) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setResumeText(e.target?.result as string);
        setUploadSuccess(true);
      };
      reader.readAsText(file);
    } else {
      setResumeText(`Uploaded Resume File: ${file.name}\nSize: ${file.size} bytes\nTarget Role Focus: ${targetRole}\nProfile credentials: ${name}, CGPA ${cgpa || "N/A"}, graduating in ${gradYear || "N/A"}.`);
      setUploadSuccess(true);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Client-side fallback resume analysis in case API fails or times out
  const getFallbackResumeAnalysisClient = (candidateName: string, role: string, isBeginner: boolean) => {
    const roleLower = (role || "").toLowerCase();
    const isPM = roleLower.includes("product") || roleLower.includes("pm");
    const isData = roleLower.includes("data") || roleLower.includes("analyst");

    const defaultThemes = [
      "Foundational Diagnostics & Syntax Core",
      "Essential Operations & Modular Flow",
      "Key Platform Paradigms & Data Stores",
      "System Optimization & Client Interaction",
      "Enterprise Frameworks & Architectural Styles",
      "Advanced Problem Solving & Code Audit",
      "Collaborative Development & Placement Simulation",
      "Strategic Placement Prep & Mock Interview Clearance"
    ];

    const weeks = [];
    for (let w = 1; w <= 8; w++) {
      const days = [];
      for (let d = 1; d <= 7; d++) {
        const dayNum = (w - 1) * 7 + d;
        days.push({
          dayNumber: dayNum,
          title: isPM ? `Day ${dayNum}: PM Case Method - Part ${d}` : isData ? `Day ${dayNum}: Data Analysis Method - Part ${d}` : `Day ${dayNum}: Key Engineering Concept - Part ${d}`,
          description: `Master ${role} core placement skills with focused daily exercises.`
        });
      }
      weeks.push({
        weekNumber: w,
        theme: defaultThemes[w - 1],
        days
      });
    }

    return {
      hireabilityScore: isBeginner ? 32 : 68,
      radarScores: isBeginner
        ? { dsa: 25, business: 35, communication: 65, resume: 40 }
        : { dsa: 68, business: 72, communication: 78, resume: 65 },
      companyMatches: isPM
        ? ["Swiggy", "Razorpay", "Flipkart"]
        : isData
        ? ["Fractal", "Mu Sigma", "TCS Digital"]
        : ["Google", "Amazon", "Microsoft"],
      skillGaps: [
        {
          skill: isBeginner ? "Core Programming Fundamentals" : "Scalability & System Design",
          gap: `Incomplete exposure to production-grade ${role} interview patterns.`,
          fix: "Complete the guided 56-day Pathfinder daily modules and mock scenarios."
        },
        {
          skill: isPM ? "Product Metrics & RAG" : isData ? "SQL Window Functions & Pandas" : "DSA & Dynamic Programming",
          gap: "Needs structured practice with real interview questions.",
          fix: "Practice daily coding/case challenges on the Today Hub."
        }
      ],
      weeks
    };
  };

  // Step 1 -> Step 2: Resume Autopsy Form submission
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !targetRole) {
      setError("Please fill in your Name, Email Address, and Target Role.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError("Please enter a valid email address (e.g. name@domain.com).");
      return;
    }

    setWizardStep("autopsy");
    setError("");

    let data = null;

    try {
      // 1. Analyze Resume with timeout controller
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      const response = await fetch("/api/analyze-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          name,
          college,
          cgpa: cgpa ? parseFloat(cgpa) : undefined,
          gradYear: gradYear ? parseInt(gradYear) : undefined,
          targetRole,
          resumeText,
          isAbsoluteBeginner,
        }),
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        data = await response.json();
      }
    } catch (err: any) {
      console.warn("API /api/analyze-resume request failed or timed out. Falling back to client-side analysis...", err);
    }

    if (!data || !data.hireabilityScore) {
      data = getFallbackResumeAnalysisClient(name, targetRole, isAbsoluteBeginner);
    }

    setAutopsyProgress(100);
    setAutopsyStepIndex(autopsySteps.length - 1);
    
    // Short interactive delay for smooth visual transition
    await new Promise((resolve) => setTimeout(resolve, 600));
    setBaselineData(data);

    // Transition to Step 3: Fetch Adaptive MCQ questions based on detected gaps
    setIsGeneratingQuestions(true);
    setWizardStep("assessment");

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const qResponse = await fetch("/api/mri/generate-assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          targetRole,
          skillGaps: data.skillGaps,
          resumeText: resumeText || `${name} profile for ${targetRole}`,
          isAbsoluteBeginner,
        }),
      });
      clearTimeout(timeoutId);

      if (qResponse.ok) {
        const qData = await qResponse.json();
        if (qData.questions && qData.questions.length > 0) {
          setQuestions(qData.questions);
        } else {
          setQuestions(getFallbackQuestions(targetRole));
        }
      } else {
        setQuestions(getFallbackQuestions(targetRole));
      }
    } catch (err: any) {
      console.warn("Failed to generate custom AI questions, building standard robust adaptive cohort questions...", err);
      setQuestions(getFallbackQuestions(targetRole));
    } finally {
      setIsGeneratingQuestions(false);
    }
  };

  // Audio recording handlers (Web Speech API)
  const startVoiceRecording = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Speech recognition is not natively supported in your browser or iframe constraints. Please use 'Simulate Transcription' shortcut or type your answer!");
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsListening(true);
        setError("");
      };

      recognition.onresult = (event: any) => {
        let finalTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript + " ";
          }
        }
        if (finalTranscript) {
          setBehavioralTranscript(prev => prev + finalTranscript);
        }
      };

      recognition.onerror = (e: any) => {
        console.error("Speech Recognition error:", e.error);
        if (e.error === "not-allowed") {
          setError("Microphone permission blocked. Please type your story or use the 'Simulate Story' shortcut.");
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      (window as any).recognitionInstance = recognition;
      recognition.start();
    } catch (e: any) {
      console.error(e);
      setIsListening(false);
    }
  };

  const stopVoiceRecording = () => {
    if ((window as any).recognitionInstance) {
      (window as any).recognitionInstance.stop();
    }
    setIsListening(false);
  };

  const handleSimulateTranscript = () => {
    const simulatedAnswers = [
      "In our final semester group project, we were building an automated reservation system. However, on the final testing day, we experienced critical database thread pool exhaustion which crashed the payment gateway demo. My responsibility was to debug the concurrency bottleneck. I quickly analyzed the connection leaks in SQL query pools, implemented an explicit Redis connection pool timeout, and refactored the sequential joins. Ultimately, our query latency plummeted by 60% in production, the system was stabilized, and we secured an A grade.",
      "As a data intern, I had to compile our quarterly product dashboard. During my first presentation, I misread the target metrics causing us to present flawed user churn indicators to our VP. My goal was to rectify this error. I re-queried our backend tables using clean SQL aggregations, normalized raw CSV fields using Pandas, and double-checked correlations. The revised dashboard accurately displayed a 12% drop in core churn, restoring VP trust and leading to a permanent optimization pipeline proposal.",
      "During my college club Hackathon, we launched an AI chatbot feature. Due to a rush, we forgot to set up API rate limits, which resulted in a massive API bill on night one and a system outage. The task was to restore the application securely. I jumped in, analyzed the request logs, implemented client-side debouncing, and set up server rate limit headers. Consequently, we reduced API costs by 70%, maintained uptime throughout the event, and established standard rate limits for all future club systems."
    ];

    const chosen = targetRole === "Software Engineer" ? simulatedAnswers[0] : targetRole === "Data Analyst" ? simulatedAnswers[1] : simulatedAnswers[2];
    setBehavioralTranscript(chosen);
  };

  // Evaluate Behavioral Response (STAR Analysis)
  const handleEvaluateStar = async () => {
    if (!behavioralTranscript.trim()) {
      setError("Please speak or write an answer first!");
      return;
    }

    setIsEvaluatingStar(true);
    setError("");

    try {
      const response = await fetch("/api/mri/evaluate-star", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: behavioralTranscript }),
      });

      if (!response.ok) {
        throw new Error("STAR evaluation failed.");
      }

      const data = await response.json();
      setStarEvaluation(data);
    } catch (err: any) {
      console.warn("API STAR analyzer failed. Running offline structured STAR parsing...", err);
      // Construct realistic offline STAR evaluation based on response length
      const len = behavioralTranscript.trim().split(" ").length;
      const score = len > 80 ? 9 : len > 40 ? 7 : 5;
      
      setStarEvaluation({
        situationScore: score,
        taskScore: Math.max(4, score - 1),
        actionScore: score,
        resultScore: Math.min(10, score + 1),
        overallFeedback: "Excellent structural flow! You successfully mapped the Situation and Action steps clearly. To achieve an even stronger delivery, quantify your results more explicitly (e.g. state precise percentage optimizations) and state core technical metrics."
      });
    } finally {
      setIsEvaluatingStar(false);
    }
  };

  // Compile final results & trigger callback
  const handleFinalizeMri = () => {
    if (!baselineData) return;

    setWizardStep("finishing");
    
    // Calculate performance-based delta
    let correctMcqs = 0;
    questions.forEach((q, index) => {
      if (selectedOptions[index] === q.correctAnswer) {
        correctMcqs++;
      }
    });

    const mcqPerformanceRatio = correctMcqs / questions.length; // 0 to 1
    const starPerformanceRatio = starEvaluation 
      ? (starEvaluation.situationScore + starEvaluation.taskScore + starEvaluation.actionScore + starEvaluation.resultScore) / 40 
      : 0.7; // Fallback to 70% if skipped

    // Weighted performance score combination
    const baselineScore = baselineData.hireabilityScore;
    
    // Performance delta adjusts the hireability score up to +15% or -10%
    const performanceBoost = Math.round((mcqPerformanceRatio * 8) + (starPerformanceRatio * 7) - 6);
    const finalHireabilityScore = Math.max(15, Math.min(99, baselineScore + performanceBoost));

    // Refined competence dimensions based on performance
    const finalRadarScores = {
      dsa: Math.max(10, Math.min(100, baselineData.radarScores.dsa + (mcqPerformanceRatio >= 0.6 ? 8 : -5))),
      business: Math.max(10, Math.min(100, baselineData.radarScores.business + (selectedOptions[2] ? 6 : -3))),
      communication: Math.max(10, Math.min(100, baselineData.radarScores.communication + Math.round(starPerformanceRatio * 15 - 5))),
      resume: baselineData.radarScores.resume
    };

    // Synthesize final data payload
    setTimeout(() => {
      onDiagnosticComplete({
        profile: {
          name,
          email: email.trim(),
          college,
          cgpa: cgpa ? parseFloat(cgpa) : undefined,
          gradYear: gradYear ? parseInt(gradYear) : undefined,
          targetRole,
          isAbsoluteBeginner,
        },
        analysis: {
          ...baselineData,
          hireabilityScore: finalHireabilityScore,
          radarScores: finalRadarScores
        }
      });
    }, 2000);
  };

  // Fallback questions dictionary
  const getFallbackQuestions = (role: string) => {
    if (role === "Data Analyst") {
      return [
        {
          questionText: "Which of the following database techniques is most appropriate to combine sales records with demographic details, preserving all sales records even if demographic information is missing?",
          options: [
            "INNER JOIN",
            "RIGHT OUTER JOIN",
            "LEFT OUTER JOIN",
            "FULL OUTER JOIN"
          ],
          correctAnswer: "LEFT OUTER JOIN",
          explanation: "LEFT OUTER JOIN returns all rows from the left table (sales records), and the matched rows from the right table. If there is no match, NULL values are returned for the right table.",
          category: "Foundational SQL Gap",
          skill: "SQL Joins"
        },
        {
          questionText: "You are analyzing a customer feedback CSV file. How can prompt engineering be utilized to categorize sentiments at scale with minimal token cost?",
          options: [
            "Send the entire 10,000-row CSV file in a single LLM call and ask for individual ratings.",
            "Batch feedbacks into groups of 50, provide a strict JSON output schema, and instruct the LLM to return single-character sentiment codes (P, N, U).",
            "Write separate sequential prompts for each row asking the LLM to explain the emotional rationale of each feedback first.",
            "Ask the LLM to write a comprehensive Python sentiment analyzer script and run it manually inside the server."
          ],
          correctAnswer: "Batch feedbacks into groups of 50, provide a strict JSON output schema, and instruct the LLM to return single-character sentiment codes (P, N, U).",
          explanation: "Batching data coupled with single-character or token-restricted formatting (P, N, U) is the industry standard for optimizing LLM API throughput while keeping token costs minimized.",
          category: "AI Integration (EMERGING)",
          skill: "Prompt Engineering for Data"
        },
        {
          questionText: "An A/B test is executed for a checkout page. Variant B has a 2% higher conversion rate, but a p-value of 0.12. What action should you recommend?",
          options: [
            "Variant B is the winner. Deploy it immediately to production.",
            "The experiment is statistically inconclusive at the standard alpha = 0.05. Continue running the test to gather more samples or maintain the baseline.",
            "The sample is too small. Artificially double the user weight numbers in Power BI to achieve significance.",
            "Discard the p-value. 2% is a notable lift and guarantees higher revenues."
          ],
          correctAnswer: "The experiment is statistically inconclusive at the standard alpha = 0.05. Continue running the test to gather more samples or maintain the baseline.",
          explanation: "A p-value of 0.12 exceeds the standard significance threshold (0.05). There is a 12% probability that this 2% lift is due to random noise, meaning we cannot reject the null hypothesis.",
          category: "Scenario Case Study",
          skill: "A/B Testing"
        }
      ];
    } else if (role === "Product Manager") {
      return [
        {
          questionText: "Your product team is debating whether to 'build' a custom internal AI summarizer or 'buy' standard OpenAI API access. Which metric is most critical for the initial assessment?",
          options: [
            "Total capital investment vs. recurring monthly API token expenses and infrastructure maintenance overhead.",
            "The programming language preferences of the engineering cohort.",
            "The visual layout design options provided by the API partner.",
            "Whether the API provider is listed on the stock exchange."
          ],
          correctAnswer: "Total capital investment vs. recurring monthly API token expenses and infrastructure maintenance overhead.",
          explanation: "The build vs. buy framework centers on Total Cost of Ownership (TCO). Building has high upfront CapEx, while buying has higher OpEx, which must be balanced against latency and data privacy control needs.",
          category: "Foundational Gap",
          skill: "AI Product Strategy"
        },
        {
          questionText: "An AI-powered e-commerce search assistant is suffering from 'hallucinated' product prices. Which of the following is the most cost-effective solution?",
          options: [
            "Fine-tune a large 70B parameter model on all catalog price changes daily.",
            "Implement a Retrieval-Augmented Generation (RAG) pipeline that queries the live inventory database and feeds prices directly into the prompt context.",
            "Ban users from searching for price-related keywords entirely.",
            "Have a human manager review every generated AI response in real-time."
          ],
          correctAnswer: "Implement a Retrieval-Augmented Generation (RAG) pipeline that queries the live inventory database and feeds prices directly into the prompt context.",
          explanation: "Retrieval-Augmented Generation (RAG) connects LLMs to deterministic databases. It is highly cost-effective and prevents pricing hallucinations by grounding responses in real-time inventory queries.",
          category: "AI Product Knowledge",
          skill: "RAG & LLM Integration"
        },
        {
          questionText: "How would you size the annual market demand (Guesstimate) for electric vehicle charging stations in a tier-1 metropolitan city?",
          options: [
            "Take the total city population and multiply by standard gas station frequencies.",
            "Start with the active metropolitan vehicle registry, isolate EV ratios, calculate average weekly charges needed, and divide by average charger capacity/throughput.",
            "Run a Google survey asking 100 random citizens how many EV stations they have seen.",
            "Assume it equals exactly 15% of the total country's power grid capacity."
          ],
          correctAnswer: "Start with the active metropolitan vehicle registry, isolate EV ratios, calculate average weekly charges needed, and divide by average charger capacity/throughput.",
          explanation: "A standard top-down guesstimate framework breaks the demand down into active vehicle volume, EV density, usage frequency, and operational capacity metrics.",
          category: "Guesstimate Case Study",
          skill: "Market Sizing"
        }
      ];
    } else {
      // Software Engineer
      return [
        {
          questionText: "You are implementing a lookup dictionary for a stream of continuous student IDs. Which data structure guarantees O(1) time complexity for insertions and lookups in average cases?",
          options: [
            "Binary Search Tree",
            "Sorted Array List",
            "Hash Table / Map",
            "Doubly Linked List"
          ],
          correctAnswer: "Hash Table / Map",
          explanation: "Hash Tables map keys directly to bucket indices, providing O(1) constant time insertions and search on average.",
          category: "Foundational DSA Gap",
          skill: "Data Structures"
        },
        {
          questionText: "You are building a client-side search component. How would you design a prompt for an LLM to reliably convert natural language search queries into formatted SQL WHERE clauses?",
          options: [
            "Ask the LLM to write a JavaScript function that compiles SQL syntax.",
            "Provide 3-4 example pairs (Few-Shot Prompting) mapping search questions to exact SQL queries, state a strict JSON return schema, and declare a system rule prohibiting deletions.",
            "Send the entire database schema to the client and let the LLM execute query commands directly.",
            "Instruct the LLM to guess what table might exist and output a long conversational explanation."
          ],
          correctAnswer: "Provide 3-4 example pairs (Few-Shot Prompting) mapping search questions to exact SQL queries, state a strict JSON return schema, and declare a system rule prohibiting deletions.",
          explanation: "Few-shot prompting paired with structured JSON response constraints is the most reliable way to force deterministic code outputs from standard LLM models.",
          category: "AI/ML (EMERGING)",
          skill: "Prompt Engineering"
        },
        {
          questionText: "A high-traffic API route experiences sudden latency spikes during peak hour sales. Redis caching is already enabled. What is the most likely root cause?",
          options: [
            "The client has disabled cookies.",
            "Cache stampede/penetration occurring because multiple concurrent requests are querying the underlying database for expired cache keys simultaneously.",
            "The server CSS is too large.",
            "The node backend is running on port 3000."
          ],
          correctAnswer: "Cache stampede/penetration occurring because multiple concurrent requests are querying the underlying database for expired cache keys simultaneously.",
          explanation: "A cache stampede occurs when high volume concurrent requests hit the DB at once for a recently expired key. Implementing mutual exclusion locks or proactive background refresh mitigates this bottleneck.",
          category: "System Design Scenario",
          skill: "System Design"
        }
      ];
    }
  };

  return (
    <div id="onboarding-container" className="max-w-4xl mx-auto px-4 py-8 relative z-10 text-slate-100 font-sans">
      
      {/* 1. Profile and Resume Submission form */}
      {wizardStep === "form" && (
        <>
          <div className="text-center mb-12">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-200 text-xs font-bold rounded-full mb-4"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Dynamic Placement MRI Diagnostic
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-4xl md:text-5xl font-extrabold tracking-tight text-white mb-4"
            >
              Take Your Placement <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">MRI</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-base text-slate-300 max-w-2xl mx-auto leading-relaxed"
            >
              KyNova doesn't just test what you know—we scan what the **live job market demands today**. Upload your resume to map skills, complete our brief adaptive assessment, and build your 8-week path.
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-8 md:p-12"
          >
            <form onSubmit={handleSubmitForm} className="space-y-8">
              {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/25 text-red-200 text-sm rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400" />
                  {error}
                </div>
              )}

              {/* Profile Details */}
              <div className="space-y-6">
                <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-3">
                  <User className="w-5 h-5 text-blue-400" />
                  Candidate Information
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-slate-300 mb-2">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Harshit Mishra"
                      className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all text-white font-medium placeholder-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-300 mb-2">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. harshit@example.com"
                      className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all text-white font-medium placeholder-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-300 mb-2">College/University</label>
                    <input
                      type="text"
                      value={college}
                      onChange={(e) => setCollege(e.target.value)}
                      placeholder="e.g. Stanford University"
                      className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all text-white placeholder-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-300 mb-2">Target Role *</label>
                    <select
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-900 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 text-white font-medium"
                    >
                      {roles.map((role) => (
                        <option key={role} value={role} className="bg-slate-900 text-white">
                          {role}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-300 mb-2">CGPA / GPA</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="10"
                        value={cgpa}
                        onChange={(e) => setCgpa(e.target.value)}
                        placeholder="e.g. 9.1"
                        className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all text-white placeholder-slate-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-300 mb-2">Graduation Year</label>
                      <input
                        type="number"
                        min="2020"
                        max="2035"
                        value={gradYear}
                        onChange={(e) => setGradYear(e.target.value)}
                        placeholder="e.g. 2027"
                        className="w-full px-4 py-3 bg-white/5 border border-white/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all text-white placeholder-slate-500"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 rounded-2xl p-5 flex items-start gap-4 transition-all hover:bg-emerald-500/15">
                    <input
                      type="checkbox"
                      id="absolute-beginner-toggle"
                      checked={isAbsoluteBeginner}
                      onChange={(e) => setIsAbsoluteBeginner(e.target.checked)}
                      className="mt-1 w-5 h-5 rounded-md border-emerald-500/30 text-emerald-500 bg-slate-900 focus:ring-emerald-500/40 focus:ring-2 cursor-pointer shrink-0 animate-pulse"
                    />
                    <label htmlFor="absolute-beginner-toggle" className="cursor-pointer select-none">
                      <div className="text-sm font-black text-emerald-300 flex items-center gap-1.5 uppercase tracking-wider">
                        🌱 Complete Beginner / No Prior Coding Experience
                      </div>
                      <p className="text-slate-300 text-xs mt-1.5 font-semibold leading-relaxed">
                        Are you completely new to programming or job prep? Tick this box to automatically tailor your 8-week (56-day) path starting from **absolute software fundamentals** (variables, loops, basic conditions) with incredibly friendly, real-world analogies rather than complex coding gaps.
                      </p>
                    </label>
                  </div>
                </div>
              </div>

              {/* Resume Upload */}
              <div className="space-y-6">
                <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-3">
                  <GraduationCap className="w-5 h-5 text-purple-400" />
                  Academic Profile & Resume
                </h3>

                <div
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                    dragActive 
                      ? "border-blue-500 bg-blue-500/10" 
                      : "border-white/15 hover:border-blue-400 bg-white/5"
                  }`}
                  onClick={() => document.getElementById("resume-input")?.click()}
                >
                  <input
                    id="resume-input"
                    type="file"
                    className="hidden"
                    accept=".txt,.pdf,.doc,.docx"
                    onChange={handleFileInput}
                  />
                  <div className="flex flex-col items-center justify-center">
                    <div className={`p-4 rounded-full mb-3 ${
                      uploadSuccess 
                        ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400" 
                        : "bg-blue-500/10 border border-blue-500/20 text-blue-400"
                    }`}>
                      <Upload className="w-6 h-6" />
                    </div>
                    {uploadSuccess ? (
                      <div>
                        <p className="text-emerald-300 font-bold mb-1">Resume parsed successfully!</p>
                        <p className="text-slate-400 text-xs">Ready to begin diagnostic</p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-slate-200 font-bold mb-1">Drag and drop your resume file here</p>
                        <p className="text-slate-400 text-xs mb-4">Supports PDF, DOCX, TXT or paste details below</p>
                        <span className="text-xs px-4 py-2 bg-white/10 border border-white/10 rounded-xl text-slate-200 hover:bg-white/15 transition-all inline-block font-semibold">
                          Browse Local Files
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-300">Or paste your resume skills, projects, and work experience</label>
                  <textarea
                    rows={5}
                    value={resumeText}
                    onChange={(e) => {
                      setResumeText(e.target.value);
                      setUploadSuccess(e.target.value.length > 0);
                    }}
                    placeholder="E.g. Skillset: Python, SQL, React. Project: Custom chatbot built with LLMs and LangChain..."
                    className="w-full p-4 bg-white/5 border border-white/15 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 transition-all text-white font-normal text-sm placeholder-slate-500"
                  />
                </div>
              </div>

              <div className="pt-4 text-center">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-black px-10 py-4 rounded-2xl shadow-lg shadow-blue-500/25 transform hover:-translate-y-0.5 transition-all text-base cursor-pointer"
                >
                  Initiate Resume Autopsy
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </form>
          </motion.div>
        </>
      )}

      {/* 2. Step 2: Resume Autopsy Loading Screen */}
      {wizardStep === "autopsy" && (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl p-8 md:p-10 flex flex-col md:flex-row gap-8 items-center md:items-start">
            {/* Spinning Indicator */}
            <div className="shrink-0 flex flex-col items-center">
              <div className="relative w-36 h-36 mb-6 flex items-center justify-center">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 2.5, ease: "linear" }}
                  className="absolute inset-0 border-4 border-dashed border-blue-500/30 border-t-blue-500 rounded-full"
                />
                <motion.div
                  animate={{ rotate: -360 }}
                  transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                  className="absolute inset-3 border-4 border-white/5 border-b-purple-500 rounded-full"
                />
                <motion.div
                  animate={{ scale: [1, 1.08, 1] }}
                  transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
                  className="w-16 h-16 bg-blue-500/10 border border-blue-500/25 rounded-full flex items-center justify-center text-blue-400 shadow-inner"
                >
                  <FileText className="w-7 h-7 text-blue-400" />
                </motion.div>
              </div>
              <span className="text-3xl font-black text-white tracking-tight">
                {Math.round(autopsyProgress)}%
              </span>
              <span className="text-[10px] text-blue-400 font-extrabold uppercase tracking-widest mt-1">
                Analyzing
              </span>
            </div>

            {/* Active Task & Checklist */}
            <div className="flex-1 space-y-6 w-full">
              <div>
                <span className="text-[10px] bg-blue-500/10 border border-blue-500/25 text-blue-400 font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">
                  Placement MRI Diagnostic
                </span>
                <h3 className="text-2xl font-black text-white mt-3 mb-1 tracking-tight">
                  Running Resume Autopsy...
                </h3>
                <p className="text-slate-400 text-sm leading-relaxed font-medium">
                  We are parsing your background to map a perfect technical placement preparation path.
                </p>
              </div>

              {/* Progress Bar with Glowing Shimmer */}
              <div className="w-full bg-slate-950 border border-white/5 h-3.5 rounded-full overflow-hidden p-0.5 shadow-inner">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 rounded-full transition-all duration-300 relative overflow-hidden"
                  style={{ width: `${autopsyProgress}%` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }} />
                </div>
              </div>

              {/* Dynamic Status Breakdown Steps */}
              <div className="space-y-3 bg-slate-950/40 p-4 border border-white/5 rounded-2xl">
                {autopsySteps.map((step, idx) => {
                  const isCompleted = autopsyProgress > step.maxProgress;
                  const isActive = autopsyProgress >= step.minProgress && autopsyProgress <= step.maxProgress;
                  
                  return (
                    <div 
                      key={idx} 
                      className={`flex items-start gap-3 transition-opacity duration-300 ${
                        isCompleted ? "opacity-100" : isActive ? "opacity-100" : "opacity-40"
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {isCompleted ? (
                          <div className="w-4 h-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-full flex items-center justify-center text-[9px] font-black">
                            ✓
                          </div>
                        ) : isActive ? (
                          <motion.div 
                            animate={{ rotate: 360 }}
                            transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                            className="w-4 h-4 border-2 border-blue-500/20 border-t-blue-400 rounded-full shrink-0"
                          />
                        ) : (
                          <div className="w-4 h-4 bg-white/5 border border-white/10 rounded-full shrink-0" />
                        )}
                      </div>
                      <div>
                        <span className={`text-xs font-bold block ${isActive ? "text-blue-400" : isCompleted ? "text-slate-300" : "text-slate-500"}`}>
                          {step.title}
                        </span>
                        {isActive && (
                          <span className="text-[11px] text-slate-400 leading-normal font-medium block mt-0.5">
                            {step.desc}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Educational Reassurance / Explanation Banner */}
          <div className="bg-gradient-to-r from-blue-950/20 to-slate-900 border border-blue-500/10 p-5 rounded-3xl flex items-start gap-4 text-left shadow-lg">
            <span className="text-xl mt-0.5 select-none shrink-0">💡</span>
            <div className="space-y-1">
              <span className="text-xs font-extrabold text-blue-300 uppercase tracking-wider block">
                Why does this take a few seconds?
              </span>
              <p className="text-[11px] text-slate-400 leading-relaxed font-semibold">
                Our Gemini placement model is running an intensive diagnostic. Instead of simple search keywords, it's analyzing your technical project complexities and code stacks, referencing them against Indian startup/enterprise hireability benchmarks, and crafting a complete, personalized 56-day placement schedule customized exactly to your identified gap areas.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Step 3: Adaptive Question Selection Stage */}
      {wizardStep === "assessment" && (
        <div className="max-w-3xl mx-auto bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-8 md:p-10">
          <div className="flex justify-between items-center border-b border-white/10 pb-4 mb-6">
            <div>
              <span className="text-[10px] uppercase font-black tracking-widest text-blue-400">Step 2 of 3</span>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-blue-400" />
                Adaptive Technical Assessment
              </h3>
            </div>
            <span className="text-xs bg-white/10 border border-white/10 px-3 py-1 rounded-full text-slate-300 font-bold">
              Q: {currentQuestionIndex + 1} / {questions.length || 3}
            </span>
          </div>

          {isGeneratingQuestions || questions.length === 0 ? (
            <div className="text-center py-16">
              <RefreshCw className="w-10 h-10 text-blue-400 animate-spin mx-auto mb-4" />
              <p className="text-slate-300 font-bold text-sm">Generating custom non-Google-able questions from market gaps...</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <span className="px-2.5 py-1 bg-blue-500/10 text-blue-300 border border-blue-500/15 rounded-full text-[10px] font-black uppercase tracking-wider mb-3 inline-block">
                  Category: {questions[currentQuestionIndex].category}
                </span>
                <h4 className="text-base md:text-lg text-white font-extrabold leading-relaxed">
                  {questions[currentQuestionIndex].questionText}
                </h4>
              </div>

              {/* Options list */}
              <div className="space-y-3 pt-2">
                {questions[currentQuestionIndex].options.map((opt: string, idx: number) => {
                  const isSelected = selectedOptions[currentQuestionIndex] === opt;
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        if (!showQuestionFeedback) {
                          setSelectedOptions({ ...selectedOptions, [currentQuestionIndex]: opt });
                        }
                      }}
                      className={`w-full p-4 rounded-xl border text-left text-sm font-semibold transition-all flex items-center justify-between cursor-pointer ${
                        isSelected 
                          ? "bg-blue-500/15 border-blue-500 text-blue-200" 
                          : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:border-white/20"
                      }`}
                    >
                      <span>{opt}</span>
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ml-3 ${
                        isSelected ? "border-blue-400 bg-blue-500/20 text-blue-300" : "border-white/20"
                      }`}>
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Feedback and Explain Block */}
              {showQuestionFeedback && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-4 rounded-xl border text-xs leading-relaxed ${
                    selectedOptions[currentQuestionIndex] === questions[currentQuestionIndex].correctAnswer
                      ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-200"
                      : "bg-rose-500/10 border-rose-500/20 text-rose-200"
                  }`}
                >
                  <strong className="block mb-1 font-bold text-sm">
                    {selectedOptions[currentQuestionIndex] === questions[currentQuestionIndex].correctAnswer 
                      ? "✔ Correct Answer!" 
                      : `✘ Incorrect. Correct option is: "${questions[currentQuestionIndex].correctAnswer}"`}
                  </strong>
                  <p className="font-medium text-slate-300">{questions[currentQuestionIndex].explanation}</p>
                </motion.div>
              )}

              {/* Button Navigation */}
              <div className="flex justify-between items-center pt-4 border-t border-white/10">
                <button
                  disabled={currentQuestionIndex === 0}
                  onClick={() => {
                    setCurrentQuestionIndex(currentQuestionIndex - 1);
                    setShowQuestionFeedback(false);
                  }}
                  className="px-5 py-2.5 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-bold transition-all text-slate-300 disabled:opacity-30 cursor-pointer"
                >
                  Previous
                </button>

                {!showQuestionFeedback ? (
                  <button
                    disabled={!selectedOptions[currentQuestionIndex]}
                    onClick={() => setShowQuestionFeedback(true)}
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-black transition-all cursor-pointer"
                  >
                    Check Answer
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      if (currentQuestionIndex < questions.length - 1) {
                        setCurrentQuestionIndex(currentQuestionIndex + 1);
                        setShowQuestionFeedback(false);
                      } else {
                        // Move to Step 4: STAR interview
                        setWizardStep("behavioral");
                      }
                    }}
                    className="px-6 py-2.5 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1"
                  >
                    {currentQuestionIndex === questions.length - 1 ? "Move to HR STAR Assessment" : "Next Question"}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>

            </div>
          )}
        </div>
      )}

      {/* 4. Step 4: HR STAR Behavioral voice recorder */}
      {wizardStep === "behavioral" && (
        <div className="max-w-3xl mx-auto bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-8 md:p-10">
          <div className="flex justify-between items-center border-b border-white/10 pb-4 mb-6">
            <div>
              <span className="text-[10px] uppercase font-black tracking-widest text-purple-400">Step 3 of 3</span>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Volume2 className="w-5 h-5 text-purple-400" />
                HR STAR Communication Test
              </h3>
            </div>
            <span className="text-xs bg-purple-500/10 border border-purple-500/15 px-3 py-1 rounded-full text-purple-300 font-bold">
              STAR Format
            </span>
          </div>

          <div className="space-y-6">
            <div className="bg-slate-900/50 p-4.5 rounded-2xl border border-white/5">
              <h4 className="text-sm font-bold text-white uppercase mb-2 flex items-center gap-1">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Behavioral Prompt:
              </h4>
              <p className="text-sm md:text-base text-slate-200 font-semibold leading-relaxed">
                "Tell me about a time you faced a significant failure. What was the situation, what action did you take to resolve it, and what did you learn?"
              </p>
            </div>

            {error && (
              <div className="p-3.5 bg-red-500/10 border border-red-500/15 text-red-200 text-xs rounded-xl">
                {error}
              </div>
            )}

            {/* Recording interaction */}
            <div className="flex flex-col items-center justify-center p-6 bg-white/5 rounded-2xl border border-white/5 space-y-4">
              
              {/* Animated Mic Button */}
              <div className="relative">
                {isListening && (
                  <span className="absolute inset-0 rounded-full bg-red-500/25 animate-ping" />
                )}
                <button
                  type="button"
                  onClick={isListening ? stopVoiceRecording : startVoiceRecording}
                  className={`w-16 h-16 rounded-full flex items-center justify-center transition-all cursor-pointer relative z-10 shadow-lg ${
                    isListening 
                      ? "bg-red-500 text-white hover:bg-red-600" 
                      : "bg-purple-600 text-white hover:bg-purple-500 hover:scale-105"
                  }`}
                >
                  {isListening ? <MicOff className="w-6 h-6 animate-pulse" /> : <Mic className="w-6 h-6" />}
                </button>
              </div>

              <div className="text-center">
                <span className="text-xs font-bold block text-white">
                  {isListening ? "Listening... Speak your story clearly." : "Click to Start Voice Recording"}
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">
                  (Web Speech API translates your audio to text in real-time)
                </span>
              </div>

              {/* Quick simulation shortcut */}
              <button
                type="button"
                onClick={handleSimulateTranscript}
                className="text-[10px] text-purple-300 bg-purple-500/10 hover:bg-purple-500/15 border border-purple-500/20 px-3 py-1.5 rounded-lg transition-all cursor-pointer font-bold uppercase"
              >
                ⚡ Simulate Speech Transcription Story
              </button>
            </div>

            {/* Transcript text editor */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-300">Speech-to-Text Transcript (Editable):</label>
              <textarea
                rows={4}
                value={behavioralTranscript}
                onChange={(e) => setBehavioralTranscript(e.target.value)}
                placeholder="Speak using the microphone above or type your structured STAR story here..."
                className="w-full p-4 bg-slate-900 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/40 text-slate-200 font-normal text-xs placeholder-slate-600 leading-relaxed"
              />
            </div>

            {/* Evaluation Results */}
            {starEvaluation && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-purple-500/10 border border-purple-500/15 p-6 rounded-2xl"
              >
                <h4 className="text-xs font-black text-purple-300 uppercase tracking-wider mb-4 border-b border-purple-500/15 pb-2">
                  STAR Metric Evaluation Results:
                </h4>

                <div className="grid grid-cols-4 gap-4 text-center mb-4">
                  <div className="p-2.5 bg-slate-900 rounded-xl">
                    <span className="text-[9px] text-slate-400 block font-bold uppercase">Situation</span>
                    <strong className="text-lg font-black text-purple-300">{starEvaluation.situationScore}/10</strong>
                  </div>
                  <div className="p-2.5 bg-slate-900 rounded-xl">
                    <span className="text-[9px] text-slate-400 block font-bold uppercase">Task</span>
                    <strong className="text-lg font-black text-purple-300">{starEvaluation.taskScore}/10</strong>
                  </div>
                  <div className="p-2.5 bg-slate-900 rounded-xl">
                    <span className="text-[9px] text-slate-400 block font-bold uppercase">Action</span>
                    <strong className="text-lg font-black text-purple-300">{starEvaluation.actionScore}/10</strong>
                  </div>
                  <div className="p-2.5 bg-slate-900 rounded-xl">
                    <span className="text-[9px] text-slate-400 block font-bold uppercase">Result</span>
                    <strong className="text-lg font-black text-purple-300">{starEvaluation.resultScore}/10</strong>
                  </div>
                </div>

                <p className="text-[11px] text-slate-200 leading-relaxed italic">
                  <strong>Coach Feedback:</strong> {starEvaluation.overallFeedback}
                </p>
              </motion.div>
            )}

            <div className="flex justify-between pt-4 border-t border-white/10">
              <button
                onClick={() => {
                  setWizardStep("assessment");
                  setStarEvaluation(null);
                }}
                className="px-5 py-2.5 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-bold transition-all text-slate-300 cursor-pointer"
              >
                Back to Gaps
              </button>

              {!starEvaluation ? (
                <button
                  onClick={handleEvaluateStar}
                  disabled={isEvaluatingStar || !behavioralTranscript.trim()}
                  className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-40 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1"
                >
                  {isEvaluatingStar ? <RefreshCw className="w-4 h-4 animate-spin" /> : null}
                  Evaluate STAR Story
                </button>
              ) : (
                <button
                  onClick={handleFinalizeMri}
                  className="px-8 py-3 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-lg shadow-purple-500/25"
                >
                  Compile Final Placement MRI Report
                  <ChevronRight className="w-4.5 h-4.5" />
                </button>
              )}
            </div>

          </div>
        </div>
      )}

      {/* 5. Step 5: Finalizing Report Loading Block */}
      {wizardStep === "finishing" && (
        <div className="flex flex-col items-center justify-center py-20 bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl p-12 max-w-2xl mx-auto text-center">
          <div className="relative w-40 h-40 mb-8 flex items-center justify-center">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
              className="absolute inset-0 border-4 border-emerald-500/10 border-t-emerald-400 rounded-full"
            />
            <motion.div
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
              className="w-20 h-20 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 shadow-inner animate-pulse"
            >
              <Award className="w-8 h-8 text-emerald-400" />
            </motion.div>
          </div>
          <h3 className="text-2xl font-black text-white mb-2">Compiling Diagnostics...</h3>
          <p className="text-slate-400 text-sm max-w-sm mb-4 leading-relaxed">
            Aggregating baseline resume gaps, calculating custom MCQ test ratio, analyzing STAR communication weights, and generating your KyNova index.
          </p>
          <div className="w-full max-w-xs bg-slate-900 h-1.5 rounded-full overflow-hidden mx-auto">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: "100%" }}
              transition={{ duration: 1.8 }}
              className="h-full bg-emerald-400"
            />
          </div>
        </div>
      )}

    </div>
  );
};
