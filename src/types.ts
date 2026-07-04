export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  college?: string;
  cgpa?: number;
  gradYear?: number;
  targetRole: string;
  isAbsoluteBeginner?: boolean;
  hireabilityScore: number;
  radarScores: {
    dsa: number;
    business: number;
    communication: number;
    resume: number;
  };
  companyMatches: string[];
  skillGaps: {
    skill: string;
    gap: string;
    fix: string;
    completed?: boolean;
  }[];
  streak: number;
  xp: number;
  onboarded: boolean;
  currentWeek: number;
  currentDay: number;
  lastActiveDate?: string;
  missedDaysCount?: number;
}

export interface DayTask {
  dayNumber: number;
  weekNumber: number;
  title: string;
  description: string;
  completed: boolean;
  readCompleted?: boolean;
  practice1Completed?: boolean;
  practice1Code?: string;
  practice2Completed?: boolean;
  practice2Code?: string;
  reflection?: string;
  reflectionCompleted?: boolean;
  concept?: string;
  examples?: string;
  practice1?: Challenge;
  practice2?: Challenge;
  why?: string;
  what?: string;
  how?: string;
  realWorldAnalogy?: string;
  workplaceExample?: string;
  practiceDesc?: string;
  whyItWorks?: string;
  hooks?: string[];
  estimatedTime?: string;
  studentLevel?: string;
  rating?: number;
}

export interface Challenge {
  type: "coding" | "bi";
  title: string;
  instruction: string;
  initialCode: string;
  solutionExplanation: string;
  testCases?: {
    input: string;
    expected: string;
  }[];
}

export interface ChatMessage {
  id: string;
  sender: "user" | "mentor";
  text: string;
  timestamp: number;
}
