import { get, patch, post, put, remove } from "@/api/client";
import type {
  Paged,
  TeacherAnnouncement,
  TeacherAnnouncementInput,
  TeacherAuditLog,
  TeacherLearningSummary,
  TeacherOverview,
  TeacherQuestion,
  TeacherQuestionInput,
  TeacherQuestionStatus,
  TeacherReport,
  TeacherUser,
  TeacherUserDetail
} from "@/types/teacher";

function queryString(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function getTeacherOverview() {
  return get<TeacherOverview>("/admin/overview");
}

export function getTeacherUsers(
  query: Record<string, string | number | undefined>
) {
  return get<Paged<TeacherUser>>(`/admin/users${queryString(query)}`);
}

export function getTeacherUser(userId: string) {
  return get<TeacherUserDetail>(
    `/admin/users/${encodeURIComponent(userId)}`
  );
}

export function updateTeacherUser(
  userId: string,
  input: { role?: "student" | "admin"; status?: "active" | "suspended" }
) {
  return patch(`/admin/users/${encodeURIComponent(userId)}`, input);
}

export function getTeacherAuditLogs(
  query: Record<string, string | number | undefined>
) {
  return get<Paged<TeacherAuditLog>>(
    `/admin/audit-logs${queryString(query)}`
  );
}

export function getTeacherLearningSummary() {
  return get<TeacherLearningSummary>("/admin/learning/summary");
}

export function getTeacherQuestions(
  query: Record<string, string | number | undefined>
) {
  return get<Paged<TeacherQuestion>>(
    `/admin/questions${queryString(query)}`
  );
}

export function getTeacherQuestion(questionId: string) {
  return get<TeacherQuestion>(
    `/admin/questions/${encodeURIComponent(questionId)}`
  );
}

export function saveTeacherQuestion(
  questionId: string,
  input: TeacherQuestionInput
) {
  return put<TeacherQuestion>(
    `/admin/questions/${encodeURIComponent(questionId)}`,
    input
  );
}

export function updateTeacherQuestionStatus(
  questionId: string,
  status: TeacherQuestionStatus
) {
  return patch<TeacherQuestion>(
    `/admin/questions/${encodeURIComponent(questionId)}/status`,
    { status }
  );
}

export function exportTeacherQuestions() {
  return get<TeacherQuestion[]>("/admin/questions/export");
}

export function importTeacherQuestions(input: unknown) {
  return post<{ imported: number }>("/admin/questions/import", input);
}

export function getTeacherReports() {
  return get<TeacherReport[]>("/admin/reports");
}

export function updateTeacherReport(
  reportId: string,
  status: TeacherReport["status"]
) {
  return patch(`/admin/reports/${encodeURIComponent(reportId)}`, { status });
}

export function getTeacherAnnouncements() {
  return get<TeacherAnnouncement[]>("/admin/announcements");
}

export function createTeacherAnnouncement(input: TeacherAnnouncementInput) {
  return post<TeacherAnnouncement>("/admin/announcements", input);
}

export function updateTeacherAnnouncement(
  announcementId: string,
  input: Partial<TeacherAnnouncementInput>
) {
  return patch<TeacherAnnouncement>(
    `/admin/announcements/${encodeURIComponent(announcementId)}`,
    input
  );
}

export function removeTeacherAnnouncement(announcementId: string) {
  return remove<{ ok: true }>(
    `/admin/announcements/${encodeURIComponent(announcementId)}`
  );
}

export function getPublishedAnnouncements() {
  return get<TeacherAnnouncement[]>("/announcements");
}
