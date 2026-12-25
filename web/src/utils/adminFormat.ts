import type {
  TeacherQuestionStatus,
  TeacherQuestionType
} from "@/types/teacher";

const actionLabels: Record<string, string> = {
  "auth.login": "登录",
  "auth.logout": "退出登录",
  "auth.login_failed": "登录失败",
  "auth.password_changed": "修改密码",
  "auth.account_deleted": "删除账号",
  "admin.user_updated": "调整账号权限",
  "admin.report_updated": "处理内容反馈",
  "admin.question_updated": "编辑题目",
  "admin.question_status_updated": "调整题目状态",
  "admin.questions_imported": "导入题目",
  "admin.announcement_created": "发布公告",
  "admin.announcement_updated": "编辑公告",
  "admin.announcement_deleted": "删除公告"
};

export const questionTypeLabels: Record<TeacherQuestionType, string> = {
  term: "名词解释",
  single: "单选题",
  judge: "判断题",
  short: "简答题",
  calculation: "计算题"
};

export const questionStatusLabels: Record<TeacherQuestionStatus, string> = {
  draft: "草稿",
  published: "已发布",
  archived: "已归档"
};

export function actionLabel(action: string) {
  return actionLabels[action] ?? action;
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) {
    return "无记录";
  }
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

export function formatDate(value: string | null | undefined) {
  if (!value) {
    return "无记录";
  }
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date(value));
}

export function formatDuration(seconds: number) {
  const safe = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(safe / 60);
  const remainder = safe % 60;
  return minutes ? `${minutes} 分 ${remainder} 秒` : `${remainder} 秒`;
}

export function percent(value: number) {
  return `${Math.max(0, Math.min(100, Number(value) || 0))}%`;
}

export function roleLabel(role: "student" | "admin") {
  return role === "admin" ? "管理员" : "学生";
}

export function statusLabel(status: "active" | "suspended" | "deleted") {
  if (status === "suspended") {
    return "已暂停";
  }
  if (status === "deleted") {
    return "已删除";
  }
  return "正常";
}
