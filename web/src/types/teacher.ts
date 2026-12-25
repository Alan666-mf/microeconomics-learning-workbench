export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface TeacherLoginRecord {
  id: string;
  userId: string | null;
  username: string | null;
  displayName: string | null;
  ip: string | null;
  createdAt: string;
}

export interface TeacherRecentUser {
  id: string;
  username: string;
  displayName: string | null;
  className: string | null;
  createdAt: string;
}

export interface TeacherOverview {
  students: number;
  active7d: number;
  todayLogins: number;
  openReports: number;
  attemptTrend: Array<{ date: string; count: number }>;
  recentLogins: TeacherLoginRecord[];
  recentUsers: TeacherRecentUser[];
}

export interface TeacherUser {
  id: string;
  username: string;
  email: string | null;
  role: "student" | "admin";
  status: "active" | "suspended" | "deleted";
  createdAt: string;
  displayName: string | null;
  className: string | null;
  attemptCount: number;
  lastAttemptAt: string | null;
  lastChartAt: string | null;
  lastLoginAt: string | null;
  lastActiveAt: string | null;
}

export interface TeacherPracticeChapter {
  chapterId: string;
  total: number;
  answered: number;
  correct: number;
  wrong: number;
  accuracy: number;
}

export interface TeacherPracticeSummary {
  total: number;
  answered: number;
  correct: number;
  wrong: number;
  accuracy: number;
  chapters: TeacherPracticeChapter[];
}

export interface TeacherWeakPoint {
  scene_id: string | null;
  topic: string;
  wrong_count: number;
  attempts: number;
}

export interface TeacherActivityDay {
  date: string;
  count: number;
}

export interface TeacherMasteryRecord {
  itemType: "section" | "chart" | "term";
  itemId: string;
  masteredAt: string;
}

export interface TeacherAttempt {
  id: string;
  chapter_id: string;
  mode: "practice" | "exam";
  score: number;
  correct_count: number;
  total: number;
  duration_seconds: number;
  finished_at: string;
}

export interface TeacherAuditRecord {
  id: string;
  action: string;
  ip: string | null;
  metadata: Record<string, unknown>;
  userAgent: string | null;
  createdAt: string;
}

export interface TeacherUserDetail {
  user: {
    id: string;
    username: string;
    email: string | null;
    role: "student" | "admin";
    status: "active" | "suspended" | "deleted";
    createdAt: string;
    updatedAt: string;
    displayName: string | null;
    className: string | null;
  };
  practiceSummary: TeacherPracticeSummary;
  weakPoints: TeacherWeakPoint[];
  activity: TeacherActivityDay[];
  mastery: TeacherMasteryRecord[];
  recentAttempts: TeacherAttempt[];
  loginRecords: TeacherAuditRecord[];
}

export interface TeacherAuditLog {
  id: string;
  userId: string | null;
  username: string | null;
  displayName: string | null;
  className: string | null;
  action: string;
  ip: string | null;
  metadata: Record<string, unknown>;
  userAgent: string | null;
  createdAt: string;
}

export interface TeacherChapterAccuracy {
  chapterId: string;
  chapterNumber: number;
  answered: number;
  correct: number;
  accuracy: number;
}

export interface TeacherClassSummary {
  className: string;
  students: number;
  activeStudents: number;
  accuracy: number;
}

export interface TeacherRecentExam {
  id: string;
  username: string;
  displayName: string | null;
  className: string | null;
  chapterId: string;
  mode: "practice" | "exam";
  score: number;
  correctCount: number;
  total: number;
  finishedAt: string;
}

export interface TeacherLearningSummary {
  chapters: TeacherChapterAccuracy[];
  classes: TeacherClassSummary[];
  recentExams: TeacherRecentExam[];
}

export type TeacherQuestionType =
  | "term"
  | "single"
  | "judge"
  | "short"
  | "calculation";

export type TeacherQuestionStatus = "draft" | "published" | "archived";

export interface TeacherQuestionOption {
  key: string;
  text: string;
}

export interface TeacherQuestion {
  id: string;
  chapter_number: number;
  chapter_id: string;
  type: TeacherQuestionType;
  stem: string;
  options: TeacherQuestionOption[];
  answer: string | boolean | null;
  answer_text: string;
  explanation: string;
  knowledge_points: string[];
  misconception_ids: string[];
  scene_id: string | null;
  scene_params: Record<string, unknown> | null;
  difficulty: "基础" | "提高";
  version: number;
  status: TeacherQuestionStatus;
  updated_at: string;
}

export interface TeacherQuestionInput {
  id: string;
  chapterNumber: number;
  type: TeacherQuestionType;
  stem: string;
  options: TeacherQuestionOption[];
  answer: string | boolean | null;
  answerText: string;
  explanation: string;
  difficulty: "基础" | "提高";
  status: TeacherQuestionStatus;
}

export interface TeacherReport {
  id: string;
  user_id: string | null;
  scene_id: string | null;
  question_id: string | null;
  message: string;
  status: "open" | "reviewed" | "closed";
  created_at: string;
  username: string | null;
}

export interface TeacherAnnouncement {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  audience: "all";
  published_at: string;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  created_by_username?: string | null;
}

export interface TeacherAnnouncementInput {
  title: string;
  body: string;
  pinned: boolean;
  publishedAt?: string;
  expiresAt?: string | null;
}
