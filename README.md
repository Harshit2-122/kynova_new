# 🚀 Pathfinder AI - 56-Day Placement & Career Prep Engine

Pathfinder AI is a production-ready, full-stack placement intelligence platform designed to guide engineering and technology students through a tailored 56-day path toward cracking top tier placement offers (Software Engineering, Product Management, Data Analytics, DevOps, and UI/UX).

---

## ✨ Features & Architecture

### 📄 1. Resume Autopsy & Baseline Audit
- **Instant Hireability Score (0–100%)**: Evaluates candidate resumes across Data Structures & Algorithms, Business Acumen, Communication, and Resume Strength.
- **Skill Gap Identification**: AI-driven gap detection mapping current candidate profile against top employer expectations.
- **Adaptive Diagnostic Assessment**: Customized MCQ assessment generating real-time baseline metrics.

### 📅 2. 56-Day Personalised Pathfinder Roadmap
- **Structured 8-Week Blueprint**: 56 consecutive daily learning modules tailored to the target role.
- **Goldilocks Adaptive System**: Calibrates concept depth based on candidate proficiency (Complete Beginner, Intermediate, Advanced).
- **Interactive Daily Hub**: Practical coding challenges, business scenario analysis, real-world analogies, and workplace examples.

### 💬 3. 24/7 AI Placement Mentor
- Contextual chat mentor powered by Google Gemini AI providing real-time code explanations, interview tips, and problem-solving strategies.
- Resilient fallback mechanism for uninterrupted offline practice.

### 📊 4. Live Market Intelligence & Re-MRI Reports
- Real-time placement market feed with hiring trends, average compensation CTCs, and requested skills.
- Downloadable/Printable PDF Re-MRI performance report tracking progress metrics over time.

### ⚡ 5. Real-Time Cloud Persistence
- Integrated Firebase Firestore for seamless state synchronization, progress tracking, and session persistence across devices.

---

## 🛠️ Tech Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons, Recharts
- **Backend**: Express.js server, Node.js (TypeScript with `tsx` & `esbuild`)
- **AI Integration**: `@google/genai` (Google Gemini 2.5 Flash / Gemini 1.5 Flash)
- **Database & Auth**: Firebase Firestore & Firebase Authentication
- **Build System**: Vite, ESBuild

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ installed on your machine
- Google Gemini API Key (`GEMINI_API_KEY`)
- Firebase Configuration (optional, local storage supported)

### Environment Setup
Create a `.env` file in the root directory based on `.env.example`:

```env
GEMINI_API_KEY=your_gemini_api_key_here
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### Installation & Execution

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Run Development Server**:
   ```bash
   npm run dev
   ```
   Access the app at `http://localhost:3000`.

3. **Build for Production**:
   ```bash
   npm run build
   ```

4. **Start Production Server**:
   ```bash
   npm run start
   ```

---

## 💻 Export & GitHub Integration

To export this codebase to your personal GitHub repository:
1. Open the **Settings / Share** menu in AI Studio.
2. Select **Export to GitHub** or download as a `.zip` archive.
3. Push to your repository:
   ```bash
   git init
   git add .
   git commit -m "Initial commit of Pathfinder AI"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
   git push -u origin main
   ```

---

## 📜 License
MIT License. Created with Google AI Studio.
