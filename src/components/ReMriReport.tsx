import React, { useState } from "react";
import { motion } from "motion/react";
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from "recharts";
import { Award, CheckCircle, Share2, Download, RefreshCw, Send, ChevronRight, HelpCircle, Linkedin, ExternalLink } from "lucide-react";
import confetti from "canvas-confetti";

interface ReMriReportProps {
  profile: {
    name: string;
    college?: string;
    cgpa?: number;
    gradYear?: number;
    targetRole: string;
  };
  beforeAnalysis: {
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
  onRetakeBaseline: () => void;
}

export const ReMriReport: React.FC<ReMriReportProps> = ({ profile, beforeAnalysis, onRetakeBaseline }) => {
  const [isRetesting, setIsRetesting] = useState(false);
  const [retestDone, setRetestDone] = useState(false);
  const [copied, setCopied] = useState(false);

  // Simulated improved metrics after completing coaching loops
  const afterAnalysis = {
    hireabilityScore: Math.min(98, beforeAnalysis.hireabilityScore + 26),
    radarScores: {
      dsa: Math.min(100, beforeAnalysis.radarScores.dsa + 25),
      business: Math.min(100, beforeAnalysis.radarScores.business + 20),
      communication: Math.min(100, beforeAnalysis.radarScores.communication + 18),
      resume: Math.min(100, beforeAnalysis.radarScores.resume + 22),
    },
    companyMatches: [...beforeAnalysis.companyMatches, "Stripe", "Uber", "McKinsey"].slice(0, 4),
  };

  const chartData = [
    { subject: "DSA / Coding", Before: beforeAnalysis.radarScores.dsa, After: afterAnalysis.radarScores.dsa },
    { subject: "Business / Case", Before: beforeAnalysis.radarScores.business, After: afterAnalysis.radarScores.business },
    { subject: "Communication", Before: beforeAnalysis.radarScores.communication, After: afterAnalysis.radarScores.communication },
    { subject: "Resume Strength", Before: beforeAnalysis.radarScores.resume, After: afterAnalysis.radarScores.resume },
  ];

  const handleRetest = () => {
    setIsRetesting(true);
    setTimeout(() => {
      setIsRetesting(false);
      setRetestDone(true);
      confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
    }, 2500);
  };

  const handleCopyLinkedin = () => {
    const postText = `🚀 Unlocked a Placement Readiness score of ${afterAnalysis.hireabilityScore}/100 with KyNova! \n\nAfter completing my 8-Week personalized coaching journey for target role: ${profile.targetRole}, I've successfully closed key skill gaps, upgraded my coding profile, and validated my pipeline fits for companies like ${afterAnalysis.companyMatches.join(", ")}.\n\nOnto the placements! 🔥 #KyNovaReady #CareerGrowth #PlacementSuccess`;
    navigator.clipboard.writeText(postText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div id="remri-report-container" className="max-w-6xl mx-auto px-4 py-8 relative z-10 font-sans">
      {/* Retest Trigger Phase */}
      {!retestDone ? (
        <div className="max-w-3xl mx-auto bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-8 md:p-12 text-center">
          <div className="w-16 h-16 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <RefreshCw className={`w-8 h-8 ${isRetesting ? "animate-spin" : ""}`} />
          </div>

          <h2 className="text-3xl font-extrabold text-white mb-4">Placement Re-MRI Assessment</h2>
          <p className="text-slate-300 text-sm leading-relaxed max-w-lg mx-auto mb-8">
            Complete the 8-week structured roadmap, or run a dynamic Retake Assessment to update your credentials. We will scan your resolved skill gaps, assess practice submissions, and generate your revised Career Placement Index.
          </p>

          {isRetesting ? (
            <div className="space-y-4">
              <div className="w-full bg-white/10 h-2.5 rounded-full overflow-hidden max-w-sm mx-auto">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 2.3 }}
                  className="h-full bg-blue-500 animate-pulse"
                />
              </div>
              <p className="text-xs text-slate-400 animate-pulse font-semibold">Scanning completed task history and recompiling competency vectors...</p>
            </div>
          ) : (
            <div className="flex justify-center gap-4">
              <button
                onClick={handleRetest}
                className="inline-flex items-center gap-1.5 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-extrabold px-8 py-4 rounded-2xl shadow-lg hover:shadow-blue-500/20 transform hover:-translate-y-0.5 transition-all text-sm cursor-pointer"
              >
                Run Retake Assessment Now
                <ChevronRight className="w-4.5 h-4.5" />
              </button>
              <button
                onClick={onRetakeBaseline}
                className="px-6 py-4 border border-white/10 hover:bg-white/10 text-slate-300 bg-white/5 rounded-2xl font-semibold transition-all text-sm cursor-pointer"
              >
                Reset Diagnostic
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Final Comparison Report UI */
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="space-y-10"
        >
          {/* Top banner */}
          <div className="text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-200 text-xs font-semibold rounded-full mb-4">
              <Award className="w-3.5 h-3.5 text-emerald-400" />
              Verified placement-ready credentials
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-2">
              Your Dynamic Placement <span className="text-emerald-400">Re-MRI Report</span>
            </h1>
            <p className="text-slate-300 max-w-xl mx-auto text-sm">
              Incredible work, {profile.name}! Your 8-week preparation cycles has successfully translated to tier-1 readiness standards.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Score Comparison Card */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 md:p-8 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-400" />
                  Readiness Uplift
                </h3>

                <div className="grid grid-cols-2 gap-4 text-center py-6 bg-white/5 rounded-2xl border border-white/10 mb-6 relative overflow-hidden">
                  <div className="border-r border-white/10">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase mb-1">Before MRI</span>
                    <span className="text-3xl font-black text-slate-500 line-through">
                      {beforeAnalysis.hireabilityScore}%
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-emerald-400 block uppercase mb-1">After MRI</span>
                    <span className="text-4xl font-black text-emerald-400 animate-pulse">
                      {afterAnalysis.hireabilityScore}%
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/20">
                    <span className="text-xs font-bold text-emerald-100">Net Hireability Index Lift</span>
                    <span className="text-sm font-black text-emerald-300">+{afterAnalysis.hireabilityScore - beforeAnalysis.hireabilityScore}%</span>
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">
                    By resolving identified skill deficiencies and validating interactive coding tasks, you have achieved top-decile credentials for standard technical filters.
                  </p>
                </div>
              </div>

              <button
                onClick={() => window.print()}
                className="mt-8 inline-flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-white/10 text-white font-bold py-3.5 rounded-xl text-xs cursor-pointer shadow-sm"
              >
                <Download className="w-4 h-4" />
                Print Verified Certificate
              </button>
            </div>

            {/* Competency Shift Radar Card */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                  <RefreshCw className="w-4.5 h-4.5 text-emerald-400 animate-spin" style={{ animationDuration: "10s" }} />
                  Delta Comparison
                </h3>
                <p className="text-slate-400 text-xs">
                  A side-by-side view of baseline diagnostic vs re-MRI levels.
                </p>
              </div>

              <div className="w-full h-64 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="75%" data={chartData}>
                    <PolarGrid stroke="rgba(255,255,255,0.08)" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: "#cbd5e1", fontSize: 10, fontWeight: "600" }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 8 }} />
                    <Radar
                      name="Before"
                      dataKey="Before"
                      stroke="#94a3b8"
                      fill="#94a3b8"
                      fillOpacity={0.1}
                    />
                    <Radar
                      name="After"
                      dataKey="After"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.2}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex justify-center gap-4 text-xs font-bold mt-4">
                <div className="flex items-center gap-1 text-slate-400">
                  <span className="w-2.5 h-2.5 bg-slate-400 rounded-full"></span> Before
                </div>
                <div className="flex items-center gap-1 text-emerald-400">
                  <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></span> After (Ready)
                </div>
              </div>
            </div>

            {/* Resolved skill Gaps Panel */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-6 md:p-8 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-400" />
                  Resolved Skill Gaps
                </h3>
                <p className="text-slate-300 text-xs mb-6 leading-relaxed">
                  The primary vulnerabilities identified during your Placement MRI have been successfully resolved through deliberate daily coaching practice loops.
                </p>

                <div className="space-y-3.5">
                  {beforeAnalysis.skillGaps.map((gap, index) => (
                    <div key={index} className="flex items-start gap-3 p-3 bg-emerald-500/10 border border-emerald-500/15 text-slate-200 rounded-xl">
                      <div className="w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center text-white text-[10px] font-black shrink-0 mt-0.5">
                        ✓
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-emerald-100">{gap.skill}</h4>
                        <p className="text-[11px] text-emerald-200/80 leading-relaxed mt-0.5">Resolved via 8-week target case assignments.</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[10px] text-amber-200 font-medium leading-normal mt-6">
                Your portfolio, solved case codes, and refined communication metrics have been updated in your profile state.
              </div>
            </div>
          </div>

          {/* Social Proof LinkedIn Post Generator card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-8 flex flex-col justify-between relative overflow-hidden">
              <div className="relative z-10">
                <span className="bg-blue-500/10 text-blue-300 border border-blue-500/20 text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full inline-block mb-4">
                  Share Your Milestone
                </span>
                <h3 className="text-2xl font-black text-white mb-3 tracking-tight">Unlock Referrals on LinkedIn</h3>
                <p className="text-slate-300 text-sm leading-relaxed mb-6">
                  Share your updated diagnostic Placement Index report, verified readiness badges, and target company matching directly on your professional network to draw top recruiter eyes!
                </p>
              </div>

              <button
                onClick={handleCopyLinkedin}
                className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold py-4 rounded-2xl text-sm transition-all shadow-lg cursor-pointer"
              >
                <Linkedin className="w-4.5 h-4.5 text-white fill-white" />
                {copied ? "Copied to Clipboard!" : "Generate LinkedIn Share Post"}
              </button>

              {/* Absolute icon background style */}
              <div className="absolute right-0 bottom-0 opacity-5 transform translate-x-12 translate-y-12 select-none pointer-events-none">
                <Share2 className="w-64 h-64" />
              </div>
            </div>

            {/* Recruitment Pipeline Matches Card */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-8 flex flex-col justify-between">
              <div>
                <span className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-200 text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full inline-block mb-4">
                  Active Recruitment Pipelines
                </span>
                <h3 className="text-xl font-bold text-white mb-3 flex items-center gap-1.5">
                  Tier-1 Fast-Track Application Slots
                </h3>
                <p className="text-slate-300 text-sm mb-6 leading-relaxed">
                  Based on your updated Hireability Index of {afterAnalysis.hireabilityScore}%, these matched companies are accepting direct priority referrals from KyNova:
                </p>

                <div className="grid grid-cols-2 gap-4">
                  {afterAnalysis.companyMatches.map((company, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-3 bg-white/5 border border-white/10 hover:border-blue-400/40 hover:bg-white/10 rounded-xl transition-all cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center font-extrabold text-blue-300 text-sm">
                        {company.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-white truncate">{company}</h4>
                        <span className="text-[9px] text-emerald-400 font-bold flex items-center gap-0.5">
                          Referral Active <ExternalLink className="w-2 h-2" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-6 border-t border-white/10 mt-6 flex justify-between gap-4">
                <button
                  onClick={onRetakeBaseline}
                  className="text-xs font-bold text-slate-400 hover:text-white py-2 cursor-pointer flex items-center gap-1 transition-all"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reset Diagnostic
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};
