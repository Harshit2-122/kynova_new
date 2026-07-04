import { DayTask, UserProfile } from "../types";

export interface SkillPriorityItem {
  skill: string;
  marketWeight: number;
  proficiency: number;
  gap: number;
  timeToMaster: number;
  priorityScore: number;
  suggestion: string;
}

// Metadata for common placement skill topics
export const SKILLS_META: Record<string, { marketWeight: number; timeToMaster: number; suggestion: string }> = {
  "dynamic programming": {
    marketWeight: 30,
    timeToMaster: 4,
    suggestion: "Start with this. It has the highest ROI for product-company placements."
  },
  "data structures & algorithms": {
    marketWeight: 30,
    timeToMaster: 4,
    suggestion: "Core DSA is asked in 90% of coding assessments. Critical priority."
  },
  "power bi": {
    marketWeight: 15,
    timeToMaster: 2,
    suggestion: "Quick win. Highly sought-after for Business Intelligence & Consultant paths."
  },
  "star format": {
    marketWeight: 10,
    timeToMaster: 1,
    suggestion: "Easy win. Behavioral structure that determines HR & Leadership rounds."
  },
  "system design": {
    marketWeight: 10,
    timeToMaster: 3,
    suggestion: "Focus on this after core coding skills to unlock Senior / Elite packages."
  },
  "sql & databases": {
    marketWeight: 20,
    timeToMaster: 2,
    suggestion: "Queried extensively by Amazon, Flipkart, and TCS. Extremely high placement frequency."
  },
  "communication skills": {
    marketWeight: 15,
    timeToMaster: 1,
    suggestion: "Increases clear articulation. Master this to elevate mock presentation success."
  },
  "resume design & project framework": {
    marketWeight: 10,
    timeToMaster: 1,
    suggestion: "Your calling card. Refine this to pass automated ATS scanner screeners."
  }
};

// Dynamic fallback mappings for custom skill gaps
export function getSkillMetadata(skillName: string) {
  const lower = skillName.toLowerCase();
  for (const [key, val] of Object.entries(SKILLS_META)) {
    if (lower.includes(key) || key.includes(lower)) {
      return val;
    }
  }
  // Generic safe defaults
  return {
    marketWeight: 15,
    timeToMaster: 2,
    suggestion: "Solid core skill gap. Highly recommended by current placement cohorts."
  };
}

// Compute the official formula: (Market Weight * 2) + (Proficiency Gap * 1.5) + (Time to Master * 0.5)
export function calculatePriorities(
  skillGaps: { skill: string; gap: string; fix: string }[],
  radarScores: UserProfile["radarScores"]
): SkillPriorityItem[] {
  return skillGaps.map((g) => {
    const meta = getSkillMetadata(g.skill);
    const lower = g.skill.toLowerCase();
    
    // Determine current proficiency based on radar scores
    let proficiency = 20;
    if (lower.includes("dsa") || lower.includes("programming") || lower.includes("algorithm") || lower.includes("structure")) {
      proficiency = radarScores.dsa || 20;
    } else if (lower.includes("business") || lower.includes("bi") || lower.includes("power") || lower.includes("sql") || lower.includes("database")) {
      proficiency = radarScores.business || 20;
    } else if (lower.includes("communication") || lower.includes("star") || lower.includes("behavioral") || lower.includes("presentation")) {
      proficiency = radarScores.communication || 30;
    } else if (lower.includes("resume") || lower.includes("cv") || lower.includes("portfolio")) {
      proficiency = radarScores.resume || 40;
    }

    const gap = 100 - proficiency;
    const priorityScore = (meta.marketWeight * 2) + (gap * 1.5) + (meta.timeToMaster * 0.5);

    return {
      skill: g.skill,
      marketWeight: meta.marketWeight,
      proficiency,
      gap,
      timeToMaster: meta.timeToMaster,
      priorityScore,
      suggestion: meta.suggestion
    };
  });
}

// Standard daily topic pools for specific skill categories
const SKILL_TOPICS: Record<string, { title: string; desc: string }[]> = {
  "dynamic programming": [
    { title: "Introduction to Recursion", desc: "Understand overlapping subproblems, recursion stacks, and base cases." },
    { title: "Memoization (Top-Down)", desc: "Optimize exponential recursive calls using lookup caches (Fibonacci structure)." },
    { title: "Tabulation (Bottom-Up)", desc: "Build iterative tabular solutions to eliminate recursion stack memory overhead." },
    { title: "Grid Path Minimization", desc: "Find optimal costs traversing a 2D matrix (Unique Paths / Minimum Path Sum)." },
    { title: "The 0-1 Knapsack Pattern", desc: "Solve bounded subset choice constraints using state transition tables." },
    { title: "Longest Common Subsequence", desc: "Compare and match patterns across multiple strings (LCS algorithms)." },
    { title: "Longest Increasing Subsequence", desc: "Formulate sub-array decisions to find the longest ascending chain." }
  ],
  "data structures & algorithms": [
    { title: "Two-Pointer Techniques", desc: "Search sorted arrays efficiently using convergent bounds." },
    { title: "Sliding Window Optimization", desc: "Solve subarray constraints using dynamic boundary windows." },
    { title: "Fast & Slow Pointers", desc: "Detect cycles in linked lists and compute midpoints (Tortoise & Hare)." },
    { title: "Binary Search Mastery", desc: "Locate target values in logarithmic time and solve range search boundaries." },
    { title: "Depth First Search (DFS)", desc: "Traverse graphs and recursive structures by deep path exhaustion." },
    { title: "Breadth First Search (BFS)", desc: "Compute shortest distances in unweighted networks level-by-level." },
    { title: "Heaps & Priority Queues", desc: "Retrieve extremum values in O(1) for top-K elements or stream sorting." }
  ],
  "power bi": [
    { title: "Power BI Workplace Setup", desc: "Initialize canvases, import structured datasets, and audit fields." },
    { title: "Data Modeling Relations", desc: "Establish star schemas, active/inactive cardinalities, and filtering directions." },
    { title: "DAX Foundations: CALCULATE", desc: "Master row vs filter context using DAX's most powerful calculation function." },
    { title: "DAX Time Intelligence", desc: "Compute year-to-date (YTD), rolling averages, and prior year metrics dynamically." },
    { title: "Creating Rich Dashboards", desc: "Build interactive custom reports utilizing slicers, bar charts, and conditional colors." },
    { title: "Row-Level Security (RLS)", desc: "Implement user-specific filtering and roles to protect sensitive corporate assets." },
    { title: "Publishing & Scheduled Refresh", desc: "Deploy dashboards to Power BI Service and configure automatic database gateways." }
  ],
  "star format": [
    { title: "The STAR Framework Blueprint", desc: "Structure high-impact storytelling into Situation, Task, Action, and Result blocks." },
    { title: "Crafting the Situation & Task", desc: "Quantify corporate context, project scale, and exact individual goals." },
    { title: "Detailing the Actions Taken", desc: "Elaborate on specific engineering decisions and leadership skills." },
    { title: "Quantifying the Final Results", desc: "Deliver numerical impact (e.g., speedups, cost saves, customer rating bumps)." },
    { title: "Overcoming Failure Scenarios", desc: "Frame prior errors as positive pivots and learning experiences." },
    { title: "Conflict Resolution STARs", desc: "Answer 'Tell me about a disagreement with a manager' using diplomatic structures." },
    { title: "Leadership & Initiative STARs", desc: "Demonstrate proactive problem-solving that yielded product optimizations." }
  ],
  "system design": [
    { title: "Vertical vs Horizontal Scaling", desc: "Understand load balancers, database replication, and system state boundaries." },
    { title: "Caching Strategies (Redis)", desc: "Integrate write-through, write-back, and eviction policies to improve latency." },
    { title: "Database Sharding & Partitions", desc: "Distribute massive datasets across independent clusters safely." },
    { title: "Consistent Hashing Mechanics", desc: "Map requests to dynamic database nodes without triggering massive re-indexing." },
    { title: "Message Queues (Kafka)", desc: "Implement asynchronous worker systems and decoupling publishers from consumers." },
    { title: "Microservices & API Gateways", desc: "Manage service discovery, rate limiting, and standard request authentication." },
    { title: "Designing a Rate Limiter", desc: "Build token-bucket or sliding-window counters to throttle malicious client API loads." }
  ],
  "sql & databases": [
    { title: "Relational Joins & Subqueries", desc: "Combine multiple tables with INNER, LEFT, RIGHT, and FULL queries." },
    { title: "SQL Aggregations & Grouping", desc: "Summarize transactions using GROUP BY, HAVING, and aggregate statistics." },
    { title: "Analytical Window Functions", desc: "Rank datasets and compute running differences using PARTITION BY and OVER." },
    { title: "Database Indexes (B-Trees)", desc: "Optimize queries from O(N) scans to O(log N) searches." },
    { title: "Database Normalization (3NF)", desc: "Reduce redundant schema duplications and model tables cleanly." },
    { title: "SQL Query Optimization", desc: "Inspect and analyze slow queries using EXPLAIN plans." },
    { title: "ACID Transactions & Locks", desc: "Handle concurrent database records with row-level locks and isolation states." }
  ]
};

// Map prioritized skill gaps to the 8-week (56-day) roadmap
export function generatePersonalizedRoadmap(
  priorities: string[],
  targetRole: string
): DayTask[] {
  const days: DayTask[] = [];
  const numSkills = priorities.length;
  
  if (numSkills === 0) {
    // If empty list, create standard placement prep days
    for (let day = 1; day <= 56; day++) {
      days.push({
        dayNumber: day,
        weekNumber: Math.ceil(day / 7),
        title: `Placement Core Concept Day ${day}`,
        description: `Deep-dive study on essential interview topics for ${targetRole} positions.`,
        completed: false
      });
    }
    return days;
  }

  // Allocate weeks (8 weeks total) to skills based on priority
  // Priority #1: Weeks 1-4 (28 days)
  // Priority #2: Weeks 5-6 (14 days)
  // Priority #3: Week 7 (7 days)
  // Priority #4+: Week 8 (7 days)
  const weekAllocations: Record<number, string> = {};
  for (let week = 1; week <= 8; week++) {
    if (week <= 4) {
      weekAllocations[week] = priorities[0];
    } else if (week <= 6) {
      weekAllocations[week] = priorities[1] || priorities[0];
    } else if (week === 7) {
      weekAllocations[week] = priorities[2] || priorities[1] || priorities[0];
    } else {
      weekAllocations[week] = priorities[3] || priorities[2] || priorities[0];
    }
  }

  // Generate 56 days
  for (let dNum = 1; dNum <= 56; dNum++) {
    const wNum = Math.ceil(dNum / 7);
    const skill = weekAllocations[wNum];
    
    // Find matching topic templates or fallback to custom ones
    const skillKey = Object.keys(SKILL_TOPICS).find(
      (k) => skill.toLowerCase().includes(k) || k.includes(skill.toLowerCase())
    );
    const topicPool = skillKey ? SKILL_TOPICS[skillKey] : null;
    
    // Calculate index 0-6 for the 7 days of that week
    const dayIndex = (dNum - 1) % 7;
    let title = "";
    let desc = "";

    if (topicPool && topicPool[dayIndex]) {
      title = `${skill}: ${topicPool[dayIndex].title}`;
      desc = topicPool[dayIndex].desc;
    } else {
      // Fallback custom generated names for custom skills
      const customTopics = [
        "Core Foundations & Setup",
        "Elementary Techniques & Walkthrough",
        "Intermediate Optimizations",
        "Practical Problem Solving",
        "Advanced Concepts & Limits",
        "Mock Interview Scenarios",
        "Synthesis & Cheat-sheet Summary"
      ];
      title = `${skill}: ${customTopics[dayIndex]}`;
      desc = `Deep dive on specific ${skill} interview patterns required for ${targetRole} roles.`;
    }

    days.push({
      dayNumber: dNum,
      weekNumber: wNum,
      title,
      description: desc,
      completed: false
    });
  }

  return days;
}
