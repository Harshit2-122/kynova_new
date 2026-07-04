import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { auth, db } from "./lib/firebase";
import { signInAnonymously, onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, writeBatch } from "firebase/firestore";
import { Onboarding } from "./components/Onboarding";
import { Landing } from "./components/Landing";
import { MriResults } from "./components/MriResults";
import { DailyHub } from "./components/DailyHub";
import { AiMentor } from "./components/AiMentor";
import { ReMriReport } from "./components/ReMriReport";
import { MriMarketFeed } from "./components/MriMarketFeed";
import { UserProfile, DayTask } from "./types";
import { Bot, Sparkles, Calendar, MessageSquare, Award, Flame, LogOut, Loader2, TrendingUp } from "lucide-react";

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roadmapDays, setRoadmapDays] = useState<DayTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"today" | "mentor" | "remri" | "market">("today");
  const [showDiagnosticResult, setShowDiagnosticResult] = useState(false);
  const [temporaryAnalysis, setTemporaryAnalysis] = useState<any | null>(null);
  const [marketNotification, setMarketNotification] = useState<string | null>(null);
  const [showLanding, setShowLanding] = useState(true);
  const [landingTab, setLandingTab] = useState<"register" | "login" | "guest">("register");

  const isGuest = !user || user.uid === "local-user" || user.isAnonymous || profile?.uid === "local-user";

  const clearGuestState = () => {
    setProfile(null);
    setRoadmapDays([]);
    setTemporaryAnalysis(null);
    setShowDiagnosticResult(false);
    
    localStorage.removeItem("pf_profile_local");
    localStorage.removeItem("pf_days_local");
    localStorage.removeItem("pf_profile_local-user");
    localStorage.removeItem("pf_days_local-user");
    
    // Clear all localStorage keys associated with local-user or anonymous uid
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith("pf_profile_") || key.startsWith("pf_days_"))) {
          const keyUid = key.replace("pf_profile_", "").replace("pf_days_", "");
          if (keyUid === "local-user" || (user && keyUid === user.uid)) {
            keysToRemove.push(key);
          }
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch (e) {
      console.warn("Error purging localStorage keys:", e);
    }

    if (user?.isAnonymous) {
      auth.signOut().catch(console.warn);
    }
  };

  // Load initial local data instantly to make the startup screen load in 0ms!
  useEffect(() => {
    try {
      let foundProfileData = null;
      let foundDaysData = null;
      const keysToRemove: string[] = [];
      
      // Look for the last used user profile in localStorage
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith("pf_profile_")) {
          const rawProfile = localStorage.getItem(key);
          if (rawProfile) {
            const parsed = JSON.parse(rawProfile);
            // If the user profile is a guest (uid is local-user, or they are anonymous)
            // we should NOT load it! In fact, we should remove it.
            if (parsed.uid === "local-user" || parsed.isAnonymous) {
              keysToRemove.push(key);
              const keyUid = key.replace("pf_profile_", "");
              keysToRemove.push(`pf_days_${keyUid}`);
              continue;
            }
            foundProfileData = parsed;
            const uid = key.replace("pf_profile_", "");
            const rawDays = localStorage.getItem(`pf_days_${uid}`);
            if (rawDays) {
              foundDaysData = JSON.parse(rawDays);
            }
            break;
          }
        }
      }

      // If nothing found by prefix, check default "local"
      const rawLocalProfile = localStorage.getItem("pf_profile_local");
      if (rawLocalProfile) {
        keysToRemove.push("pf_profile_local");
        keysToRemove.push("pf_days_local");
      }
      
      // Also check pf_profile_local-user
      const rawLocalUser = localStorage.getItem("pf_profile_local-user");
      if (rawLocalUser) {
        keysToRemove.push("pf_profile_local-user");
        keysToRemove.push("pf_days_local-user");
      }

      // Execute guest data purges
      keysToRemove.forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch (err) {}
      });

      if (foundProfileData) {
        setProfile(foundProfileData);
        if (foundDaysData) {
          setRoadmapDays(foundDaysData);
        }
        
        if (foundProfileData.onboarded) {
          setShowLanding(false);
          setShowDiagnosticResult(false);
        } else if (foundProfileData.hireabilityScore) {
          setShowDiagnosticResult(true);
          setShowLanding(false);
        } else {
          setShowLanding(true);
          setShowDiagnosticResult(false);
        }
        // Set loading to false initially so they see the dashboard instantly
        setLoading(false);
      }
    } catch (e) {
      console.warn("Instant cached startup load failed:", e);
    }
  }, []);

  useEffect(() => {
    if (marketNotification) {
      const timer = setTimeout(() => {
        setMarketNotification(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [marketNotification]);

  // Authenticate user anonymously to guarantee zero-friction data persistence
  useEffect(() => {
    let active = true;
    
    // Safety timeout: If Firebase auth hangs/blocks, fall back to Local Storage offline mode after 2 seconds
    const timeoutId = setTimeout(() => {
      if (active && loading && !user) {
        console.warn("Database initialization timed out. Activating Local Storage offline mode.");
        const fallbackUser = { uid: "local-user" } as FirebaseUser;
        setUser(fallbackUser);
        loadUserData("local-user");
      }
    }, 2000);

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!active) return;
      if (currentUser) {
        clearTimeout(timeoutId);
        setUser(currentUser);
        await loadUserData(currentUser.uid);
      } else {
        try {
          await signInAnonymously(auth);
          clearTimeout(timeoutId);
        } catch (error) {
          console.warn("Anonymous authentication failed. Activating Local Storage offline mode:", error);
          clearTimeout(timeoutId);
          const fallbackUser = { uid: "local-user" } as FirebaseUser;
          setUser(fallbackUser);
          await loadUserData("local-user");
        }
      }
    });

    return () => {
      active = false;
      clearTimeout(timeoutId);
      unsubscribe();
    };
  }, []);

  const loadUserData = async (uid: string) => {
    try {
      // Only trigger full screen loading state if profile is not already populated from cache
      if (!profile) {
        setLoading(true);
      }
      
      if (uid === "local-user") {
        const localProfile = localStorage.getItem("pf_profile_local-user") || localStorage.getItem("pf_profile_local");
        const localDays = localStorage.getItem("pf_days_local-user") || localStorage.getItem("pf_days_local");
        if (localProfile) {
          const parsed = JSON.parse(localProfile);
          setProfile(parsed);
          // Local guests should view their report if they completed the diagnostic scan but not yet onboarded
          if (parsed.onboarded) {
            setShowLanding(false);
            setShowDiagnosticResult(false);
          } else if (parsed.hireabilityScore) {
            setShowDiagnosticResult(true);
            setShowLanding(false);
          } else {
            setShowLanding(true);
            setShowDiagnosticResult(false);
          }
        }
        if (localDays) {
          setRoadmapDays(JSON.parse(localDays));
        }
        return;
      }

      const userDocRef = doc(db, "users", uid);
      const userDocSnap = await getDoc(userDocRef);

      if (userDocSnap.exists()) {
        const userData = userDocSnap.data() as UserProfile;
        setProfile(userData);
        if (userData.onboarded) {
          setShowLanding(false);
          setShowDiagnosticResult(false);
        } else if (userData.hireabilityScore) {
          setShowDiagnosticResult(true);
          setShowLanding(false);
        } else {
          setShowLanding(false);
          setShowDiagnosticResult(false);
        }

        // Fetch subcollection days (Roadmap)
        const daysCollectionRef = collection(db, "users", uid, "days");
        const daysSnap = await getDocs(daysCollectionRef);
        const daysList: DayTask[] = [];

        daysSnap.forEach((docSnap) => {
          daysList.push(docSnap.data() as DayTask);
        });

        // Sort days by day number
        daysList.sort((a, b) => a.dayNumber - b.dayNumber);
        setRoadmapDays(daysList);

        // Update local backup if not guest
        if (uid !== "local-user" && !auth.currentUser?.isAnonymous) {
          localStorage.setItem(`pf_profile_${uid}`, JSON.stringify(userData));
          localStorage.setItem(`pf_days_${uid}`, JSON.stringify(daysList));
        }
      } else {
        // Fallback to local storage if document not found in Firestore
        const localProfile = localStorage.getItem(`pf_profile_${uid}`);
        const localDays = localStorage.getItem(`pf_days_${uid}`);
        if (localProfile) {
          const parsed = JSON.parse(localProfile);
          setProfile(parsed);
          if (parsed.onboarded) {
            setShowLanding(false);
            setShowDiagnosticResult(false);
          } else if (parsed.hireabilityScore) {
            setShowDiagnosticResult(true);
            setShowLanding(false);
          } else {
            setShowLanding(true);
            setShowDiagnosticResult(false);
          }
        }
        if (localDays) setRoadmapDays(JSON.parse(localDays));
      }
    } catch (error) {
      console.warn("Error loading user data from Firestore. Checking Local Storage:", error);
      const localProfile = localStorage.getItem(`pf_profile_${uid}`);
      const localDays = localStorage.getItem(`pf_days_${uid}`);
      if (localProfile) {
        const parsed = JSON.parse(localProfile);
        setProfile(parsed);
        if (parsed.onboarded) {
          setShowLanding(false);
          setShowDiagnosticResult(false);
        } else if (parsed.hireabilityScore) {
          setShowDiagnosticResult(true);
          setShowLanding(false);
        } else {
          setShowLanding(true);
          setShowDiagnosticResult(false);
        }
      }
      if (localDays) setRoadmapDays(JSON.parse(localDays));
    } finally {
      setLoading(false);
    }
  };

  const handleDiagnosticComplete = async (onboardingData: { profile: any; analysis: any }) => {
    setLoading(true);
    const { profile: formProfile, analysis } = onboardingData;

    // Use current user or fallback to local user
    let activeUser = user;
    if (!activeUser) {
      activeUser = { uid: "local-user" } as FirebaseUser;
      setUser(activeUser);
    }
    const uid = activeUser.uid;

    try {
      const userProfile: UserProfile = {
        uid: uid,
        name: formProfile.name,
        email: formProfile.email || "",
        college: formProfile.college || "",
        cgpa: formProfile.cgpa || undefined,
        gradYear: formProfile.gradYear || undefined,
        targetRole: formProfile.targetRole,
        isAbsoluteBeginner: formProfile.isAbsoluteBeginner,
        hireabilityScore: analysis.hireabilityScore,
        radarScores: {
          dsa: analysis.radarScores.dsa,
          business: analysis.radarScores.business,
          communication: analysis.radarScores.communication,
          resume: analysis.radarScores.resume,
        },
        companyMatches: analysis.companyMatches,
        skillGaps: analysis.skillGaps.map((g: any) => ({ ...g, completed: false })),
        streak: 1,
        xp: 100, // Onboarding baseline award
        onboarded: false, // Will mark as true once they start the journey
        currentWeek: 1,
        currentDay: 1,
        lastActiveDate: new Date().toISOString().split("T")[0],
        missedDaysCount: 0,
      };

      // Store in temporary state to present Placement MRI analysis before starting roadmap
      setTemporaryAnalysis(userProfile);
      setProfile(userProfile);

      // Map generated weeks & days from analysis
      const daysList: DayTask[] = [];
      analysis.weeks.forEach((week: any) => {
        week.days.forEach((day: any) => {
          const dayTask: DayTask = {
            dayNumber: day.dayNumber,
            weekNumber: week.weekNumber,
            title: day.title,
            description: day.description,
            completed: false,
          };
          daysList.push(dayTask);
        });
      });

      // Save to Firestore if database is accessible and not in guest mode
      if (uid !== "local-user" && !auth.currentUser?.isAnonymous) {
        try {
          const batch = writeBatch(db);
          daysList.forEach((dayTask) => {
            const dayDocRef = doc(db, "users", uid, "days", `day_${dayTask.dayNumber}`);
            batch.set(dayDocRef, dayTask);
          });
          const userDocRef = doc(db, "users", uid);
          batch.set(userDocRef, userProfile);
          await batch.commit();
        } catch (firestoreError) {
          console.warn("Firestore save failed, proceeding with local persistence:", firestoreError);
        }
      }

      // Save to Local Storage as safe backup if not guest
      if (uid !== "local-user" && !auth.currentUser?.isAnonymous) {
        localStorage.setItem(`pf_profile_${uid}`, JSON.stringify(userProfile));
        localStorage.setItem(`pf_days_${uid}`, JSON.stringify(daysList));
      }

      // Sort days and save to state
      daysList.sort((a, b) => a.dayNumber - b.dayNumber);
      setRoadmapDays(daysList);
      setShowDiagnosticResult(true);
    } catch (error) {
      console.error("Error committing onboarding diagnostic data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleStartJourney = async () => {
    if (isGuest) {
      handleSignInRedirect();
      return;
    }

    let activeUser = user || ({ uid: "local-user" } as FirebaseUser);
    if (!user) setUser(activeUser);
    const uid = activeUser.uid;

    if (!profile) return;
    setLoading(true);

    try {
      if (uid !== "local-user") {
        try {
          const userDocRef = doc(db, "users", uid);
          await updateDoc(userDocRef, { onboarded: true });
        } catch (firestoreError) {
          console.warn("Firestore start journey update failed, writing locally:", firestoreError);
        }
      }

      const updatedProfile = { ...profile, onboarded: true };
      setProfile(updatedProfile);
      localStorage.setItem(`pf_profile_${uid}`, JSON.stringify(updatedProfile));

      setShowDiagnosticResult(false);
      setTemporaryAnalysis(null);
      setActiveTab("today");
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (updatedFields: Partial<UserProfile>) => {
    let activeUser = user || ({ uid: "local-user" } as FirebaseUser);
    const uid = activeUser.uid;

    if (!profile) return;
    try {
      if (uid !== "local-user") {
        try {
          const userDocRef = doc(db, "users", uid);
          await updateDoc(userDocRef, updatedFields);
        } catch (firestoreError) {
          console.warn("Firestore update profile failed, writing locally:", firestoreError);
        }
      }
      const updatedProfile = { ...profile, ...updatedFields };
      setProfile(updatedProfile);
      if (uid !== "local-user" && !auth.currentUser?.isAnonymous) {
        localStorage.setItem(`pf_profile_${uid}`, JSON.stringify(updatedProfile));
      }
    } catch (err) {
      console.error("Error updating profile:", err);
    }
  };

  const handleUpdateDay = async (dayNumber: number, updatedFields: Partial<DayTask>) => {
    let activeUser = user || ({ uid: "local-user" } as FirebaseUser);
    const uid = activeUser.uid;

    try {
      if (uid !== "local-user") {
        try {
          const dayDocRef = doc(db, "users", uid, "days", `day_${dayNumber}`);
          await updateDoc(dayDocRef, updatedFields);
        } catch (firestoreError) {
          console.warn("Firestore update day progress failed, writing locally:", firestoreError);
        }
      }

      const updatedDays = roadmapDays.map((d) =>
        d.dayNumber === dayNumber ? { ...d, ...updatedFields } : d
      );
      setRoadmapDays(updatedDays);
      if (uid !== "local-user" && !auth.currentUser?.isAnonymous) {
        localStorage.setItem(`pf_days_${uid}`, JSON.stringify(updatedDays));
      }
    } catch (err) {
      console.error("Error updating day progress:", err);
    }
  };

  const handleRetakeBaseline = async () => {
    let activeUser = user || ({ uid: "local-user" } as FirebaseUser);
    const uid = activeUser.uid;

    setLoading(true);
    try {
      // Clear profile and state
      setProfile(null);
      setRoadmapDays([]);
      setShowDiagnosticResult(false);
      setTemporaryAnalysis(null);
      setShowLanding(true);

      // Remove local storage backup
      localStorage.removeItem(`pf_profile_${uid}`);
      localStorage.removeItem(`pf_days_${uid}`);

      if (uid !== "local-user") {
        try {
          const userDocRef = doc(db, "users", uid);
          await setDoc(userDocRef, {});
        } catch (firestoreError) {
          console.warn("Firestore clear user data failed:", firestoreError);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSignInRedirect = () => {
    if (isGuest) {
      clearGuestState();
    }
    setLandingTab("register");
    setShowLanding(true);
    setShowDiagnosticResult(false);
  };

  const handleAuthSuccess = async (uid: string, customName?: string, customEmail?: string) => {
    setLoading(true);
    try {
      if (uid === "local-user") {
        const localProfile = localStorage.getItem("pf_profile_local-user") || localStorage.getItem("pf_profile_local");
        if (localProfile) {
          const parsed = JSON.parse(localProfile);
          setProfile(parsed);
          if (parsed.onboarded) {
            setShowLanding(false);
            setShowDiagnosticResult(false);
          } else if (parsed.hireabilityScore) {
            setShowDiagnosticResult(true);
            setShowLanding(false);
          } else {
            setShowLanding(false);
            setShowDiagnosticResult(false);
          }
        } else {
          const newProfile: Partial<UserProfile> = {
            uid,
            name: customName || "Local Student",
            email: customEmail || "sandbox@kynova.app",
            onboarded: false,
            streak: 0,
            xp: 0,
          };
          setProfile(newProfile as UserProfile);
          // Do not write Guest profiles to localStorage
          setShowLanding(false);
          setShowDiagnosticResult(false);
        }
        return;
      }

      // Check if we have an existing local guest profile with a diagnostic scan to migrate
      const localProfileStr = localStorage.getItem("pf_profile_local") || localStorage.getItem("pf_profile_local-user");
      const localDaysStr = localStorage.getItem("pf_days_local") || localStorage.getItem("pf_days_local-user");
      
      let migratedProfile: UserProfile | null = null;
      let migratedDays: DayTask[] = [];
      
      if (localProfileStr) {
        try {
          const parsedLocal = JSON.parse(localProfileStr);
          if (parsedLocal && parsedLocal.hireabilityScore) {
            migratedProfile = {
              ...parsedLocal,
              uid, // Update to the new Firebase UID
              email: customEmail || parsedLocal.email || "",
              name: customName || parsedLocal.name || "Student",
            };
            if (localDaysStr) {
              migratedDays = JSON.parse(localDaysStr);
            }
          }
        } catch (e) {
          console.warn("Error parsing local guest profile for migration:", e);
        }
      }

      if (customName && customEmail) {
        // Registration flow: write standard initial placeholder or migrated profile
        const userDocRef = doc(db, "users", uid);
        let finalProfile: UserProfile;
        
        if (migratedProfile) {
          finalProfile = migratedProfile;
          // Clean up local guest keys since we migrated
          localStorage.removeItem("pf_profile_local");
          localStorage.removeItem("pf_profile_local-user");
          localStorage.removeItem("pf_days_local");
          localStorage.removeItem("pf_days_local-user");
        } else {
          finalProfile = {
            uid,
            name: customName,
            email: customEmail,
            onboarded: false,
            streak: 0,
            xp: 0,
          } as UserProfile;
        }

        // Save to Firestore
        await setDoc(userDocRef, finalProfile);
        
        // Save days if migrated
        if (migratedDays.length > 0) {
          const batch = writeBatch(db);
          migratedDays.forEach((dayTask) => {
            const dayDocRef = doc(db, "users", uid, "days", `day_${dayTask.dayNumber}`);
            batch.set(dayDocRef, dayTask);
          });
          await batch.commit();
        }

        setProfile(finalProfile);
        localStorage.setItem(`pf_profile_${uid}`, JSON.stringify(finalProfile));
        if (migratedDays.length > 0) {
          setRoadmapDays(migratedDays);
          localStorage.setItem(`pf_days_${uid}`, JSON.stringify(migratedDays));
        }

        if (finalProfile.onboarded) {
          setShowLanding(false);
          setShowDiagnosticResult(false);
        } else if (finalProfile.hireabilityScore) {
          setShowDiagnosticResult(true);
          setShowLanding(false);
        } else {
          setShowLanding(false);
          setShowDiagnosticResult(false);
        }
      } else {
        // Sign-in flow: check if user already exists in DB
        const userDocRef = doc(db, "users", uid);
        const userDocSnap = await getDoc(userDocRef);
        
        if (userDocSnap.exists()) {
          // Existing user exists in DB, load them
          await loadUserData(uid);
        } else if (migratedProfile) {
          // First time sign-in with Google and we have a guest report to migrate
          const finalProfile = migratedProfile;
          localStorage.removeItem("pf_profile_local");
          localStorage.removeItem("pf_profile_local-user");
          localStorage.removeItem("pf_days_local");
          localStorage.removeItem("pf_days_local-user");

          await setDoc(userDocRef, finalProfile);
          
          if (migratedDays.length > 0) {
            const batch = writeBatch(db);
            migratedDays.forEach((dayTask) => {
              const dayDocRef = doc(db, "users", uid, "days", `day_${dayTask.dayNumber}`);
              batch.set(dayDocRef, dayTask);
            });
            await batch.commit();
          }

          setProfile(finalProfile);
          localStorage.setItem(`pf_profile_${uid}`, JSON.stringify(finalProfile));
          if (migratedDays.length > 0) {
            setRoadmapDays(migratedDays);
            localStorage.setItem(`pf_days_${uid}`, JSON.stringify(migratedDays));
          }

          if (finalProfile.onboarded) {
            setShowLanding(false);
            setShowDiagnosticResult(false);
          } else if (finalProfile.hireabilityScore) {
            setShowDiagnosticResult(true);
            setShowLanding(false);
          } else {
            setShowLanding(false);
            setShowDiagnosticResult(false);
          }
        } else {
          // Sign-in flow with Google first time with no local guest report
          const userAuth = auth.currentUser;
          const finalProfile = {
            uid,
            name: userAuth?.displayName || "Student",
            email: userAuth?.email || "",
            onboarded: false,
            streak: 0,
            xp: 0,
          } as UserProfile;

          await setDoc(userDocRef, finalProfile);
          setProfile(finalProfile);
          localStorage.setItem(`pf_profile_${uid}`, JSON.stringify(finalProfile));
          setShowLanding(false);
          setShowDiagnosticResult(false);
        }
      }
    } catch (error) {
      console.warn("Auth success state sync failed:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await auth.signOut();
      setProfile(null);
      setRoadmapDays([]);
      setShowLanding(true);
      setShowDiagnosticResult(false);
      setTemporaryAnalysis(null);

      // Clean up local user profiles
      localStorage.removeItem("pf_profile_local");
      localStorage.removeItem("pf_days_local");
    } catch (err) {
      console.error("Error signing out:", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center relative overflow-hidden font-sans">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/15 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-600/15 rounded-full blur-[150px] pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center">
          <Loader2 className="w-10 h-10 text-blue-400 animate-spin mb-4" />
          <span className="text-sm text-slate-300 font-bold tracking-wide">Synchronizing with KyNova secure database...</span>
        </div>
      </div>
    );
  }

  if (showLanding) {
    return (
      <Landing
        onContinueAsGuest={() => {
          setShowLanding(false);
          setShowDiagnosticResult(false);
        }}
        onAuthSuccess={handleAuthSuccess}
        hasActiveSession={!!profile}
        isGuestActive={isGuest && !!profile?.hireabilityScore}
        onReturnToDashboard={() => {
          if (profile?.onboarded) {
            setShowLanding(false);
            setShowDiagnosticResult(false);
          } else if (profile?.hireabilityScore) {
            setShowDiagnosticResult(true);
            setShowLanding(false);
          } else {
            setShowLanding(false);
            setShowDiagnosticResult(false);
          }
        }}
        initialTab={landingTab}
      />
    );
  }

  // Phase 1: Not onboarded yet
  if (!profile || (!profile.onboarded && !showDiagnosticResult)) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col relative overflow-hidden font-sans">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-600/10 rounded-full blur-[150px] pointer-events-none" />
        
        {/* Navigation Bar */}
        <header className="bg-white/5 backdrop-blur-xl border-b border-white/10 py-4 px-6 sticky top-0 z-40 shadow-lg relative">
          <div className="max-w-7xl mx-auto flex justify-between items-center">
            <div 
              onClick={() => {
                if (isGuest) {
                  clearGuestState();
                }
                setShowLanding(true);
              }}
              className="flex items-center gap-2.5 cursor-pointer hover:opacity-85 select-none transition-all"
              title="Go to Home"
            >
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                <Bot className="w-5.5 h-5.5" />
              </div>
              <div>
                <span className="text-base font-extrabold text-white tracking-tight">KyNova</span>
                <span className="text-[9px] block uppercase font-bold text-slate-400 leading-none">AI Coach</span>
              </div>
            </div>
            {profile && profile.email && (
              <button
                onClick={isGuest ? () => { clearGuestState(); setShowLanding(true); } : handleLogout}
                className="text-xs text-slate-400 hover:text-red-400 font-bold px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Cancel / Logout</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-grow relative z-10">
          <Onboarding 
            onDiagnosticComplete={handleDiagnosticComplete} 
            prefilledName={profile?.name}
            prefilledEmail={profile?.email}
          />
        </main>
      </div>
    );
  }

  // Phase 2: Diagnostic MRI Scanner Complete (MriResults presentation)
  if (showDiagnosticResult && profile) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col relative overflow-hidden font-sans">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-600/10 rounded-full blur-[150px] pointer-events-none" />
        
        <header className="bg-white/5 backdrop-blur-xl border-b border-white/10 py-4 px-6 sticky top-0 z-40 shadow-lg relative">
          <div className="max-w-7xl mx-auto flex justify-between items-center">
            <div 
              onClick={() => {
                if (isGuest) {
                  clearGuestState();
                }
                setShowLanding(true);
              }}
              className="flex items-center gap-2.5 cursor-pointer hover:opacity-85 select-none transition-all"
              title="Go to Home"
            >
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                <Bot className="w-5.5 h-5.5" />
              </div>
              <div>
                <span className="text-base font-extrabold text-white tracking-tight">KyNova</span>
                <span className="text-[9px] block uppercase font-bold text-slate-400 leading-none">AI Coach</span>
              </div>
            </div>
            <button
              onClick={isGuest ? handleSignInRedirect : handleLogout}
              className="text-xs text-slate-400 hover:text-indigo-400 font-bold px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isGuest ? "Sign Up / Login" : "Logout"}</span>
            </button>
          </div>
        </header>

        <main className="flex-grow relative z-10">
          <MriResults
            profile={{
              name: profile.name,
              college: profile.college,
              cgpa: profile.cgpa,
              gradYear: profile.gradYear,
              targetRole: profile.targetRole,
              uid: profile.uid,
            }}
            analysis={{
              hireabilityScore: profile.hireabilityScore,
              radarScores: profile.radarScores,
              companyMatches: profile.companyMatches,
              skillGaps: profile.skillGaps,
            }}
            onStartJourney={handleStartJourney}
            onSignUpRedirect={handleSignInRedirect}
            isGuest={isGuest}
          />
        </main>
      </div>
    );
  }

  // Phase 3: Active Coaching Journey Main Dashboard (Today Hub, Mentor Chat, Re-MRI Report tabs)
  if (isGuest) {
    return (
      <Landing
        onContinueAsGuest={() => {
          setShowLanding(false);
          setShowDiagnosticResult(false);
        }}
        onAuthSuccess={handleAuthSuccess}
        hasActiveSession={!!profile}
        isGuestActive={isGuest && !!profile?.hireabilityScore}
        onReturnToDashboard={() => {
          if (profile?.onboarded) {
            setShowLanding(false);
            setShowDiagnosticResult(false);
          } else if (profile?.hireabilityScore) {
            setShowDiagnosticResult(true);
            setShowLanding(false);
          } else {
            setShowLanding(false);
            setShowDiagnosticResult(false);
          }
        }}
        initialTab={landingTab}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col relative overflow-hidden font-sans">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-600/10 rounded-full blur-[150px] pointer-events-none" />
      
      {/* Dynamic Header */}
      <header className="bg-white/5 backdrop-blur-xl border-b border-white/10 sticky top-0 z-40 shadow-lg relative z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div 
            onClick={() => setShowLanding(true)}
            className="flex items-center gap-2.5 cursor-pointer hover:opacity-85 select-none transition-all"
            title="Go to Home"
          >
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
              <Bot className="w-5.5 h-5.5" />
            </div>
            <div>
              <span className="text-base font-extrabold text-white tracking-tight">KyNova</span>
              <span className="text-[9px] block uppercase font-bold text-slate-400 leading-none">AI Career Coach</span>
            </div>
          </div>

          {/* Core Applet Navigation tabs */}
          <nav className="flex bg-white/5 backdrop-blur-md border border-white/5 p-1.5 rounded-2xl">
            <button
              onClick={() => setActiveTab("today")}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "today" 
                  ? "bg-white/10 text-white shadow-lg border border-white/10 font-extrabold" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <Calendar className="w-4 h-4 text-blue-400" />
              Daily Hub
            </button>

            <button
              onClick={() => setActiveTab("mentor")}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "mentor" 
                  ? "bg-white/10 text-white shadow-lg border border-white/10 font-extrabold" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <MessageSquare className="w-4 h-4 text-purple-400" />
              AI Mentor
            </button>

            <button
              onClick={() => setActiveTab("remri")}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "remri" 
                  ? "bg-white/10 text-white shadow-lg border border-white/10 font-extrabold" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <Award className="w-4 h-4 text-emerald-400" />
              Re-MRI Report
            </button>

            <button
              onClick={() => setActiveTab("market")}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "market" 
                  ? "bg-white/10 text-white shadow-lg border border-white/10 font-extrabold" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <TrendingUp className="w-4 h-4 text-amber-400" />
              Market Feed
            </button>
          </nav>

          {/* Profile details & Logout action */}
          <div className="flex items-center gap-4">
            <div className="text-right hidden md:block">
              <span className="text-xs font-bold text-slate-100 flex items-center justify-end gap-1">
                {profile.name}
                {profile.isAbsoluteBeginner && <span className="text-xs animate-bounce">🌱</span>}
              </span>
              {profile.email && (
                <span className="text-[10px] text-slate-400 block tracking-tight mt-0.5">
                  {profile.email}
                </span>
              )}
              <div className="flex items-center justify-end gap-1.5 mt-1.5">
                <span className="text-[10px] text-blue-200 font-bold bg-blue-500/10 border border-blue-500/20 px-2.5 py-0.5 rounded-full inline-block">
                  {profile.targetRole}
                </span>
                {profile.isAbsoluteBeginner && (
                  <span className="text-[9px] text-emerald-300 font-black bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 rounded-full uppercase tracking-wider inline-block">
                    Beginner
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-slate-400 hover:text-red-400 transition-colors cursor-pointer flex items-center justify-center shadow-lg"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Primary Tab Outlet container */}
      <main className="flex-grow relative z-10">
        <AnimatePresence mode="wait">
          {activeTab === "today" && (
            <motion.div
              key="today"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
            >
              <DailyHub
                userProfile={profile}
                onUpdateProfile={handleUpdateProfile}
                onRetakeAssessment={handleRetakeBaseline}
                roadmapDays={roadmapDays}
                onUpdateDay={handleUpdateDay}
              />
            </motion.div>
          )}

          {activeTab === "mentor" && (
            <motion.div
              key="mentor"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
            >
              <AiMentor
                userProfile={profile}
                currentDayContent={roadmapDays.find((d) => d.dayNumber === profile.currentDay)}
              />
            </motion.div>
          )}

          {activeTab === "remri" && (
            <motion.div
              key="remri"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
            >
              <ReMriReport
                profile={{
                  name: profile.name,
                  college: profile.college,
                  cgpa: profile.cgpa,
                  gradYear: profile.gradYear,
                  targetRole: profile.targetRole,
                }}
                beforeAnalysis={{
                  hireabilityScore: profile.hireabilityScore,
                  radarScores: profile.radarScores,
                  companyMatches: profile.companyMatches,
                  skillGaps: profile.skillGaps,
                }}
                onRetakeBaseline={handleRetakeBaseline}
              />
            </motion.div>
          )}

          {activeTab === "market" && (
            <motion.div
              key="market"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
            >
              <MriMarketFeed
                targetRole={profile.targetRole}
                onNotify={(msg) => setMarketNotification(msg)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Floating Interactive Toast */}
      {marketNotification && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm p-4 bg-slate-900 border border-blue-400/30 text-white rounded-2xl shadow-2xl flex items-center gap-3 backdrop-blur-md shadow-blue-500/10">
          <div className="p-2 bg-blue-500/15 text-blue-400 rounded-xl">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] block uppercase font-bold text-blue-300">Market Intelligence</span>
            <span className="text-[11px] font-medium block leading-snug">{marketNotification}</span>
          </div>
        </div>
      )}
    </div>
  );
}
