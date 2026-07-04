import React from "react";
import { motion } from "motion/react";
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from "recharts";
import { Award, Briefcase, Zap, HelpCircle, CheckCircle, Flame, Target, ChevronRight, Lock } from "lucide-react";

interface MriResultsProps {
  profile: {
    name: string;
    college?: string;
    cgpa?: number;
    gradYear?: number;
    targetRole: string;
    isAbsoluteBeginner?: boolean;
    uid?: string;
  };
  analysis: {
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
    }[];
  };
  onStartJourney: () => void;
  onSignUpRedirect?: () => void;
  isGuest?: boolean;
}

export const MriResults: React.FC<MriResultsProps> = ({ profile, analysis, onStartJourney, onSignUpRedirect, isGuest = false }) => {
  const chartData = [
    { subject: "DSA / Coding", A: analysis.radarScores.dsa, fullMark: 100 },
    { subject: "Business / Case", A: analysis.radarScores.business, fullMark: 100 },
    { subject: "Communication", A: analysis.radarScores.communication, fullMark: 100 },
    { subject: "Resume Strength", A: analysis.radarScores.resume, fullMark: 100 },
  ];

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-emerald-300 bg-emerald-500/15 border-emerald-500/20";
    if (score >= 60) return "text-amber-300 bg-amber-500/15 border-amber-500/20";
    return "text-rose-300 bg-rose-500/15 border-rose-500/20";
  };

  const getProgressColor = (score: number) => {
    if (score >= 80) return "bg-emerald-500";
    if (score >= 60) return "bg-amber-500";
    return "bg-rose-500";
  };

  return (
    <div id="mri-results-container" className="max-w-6xl mx-auto px-4 py-8 relative z-10">
      {/* Title block */}
      <div className="text-center mb-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-500/10 border border-blue-500/20 text-blue-200 text-xs font-semibold rounded-full mb-4"
        >
          <Award className="w-3.5 h-3.5" />
          MRI Placement Diagnostic Report
        </motion.div>
        <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-2">
          Diagnostic Placement <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">MRI Report</span>
        </h1>
        <p className="text-slate-300 max-w-xl mx-auto text-sm">
          We analyzed your resume, background markers, and current target requirements. Here are your baseline diagnostic indexes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
        {/* Core Readiness Stats Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 md:p-8 flex flex-col justify-between"
        >
          <div>
            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <Zap className="w-5 h-5 text-blue-400" />
              Overall Readiness
            </h3>

            <div className="text-center py-6 mb-6 bg-white/5 rounded-2xl border border-white/10 relative overflow-hidden">
              <span className="text-sm font-semibold text-slate-400 block mb-1 uppercase tracking-wider">Hireability Score</span>
              <span className="text-6xl font-black text-blue-400 tracking-tight block">
                {analysis.hireabilityScore}<span className="text-2xl text-slate-500">/100</span>
              </span>

              {/* Status pill under score */}
              <div className="mt-4 inline-flex flex-col items-center gap-2">
                <span className={`px-4 py-1.5 text-xs font-bold rounded-full border ${getScoreColor(analysis.hireabilityScore)}`}>
                  {analysis.hireabilityScore >= 80 ? "Pre-Placement Ready" : analysis.hireabilityScore >= 60 ? "Nearing Readiness" : "Requires Intensive Coaching"}
                </span>
                {profile.isAbsoluteBeginner && (
                  <span className="mt-1 px-3 py-1 bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[10px] font-black rounded-full uppercase tracking-wider inline-flex items-center gap-1">
                    🌱 Complete Beginner Mode
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-300 mb-1">
                  <span>DSA Readiness</span>
                  <span>{analysis.radarScores.dsa}%</span>
                </div>
                <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                  <div className={`h-full ${getProgressColor(analysis.radarScores.dsa)}`} style={{ width: `${analysis.radarScores.dsa}%` }}></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-300 mb-1">
                  <span>Business Case / Product Domain</span>
                  <span>{analysis.radarScores.business}%</span>
                </div>
                <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                  <div className={`h-full ${getProgressColor(analysis.radarScores.business)}`} style={{ width: `${analysis.radarScores.business}%` }}></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-300 mb-1">
                  <span>Communication / Soft Skills</span>
                  <span>{analysis.radarScores.communication}%</span>
                </div>
                <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                  <div className={`h-full ${getProgressColor(analysis.radarScores.communication)}`} style={{ width: `${analysis.radarScores.communication}%` }}></div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/5 mt-6 text-slate-400 text-xs text-center flex items-center justify-center gap-1">
            <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
            Scores normalized based on top 10% candidate standards.
          </div>
        </motion.div>

        {/* Radar Chart Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 flex flex-col justify-between"
        >
          <div>
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Target className="w-5 h-5 text-blue-400" />
              Competency Radar
            </h3>
            <p className="text-slate-400 text-xs mb-4">
              Your multidimensional placement preparation health.
            </p>
          </div>

          <div className="w-full h-72 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={chartData}>
                <PolarGrid stroke="#ffffff15" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: "#cbd5e1", fontSize: 11, fontWeight: "600" }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: "#64748b", fontSize: 9 }} />
                <Radar
                  name="Baseline"
                  dataKey="A"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  fillOpacity={0.2}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="p-3 bg-blue-500/10 rounded-xl border border-blue-500/15 text-[11px] text-blue-200 text-center font-semibold mt-4">
            Target benchmark: Close the gaps to form an even outer diamond.
          </div>
        </motion.div>

        {/* Company Matches Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 md:p-8 flex flex-col justify-between"
        >
          <div>
            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-blue-400" />
              Target Company Matches
            </h3>
            <p className="text-slate-300 text-xs leading-relaxed mb-6">
              Based on your resume, experience points, college tier, and {profile.targetRole} profiles, we matched you with these tier-1 pipelines.
            </p>

            <div className="space-y-4">
              {analysis.companyMatches.map((company, index) => (
                <div
                  key={index}
                  className="flex items-center gap-4 p-4 bg-white/5 border border-white/10 rounded-2xl hover:border-blue-400/40 hover:bg-white/10 transition-all"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center font-bold text-blue-400 text-lg shadow-inner">
                    {company.charAt(0)}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">{company}</h4>
                    <span className="text-[10px] uppercase font-semibold tracking-wider text-slate-400">Match Potential: Tier A</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-xs text-amber-200 leading-relaxed font-medium">
            <strong>Coach Note:</strong> These pipeline matches are within reach once you resolve the critical skill gaps.
          </div>
        </motion.div>
      </div>

      {/* Actionable Skill Gaps Panel */}
      <motion.div
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.4 }}
        className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-8 mb-12"
      >
        <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2 border-b border-white/10 pb-4">
          <Flame className="w-5 h-5 text-amber-400 animate-pulse" />
          Critical Skill Gaps Identified
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {analysis.skillGaps.map((gap, index) => (
            <div key={index} className="flex flex-col justify-between p-6 bg-white/5 border border-white/10 rounded-2xl">
              <div>
                <span className="text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-500/20 px-2.5 py-1 rounded-full inline-block mb-3 font-semibold">
                  {gap.skill}
                </span>
                <p className="text-sm text-white leading-relaxed font-semibold mb-4">
                  {gap.gap}
                </p>
              </div>
              <div className="pt-4 border-t border-white/5 mt-4">
                <span className="text-[10px] uppercase font-bold tracking-wider text-blue-400 block mb-1">Actionable Fix</span>
                <p className="text-xs text-slate-300 italic leading-relaxed font-medium">
                  {gap.fix}
                </p>
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Call to action */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.5 }}
        className="text-center bg-blue-500/10 border border-blue-500/20 rounded-3xl p-8 md:p-12"
      >
        {isGuest ? (
          <div className="space-y-6">
            <div className="mx-auto w-16 h-16 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl flex items-center justify-center text-indigo-400 mb-2">
              <Lock className="w-8 h-8" />
            </div>
            
            <h3 className="text-2xl font-extrabold text-white mb-3">8-Week Coaching Curriculum Locked</h3>
            
            <p className="text-slate-300 max-w-xl mx-auto text-sm leading-relaxed">
              Your Placement MRI Report has been generated successfully. However, the comprehensive 8-week customized curriculum, AI mock interviews, progress tracking, and direct mentor chats are reserved for registered students.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto text-left py-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 bg-white/5 border border-white/5 p-2.5 rounded-xl">
                <CheckCircle className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>Full 8-Week Daily Plan</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 bg-white/5 border border-white/5 p-2.5 rounded-xl">
                <CheckCircle className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>AI Mentor Chat Access</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 bg-white/5 border border-white/5 p-2.5 rounded-xl">
                <CheckCircle className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>Skill Progress Over Time</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 bg-white/5 border border-white/5 p-2.5 rounded-xl">
                <CheckCircle className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>Adaptive Placement Re-MRI</span>
              </div>
            </div>

            <button
              onClick={onSignUpRedirect}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-extrabold px-10 py-5 rounded-2xl shadow-xl shadow-indigo-500/25 transform hover:-translate-y-0.5 transition-all text-base cursor-pointer"
            >
              Sign Up or Log In to Unlock 8-Week Journey
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <h3 className="text-2xl font-extrabold text-white mb-3">Your Personalized 8-Week Placement Roadmap is Ready</h3>
            <p className="text-slate-200 max-w-2xl mx-auto mb-8 text-sm md:text-base leading-relaxed font-medium">
              Based on the gaps we mapped, KyNova has created an 8-week dynamic coaching loop. Commit to 15 minutes a day, build coding and case solving muscles, and retake the MRI to unlock job recommendations.
            </p>

            <button
              onClick={onStartJourney}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-extrabold px-10 py-5 rounded-2xl shadow-xl shadow-blue-500/25 transform hover:-translate-y-0.5 transition-all text-lg cursor-pointer"
            >
              Initialize & Start 8-Week Journey
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </motion.div>
    </div>
  );
};
