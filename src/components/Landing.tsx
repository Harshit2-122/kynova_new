import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { auth } from "../lib/firebase";
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signInAnonymously,
  GoogleAuthProvider,
  signInWithPopup
} from "firebase/auth";
import { 
  Sparkles, 
  ShieldCheck, 
  BrainCircuit, 
  Clock, 
  ChevronRight, 
  UserPlus, 
  LogIn, 
  UserCheck, 
  AlertCircle,
  Eye,
  EyeOff,
  Briefcase,
  Loader2,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Award
} from "lucide-react";

interface LandingProps {
  onContinueAsGuest: () => void;
  onAuthSuccess: (uid: string, customName?: string, customEmail?: string) => Promise<void>;
  hasActiveSession?: boolean;
  onReturnToDashboard?: () => void;
  initialTab?: "register" | "login" | "guest";
  isGuestActive?: boolean;
}

export function Landing({ onContinueAsGuest, onAuthSuccess, hasActiveSession = false, onReturnToDashboard, initialTab = "register", isGuestActive = false }: LandingProps) {
  const [activeTab, setActiveTab] = useState<"register" | "login" | "guest">(initialTab);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [firebaseErrorType, setFirebaseErrorType] = useState<"operation-not-allowed" | "unauthorized-domain" | null>(null);
  const [loading, setLoading] = useState(false);

  // Sync activeTab if initialTab prop changes
  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Simple Accordion
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFirebaseErrorType(null);
    setLoading(true);

    try {
      if (activeTab === "register") {
        if (!name.trim()) {
          throw new Error("Please enter your name");
        }
        if (!email.trim() || !password.trim()) {
          throw new Error("Please enter both email and password");
        }
        if (password.length < 6) {
          throw new Error("Password must be at least 6 characters long");
        }

        const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await onAuthSuccess(userCredential.user.uid, name.trim(), email.trim());
      } else if (activeTab === "login") {
        if (!email.trim() || !password.trim()) {
          throw new Error("Please enter both email and password");
        }

        const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
        await onAuthSuccess(userCredential.user.uid);
      }
    } catch (err: any) {
      const isNotAllowed = err.code === "auth/operation-not-allowed" || 
                           (err.message && err.message.toLowerCase().includes("operation-not-allowed"));
                           
      if (isNotAllowed) {
        console.warn("Firebase Email/Password Authentication is not enabled. Automatically falling back to local guest mode to avoid interruption.");
        await onAuthSuccess("local-user", name.trim() || "Local Student", email.trim() || "sandbox@kynova.app");
        return;
      }

      console.error("Authentication error:", err);
      let friendlyMessage = err.message || "An error occurred during authentication.";
      
      if (err.code === "auth/email-already-in-use") {
        friendlyMessage = "This email is already in use. Please sign in instead.";
      } else if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
        friendlyMessage = "Invalid email or password. Please try again.";
      } else if (err.code === "auth/invalid-email") {
        friendlyMessage = "Please enter a valid email address.";
      }
      setError(friendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setFirebaseErrorType(null);
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      await onAuthSuccess(user.uid, user.displayName || undefined, user.email || undefined);
    } catch (err: any) {
      console.error("Google Authentication error:", err);
      let friendlyMessage = err.message || "An error occurred during Google authentication.";
      
      if (err.code === "auth/popup-closed-by-user") {
        friendlyMessage = "The sign-in popup was closed before completing. Please try again.";
      } else if (err.code === "auth/cancelled-by-user") {
        friendlyMessage = "The sign-in attempt was cancelled.";
      } else if (err.code === "auth/operation-not-allowed") {
        friendlyMessage = "Google sign-in is not enabled in Firebase Authentication console. Please enable the Google provider.";
      } else if (err.code === "auth/unauthorized-domain" || (err.message && err.message.includes("auth/unauthorized-domain"))) {
        friendlyMessage = `Authorized Domain Error: This domain (${window.location.hostname}) is not authorized for OAuth in your Firebase project configuration.`;
        setFirebaseErrorType("unauthorized-domain");
      }
      setError(friendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleGuestStart = async () => {
    setError(null);
    setFirebaseErrorType(null);
    setLoading(true);
    try {
      console.log("Launching robust local guest sandbox mode.");
      await onAuthSuccess("local-user", "Guest Student", "guest@kynova.app");
    } catch (err: any) {
      console.error("Local guest launch error:", err);
      setError("An unexpected error occurred launching the guest sandbox.");
    } finally {
      setLoading(false);
    }
  };

  const faqData = [
    {
      q: "What is KyNova?",
      qSub: "Core Concept",
      a: "KyNova is a clean, personalized preparation app. It evaluates your current resume, identifies critical coding gaps, and designs structured daily exercises to help you feel ready for placements."
    },
    {
      q: "How does the evaluation work?",
      qSub: "Diagnostics",
      a: "We scan your resume, evaluate your current problem-solving level, and calculate a baseline preparation index. Your goals are then tailored to match the skills in demand."
    },
    {
      q: "What are the daily routines?",
      qSub: "Study Sprints",
      a: "KyNova serves a simple 15-minute selection of exercises each day. These focus on target topics where you have active room to improve."
    },
    {
      q: "Can I try it without signing up?",
      qSub: "Guest Access",
      a: "Yes. You can access the complete evaluation as a guest immediately. All your progress will be stored securely in your browser's local cache."
    }
  ];

  // Motion animation parameters
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 25 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { type: "spring", stiffness: 100, damping: 15 }
    }
  };

  const floatVariants = {
    animate: {
      y: [0, -6, 0],
      transition: {
        duration: 4,
        repeat: Infinity,
        repeatType: "reverse" as const,
        ease: "easeInOut"
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#030712] text-slate-200 flex flex-col relative overflow-hidden font-sans select-none selection:bg-indigo-500/20">
      
      {/* Sleek geometric background grid and minimalist gradients */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f2937_1px,transparent_1px),linear-gradient(to_bottom,#1f2937_1px,transparent_1px)] bg-[size:5rem_5rem] opacity-10 pointer-events-none" />
      
      {/* Dynamic Animated Ambient Lights */}
      <motion.div 
        animate={{
          scale: [1, 1.15, 1],
          opacity: [0.05, 0.08, 0.05]
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: "easeInOut"
        }}
        className="absolute top-[-10%] left-[-10%] w-[50%] h-[45%] bg-blue-500 rounded-full blur-[140px] pointer-events-none" 
      />
      <motion.div 
        animate={{
          scale: [1, 1.12, 1],
          opacity: [0.05, 0.08, 0.05]
        }}
        transition={{
          duration: 12,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 2
        }}
        className="absolute bottom-[-5%] right-[-5%] w-[45%] h-[50%] bg-purple-500 rounded-full blur-[140px] pointer-events-none" 
      />

      {/* Elegant minimalist header */}
      <header className="relative z-20 bg-[#030712]/80 backdrop-blur-md border-b border-white/5 py-4 px-6 md:px-12 sticky top-0">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          
          {/* Custom refined KyNova Logo with subtle hover micro-bounce */}
          <motion.div 
            whileHover={{ scale: 1.02 }}
            className="flex items-center gap-3"
          >
            <div className="w-10 h-10 bg-slate-900 border border-white/10 rounded-xl flex items-center justify-center text-white shadow-sm relative overflow-hidden">
              <motion.div 
                className="absolute inset-0 bg-indigo-500/10 opacity-0 hover:opacity-100 transition-opacity" 
                layoutId="logoGlow"
              />
              <svg className="w-5.5 h-5.5 text-blue-400 relative z-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" className="text-indigo-500" />
                <line x1="4" y1="22" x2="4" y2="15" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-black text-white tracking-tight leading-none font-sans">
                  KyNova
                </span>
                <span className="text-[9px] bg-indigo-500/10 text-indigo-400 font-mono font-bold px-1.5 py-0.5 rounded leading-none uppercase tracking-wide">
                  Beta
                </span>
              </div>
              <span className="text-[9px] block uppercase font-bold text-slate-500 tracking-wider mt-1 leading-none">
                Career Companion
              </span>
            </div>
          </motion.div>

          <div className="hidden md:flex items-center gap-8">
            <a href="#how-it-works" className="text-xs font-semibold text-slate-400 hover:text-white transition-colors">How it Works</a>
            <a href="#faq" className="text-xs font-semibold text-slate-400 hover:text-white transition-colors">FAQ</a>
          </div>

          <div className="flex items-center gap-3">
            {hasActiveSession && onReturnToDashboard ? (
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                onClick={onReturnToDashboard}
                className="text-xs md:text-sm bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-1.5 rounded-lg transition-all cursor-pointer shadow-lg shadow-indigo-600/20 flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isGuestActive ? "Return to MRI Report" : "Return to Dashboard"}</span>
              </motion.button>
            ) : (
              <>
                <button
                  onClick={() => {
                    setActiveTab("login");
                    const formSection = document.getElementById("auth-card-section");
                    formSection?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="text-xs md:text-sm text-slate-400 hover:text-white font-medium transition-colors px-3 py-1.5 rounded-lg"
                >
                  Sign In
                </button>
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setActiveTab("register");
                    const formSection = document.getElementById("auth-card-section");
                    formSection?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="text-xs md:text-sm bg-slate-900 hover:bg-slate-800 text-white border border-white/10 font-bold px-4 py-1.5 rounded-lg transition-all cursor-pointer"
                >
                  Get Started
                </motion.button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="relative z-10 flex-grow max-w-6xl mx-auto px-6 py-10 md:py-16 space-y-20">
        
        {/* Section 1: Hero & Auth split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          {/* Left Column: Direct and Clean Value Proposition */}
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-7 space-y-6 text-left"
          >
            <motion.div
              variants={itemVariants}
              className="inline-flex items-center gap-2 bg-slate-900 border border-white/5 text-slate-400 px-3 py-1 rounded-full text-[11px] font-bold tracking-wide"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-spin-slow" />
              <span>Simple, structured placement prep</span>
            </motion.div>
            
            <motion.h1 
              variants={itemVariants}
              className="text-4xl md:text-[50px] font-extrabold text-white tracking-tight leading-[1.15]"
            >
              Evaluate and improve your{" "}
              <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
                interview readiness
              </span>
            </motion.h1>
            
            <motion.p 
              variants={itemVariants}
              className="text-slate-400 text-sm md:text-base max-w-xl leading-relaxed"
            >
              KyNova is a clean, straightforward platform designed to help you prepare for software engineering placements. Map your resume gaps, complete structured daily exercises, and practice communication skills in a focused, distraction-free dashboard.
            </motion.p>

            {/* Platform Core Metrics */}
            <motion.div
              variants={itemVariants}
              className="grid grid-cols-3 gap-4 border-y border-white/5 py-4 max-w-lg"
            >
              <div>
                <div className="text-xl md:text-2xl font-bold text-white">8 Weeks</div>
                <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">Structured Path</div>
              </div>
              <div className="border-l border-white/5 pl-4">
                <div className="text-xl md:text-2xl font-bold text-white">15 Mins</div>
                <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">Daily Exercises</div>
              </div>
              <div className="border-l border-white/5 pl-4">
                <div className="text-xl md:text-2xl font-bold text-white">Free</div>
                <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">Beta Access</div>
              </div>
            </motion.div>

            {/* Core Feature Bento Cards */}
            <motion.div
              variants={itemVariants}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl"
            >
              <motion.div 
                whileHover={{ y: -3, borderColor: "rgba(59, 130, 246, 0.2)" }}
                className="p-4 bg-slate-900/30 border border-white/5 rounded-xl flex gap-3 transition-colors"
              >
                <div className="w-8 h-8 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-center justify-center text-blue-400 shrink-0">
                  <BrainCircuit className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white mb-0.5">Initial Diagnostics</h4>
                  <p className="text-[11px] text-slate-400 leading-normal">Upload your CV to identify current skill and topic gaps.</p>
                </div>
              </motion.div>

              <motion.div 
                whileHover={{ y: -3, borderColor: "rgba(99, 102, 241, 0.2)" }}
                className="p-4 bg-slate-900/30 border border-white/5 rounded-xl flex gap-3 transition-colors"
              >
                <div className="w-8 h-8 bg-indigo-500/10 border border-indigo-500/20 rounded-lg flex items-center justify-center text-indigo-400 shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white mb-0.5">Structured Daily Sprints</h4>
                  <p className="text-[11px] text-slate-400 leading-normal">Solve simple, optimized daily drills to stay consistent.</p>
                </div>
              </motion.div>
            </motion.div>
          </motion.div>

          {/* Right Column: Refined Auth Card with Subtle Hover Glow */}
          <div id="auth-card-section" className="lg:col-span-5 relative">
            <motion.div
              variants={floatVariants}
              animate="animate"
              className="relative bg-slate-900/50 backdrop-blur-2xl border border-white/10 p-6 rounded-2xl shadow-xl space-y-6"
            >
              {/* Minimal Selection Tabs */}
              <div className="grid grid-cols-3 bg-slate-950/80 p-1 rounded-xl border border-white/5 relative z-10">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("register");
                    setError(null);
                  }}
                  className={`py-2 text-[11px] font-bold rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer ${
                    activeTab === "register"
                      ? "bg-slate-800 text-white shadow"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Sign Up</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("login");
                    setError(null);
                  }}
                  className={`py-2 text-[11px] font-bold rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer ${
                    activeTab === "login"
                      ? "bg-slate-800 text-white shadow"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("guest");
                    setError(null);
                  }}
                  className={`py-2 text-[11px] font-bold rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer ${
                    activeTab === "guest"
                      ? "bg-slate-800 text-white shadow"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Guest</span>
                </button>
              </div>

              {/* Error Alert with micro expansion */}
              <AnimatePresence mode="wait">
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, scale: 0.95 }}
                    animate={{ opacity: 1, height: "auto", scale: 1 }}
                    exit={{ opacity: 0, height: 0, scale: 0.95 }}
                    className="space-y-3 overflow-hidden"
                  >
                    <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-lg flex items-start gap-2 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>

                    {firebaseErrorType === "operation-not-allowed" && (
                      <div className="p-3.5 bg-slate-950 border border-indigo-500/20 rounded-xl space-y-3 text-left">
                        <div className="flex items-start gap-2 text-indigo-400">
                          <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-extrabold text-xs block text-white">How to Resolve in Firebase Console:</span>
                            <span className="text-[11px] text-slate-300 leading-normal">
                              Your database config requires the Email/Password authentication provider to be enabled.
                            </span>
                          </div>
                        </div>
                        
                        <div className="bg-slate-900/60 p-3 rounded-lg text-[11px] text-slate-400 space-y-1.5 leading-relaxed border border-white/5">
                          <p className="font-bold text-slate-300">Quick Guide:</p>
                          <p>1. Go to your <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-indigo-400 underline hover:text-indigo-300">Firebase Console</a></p>
                          <p>2. Navigate to <b>Build</b> &gt; <b>Authentication</b> &gt; <b>Sign-in method</b></p>
                          <p>3. Click <b>Add new provider</b> and enable <b>Email/Password</b></p>
                          <p>4. Enable <b>Anonymous</b> sign-in as well to support guest actions</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            // Immediately log user in locally bypassing any cloud constraints
                            onAuthSuccess("local-user", name.trim() || "Local Student", email.trim() || "sandbox@kynova.app");
                          }}
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-3 rounded-lg text-xs transition-all flex items-center justify-center gap-1 cursor-pointer shadow-lg shadow-indigo-600/15"
                        >
                          <span>Bypass Setup & Continue Offline</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {firebaseErrorType === "unauthorized-domain" && (
                      <div className="p-3.5 bg-slate-950 border border-indigo-500/20 rounded-xl space-y-3 text-left">
                        <div className="flex items-start gap-2 text-indigo-400">
                          <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-extrabold text-xs block text-white">Authorize this Domain in Firebase:</span>
                            <span className="text-[11px] text-slate-300 leading-normal">
                              Google Sign-In requires your app's current domain to be added to Firebase's authorized list.
                            </span>
                          </div>
                        </div>

                        <div className="bg-slate-900/60 p-3 rounded-lg text-[11px] text-slate-400 space-y-2 border border-white/5">
                          <p className="font-bold text-slate-300">Domain to authorize:</p>
                          <div className="flex items-center justify-between bg-slate-950 px-2 py-1.5 rounded border border-white/5 font-mono text-xs text-indigo-300 select-all">
                            <span>{window.location.hostname}</span>
                            <span className="text-[9px] text-slate-500 uppercase font-bold">click to select all</span>
                          </div>
                          
                          <p className="font-bold text-slate-300 mt-2">Quick Steps:</p>
                          <p>1. Open <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-indigo-400 underline hover:text-indigo-300">Firebase Console</a></p>
                          <p>2. Go to <b>Build</b> &gt; <b>Authentication</b> &gt; <b>Settings</b> tab</p>
                          <p>3. Select <b>Authorized domains</b> under the menu</p>
                          <p>4. Click <b>Add domain</b> and paste the domain shown above</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            // Immediately log user in locally bypassing any cloud constraints
                            onAuthSuccess("local-user", "Guest Student", "guest@kynova.app");
                          }}
                          className="w-full bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/10 font-bold py-2 px-3 rounded-lg text-xs transition-all flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <span>Continue with Local Guest Mode instead</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Forms Panel */}
              <AnimatePresence mode="wait">
                {activeTab !== "guest" ? (
                  <motion.form
                    key={activeTab}
                    initial={{ opacity: 0, x: activeTab === "register" ? -10 : 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: activeTab === "register" ? 10 : -10 }}
                    transition={{ duration: 0.15 }}
                    onSubmit={handleAuth}
                    className="space-y-4"
                  >
                    <div className="text-center space-y-1">
                      <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                        {activeTab === "register" ? (isGuestActive ? "Save & Unlock Curriculum" : "Create Your Account") : "Welcome Back"}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {activeTab === "register"
                          ? (isGuestActive ? "Enter your details to register, secure your guest MRI scan, and unlock the full 8-week path." : "Enter your details to register and save your roadmap.")
                          : "Enter your credentials to continue your daily preparation."}
                      </p>
                    </div>

                    {activeTab === "register" && (
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-400">Full Name</label>
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Harshit Mishra"
                          className="w-full px-3 py-2 bg-slate-950 border border-white/5 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs text-white placeholder-slate-600 font-medium transition-shadow focus:shadow-[0_0_8px_rgba(99,102,241,0.2)]"
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-400">Email Address</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="e.g. harshit@example.com"
                        className="w-full px-3 py-2 bg-slate-950 border border-white/5 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs text-white placeholder-slate-600 font-medium transition-shadow focus:shadow-[0_0_8px_rgba(99,102,241,0.2)]"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between items-center">
                        <label className="text-xs font-semibold text-slate-400">Password</label>
                        {password && password.length < 6 && activeTab === "register" && (
                          <span className="text-[10px] text-amber-400 font-bold tracking-wide animate-pulse">Must be at least 6 characters</span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (e.target.value.length >= 6 && error && error.includes("Password must be at least 6")) {
                              setError(null);
                            }
                          }}
                          placeholder="••••••••"
                          className={`w-full pl-3 pr-9 py-2 bg-slate-950 border ${
                            password && password.length < 6 && activeTab === "register"
                              ? "border-amber-500/50 focus:ring-amber-500/50 focus:shadow-[0_0_8px_rgba(245,158,11,0.2)]"
                              : "border-white/5 focus:ring-indigo-500/50 focus:shadow-[0_0_8px_rgba(99,102,241,0.2)]"
                          } rounded-lg focus:outline-none focus:ring-1 text-xs text-white placeholder-slate-600 font-medium transition-all`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      type="submit"
                      disabled={loading}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-lg text-xs transition-all flex items-center justify-center gap-1.5 mt-2 cursor-pointer shadow-md hover:shadow-indigo-500/10"
                    >
                      {loading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : activeTab === "register" ? (
                        <>
                          <span>Start Diagnostic Evaluation</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          <span>Sign In to Dashboard</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </motion.button>

                    <div className="relative flex py-1 items-center">
                      <div className="flex-grow border-t border-white/5"></div>
                      <span className="flex-shrink mx-3 text-[9px] text-slate-500 font-bold uppercase tracking-wider">or</span>
                      <div className="flex-grow border-t border-white/5"></div>
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={loading}
                      className="w-full bg-slate-900 hover:bg-slate-850 text-white border border-white/10 font-bold py-2.5 px-4 rounded-lg text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Continue with Google</span>
                    </motion.button>
                  </motion.form>
                ) : (
                  <motion.div
                    key="guest"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.15 }}
                    className="space-y-5 py-2 text-center"
                  >
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-white uppercase tracking-wider">Try Guest Session</h3>
                      <p className="text-xs text-slate-400">
                        Start immediately with no account creation. Your progress is saved locally in your browser.
                      </p>
                    </div>

                    <div className="p-4 bg-slate-950 border border-white/5 rounded-xl flex items-start gap-3 text-left">
                      <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-white mb-0.5">Local Storage Only</h4>
                        <p className="text-[11px] text-slate-400 leading-normal">
                          All progress is written to your browser's persistent key-value store. You can link this to an email later.
                        </p>
                      </div>
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      type="button"
                      onClick={handleGuestStart}
                      disabled={loading}
                      className="w-full bg-slate-800 hover:bg-slate-700 text-white border border-white/10 font-bold py-2.5 px-4 rounded-lg text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {loading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <>
                          <span>Launch Guest Sandbox</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </motion.button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
        </div>

        {/* Section 2: How It Works Roadmap with subtle entry scroll animations */}
        <div id="how-it-works" className="space-y-10 pt-10">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1 bg-slate-900 border border-white/5 text-slate-400 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
              <CheckCircle2 className="w-3 h-3 text-indigo-400" />
              <span>Process Flow</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              An 8-Week Path to Placement
            </h2>
            <p className="text-slate-400 text-xs md:text-sm max-w-lg mx-auto">
              Our structured approach combines straightforward diagnostic assessments with personalized weekly routines.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <motion.div 
              whileHover={{ y: -4, borderColor: "rgba(99, 102, 241, 0.2)" }}
              className="p-5.5 bg-slate-900/30 border border-white/5 rounded-xl relative space-y-3 text-left transition-all"
            >
              <div className="absolute top-4 right-4 text-2xl font-bold text-slate-800">01</div>
              <div className="w-9 h-9 bg-slate-950 border border-white/10 rounded-lg flex items-center justify-center text-indigo-400">
                <BrainCircuit className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">1. Core Diagnostics</h3>
                <p className="text-slate-400 text-xs leading-relaxed">
                  Upload your CV. Complete our simple multi-choice assessment to establish your starting readiness index.
                </p>
              </div>
            </motion.div>

            <motion.div 
              whileHover={{ y: -4, borderColor: "rgba(99, 102, 241, 0.2)" }}
              className="p-5.5 bg-slate-900/30 border border-white/5 rounded-xl relative space-y-3 text-left transition-all"
            >
              <div className="absolute top-4 right-4 text-2xl font-bold text-slate-800">02</div>
              <div className="w-9 h-9 bg-slate-950 border border-white/10 rounded-lg flex items-center justify-center text-indigo-400">
                <Clock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">2. Daily 15-Min Sprints</h3>
                <p className="text-slate-400 text-xs leading-relaxed">
                  Solve exercises dynamically served to target specific knowledge areas. Build and maintain a daily practice streak.
                </p>
              </div>
            </motion.div>

            <motion.div 
              whileHover={{ y: -4, borderColor: "rgba(99, 102, 241, 0.2)" }}
              className="p-5.5 bg-slate-900/30 border border-white/5 rounded-xl relative space-y-3 text-left transition-all"
            >
              <div className="absolute top-4 right-4 text-2xl font-bold text-slate-800">03</div>
              <div className="w-9 h-9 bg-slate-950 border border-white/10 rounded-lg flex items-center justify-center text-indigo-400">
                <Award className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">3. Evaluate Progress</h3>
                <p className="text-slate-400 text-xs leading-relaxed">
                  Validate your preparation indicators in an interactive, simple review terminal and access tailored placement referrals.
                </p>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Section 4: Premium FAQ Section */}
        <div id="faq" className="space-y-6 max-w-3xl mx-auto pt-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-extrabold text-white tracking-tight">Frequently Asked Questions</h2>
            <p className="text-slate-400 text-xs">
              Simple and direct answers about KyNova's evaluation mechanics.
            </p>
          </div>

          <div className="space-y-3 text-left">
            {faqData.map((faq, i) => (
              <div 
                key={i} 
                className="bg-slate-900/20 border border-white/5 rounded-xl overflow-hidden hover:border-white/10 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                  className="w-full p-4.5 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <span className="text-[9px] uppercase font-bold text-indigo-400 font-mono tracking-wider block mb-0.5">{faq.qSub}</span>
                    <span className="text-sm font-bold text-white leading-snug">{faq.q}</span>
                  </div>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-150 shrink-0 ${
                    expandedFaq === i ? "rotate-180" : ""
                  }`} />
                </button>
                <AnimatePresence initial={false}>
                  {expandedFaq === i && (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: "auto" }}
                      exit={{ height: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <div className="p-4.5 pt-0 text-xs text-slate-400 leading-relaxed border-t border-white/5 bg-slate-950/10">
                        {faq.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>

      </main>

      {/* Clean high-contrast minimalist footer */}
      <footer className="relative z-10 border-t border-white/5 bg-slate-950/80 py-10 px-6 text-slate-500 text-xs">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-slate-900 border border-white/10 rounded-lg flex items-center justify-center text-white">
              <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                <line x1="4" y1="22" x2="4" y2="15" />
              </svg>
            </div>
            <span className="text-sm font-bold text-white tracking-tight">KyNova</span>
          </div>
          <p>© 2026 KyNova. A straightforward preparation experience.</p>
          <div className="flex gap-4 text-slate-400">
            <span className="hover:text-white cursor-pointer transition-colors">Terms</span>
            <span className="hover:text-white cursor-pointer transition-colors">Privacy</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
