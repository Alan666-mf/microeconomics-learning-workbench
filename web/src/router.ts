import { createRouter, createWebHistory } from "vue-router";
import HomeView from "@/views/HomeView.vue";
import { bankChapters } from "@/data/questions";
import { scenes } from "@/data/scenes";
import { bookChapterById } from "@/data/book";
import { getCourseVideoSummary } from "@/data/courseVideos";
import { glossaryTermById } from "@/data/glossary";
import { useAuthStore } from "@/stores/auth";

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }

    if (to.hash) {
      return { el: to.hash, behavior: "smooth" };
    }

    if (to.path === from.path) {
      return false;
    }

    return { top: 0 };
  },
  routes: [
    {
      path: "/",
      name: "home",
      component: HomeView,
      meta: { title: "总览" }
    },
    {
      path: "/lab",
      name: "lab",
      component: () => import("@/views/LabIndexView.vue"),
      meta: { title: "图表" }
    },
    {
      path: "/book",
      name: "book",
      component: () => import("@/views/BookIndexView.vue"),
      meta: { title: "整书学习" }
    },
    {
      path: "/book/:chapterId/videos/:videoId",
      name: "course-video",
      component: () => import("@/views/VideoLessonView.vue"),
      meta: { title: "课程视频" }
    },
    {
      path: "/book/:chapterId",
      name: "book-chapter",
      component: () => import("@/views/BookChapterView.vue"),
      meta: { title: "章节学习" }
    },
    {
      path: "/glossary",
      name: "glossary",
      component: () => import("@/views/GlossaryIndexView.vue"),
      meta: { title: "术语库" }
    },
    {
      path: "/glossary/:termId",
      name: "glossary-term",
      component: () => import("@/views/GlossaryTermView.vue"),
      meta: { title: "术语详情" }
    },
    {
      path: "/lab/tax-incidence",
      name: "tax-incidence",
      component: () => import("@/scenes/TaxIncidenceScene.vue"),
      meta: { title: "税收归宿" }
    },
    {
      path: "/lab/monopoly",
      name: "monopoly",
      component: () => import("@/scenes/MonopolyScene.vue"),
      meta: { title: "垄断与无谓损失" }
    },
    {
      path: "/lab/consumer-choice",
      name: "consumer-choice",
      component: () => import("@/scenes/ConsumerChoiceScene.vue"),
      meta: { title: "消费者均衡" }
    },
    {
      path: "/lab/elasticity-revenue",
      name: "elasticity-revenue",
      component: () => import("@/scenes/ElasticityRevenueScene.vue"),
      meta: { title: "弹性与总收益" }
    },
    {
      path: "/lab/:sceneId",
      name: "generic-scene",
      component: () => import("@/views/GenericSceneView.vue"),
      meta: { title: "图表" }
    },
    {
      path: "/bank",
      redirect: "/practice"
    },
    {
      path: "/practice",
      name: "practice",
      component: () => import("@/views/PracticeHubView.vue"),
      meta: { title: "练习" }
    },
    {
      path: "/practice/mistakes",
      name: "practice-mistakes",
      component: () => import("@/views/PracticeView.vue"),
      meta: { title: "错题重练", reviewMode: "mistakes" }
    },
    {
      path: "/practice/starred",
      name: "practice-starred",
      component: () => import("@/views/PracticeView.vue"),
      meta: { title: "收藏练习", reviewMode: "starred" }
    },
    {
      path: "/practice/custom",
      name: "practice-custom",
      component: () => import("@/views/PracticeView.vue"),
      meta: { title: "自选组卷", reviewMode: "custom" }
    },
    {
      path: "/bank/:chapter/practice",
      name: "bank-practice",
      component: () => import("@/views/PracticeView.vue"),
      meta: { title: "章节练习" }
    },
    {
      path: "/bank/:chapter/exam",
      name: "bank-exam",
      component: () => import("@/views/ExamView.vue"),
      meta: { title: "章节测试" }
    },
    {
      path: "/bank/:chapter/questions",
      name: "bank-questions",
      component: () => import("@/views/QuestionLibraryView.vue"),
      meta: { title: "章节题目" }
    },
    {
      path: "/ask",
      name: "ask",
      component: () => import("@/views/AiChatView.vue"),
      meta: { title: "AI 助教" }
    },
    {
      path: "/search",
      name: "search",
      component: () => import("@/views/AskView.vue"),
      meta: { title: "知识检索" }
    },
    {
      path: "/me",
      name: "profile",
      component: () => import("@/views/ProfileView.vue"),
      meta: { title: "学习档案" }
    },
    {
      path: "/login",
      name: "login",
      component: () => import("@/views/AccountView.vue"),
      meta: { title: "账号登录", layout: "auth" }
    },
    {
      path: "/account",
      name: "account",
      component: () => import("@/views/AccountCenterView.vue"),
      meta: { title: "账号中心" }
    },
    {
      path: "/register",
      name: "register",
      component: () => import("@/views/AccountView.vue"),
      meta: { title: "创建学习档案", layout: "auth" }
    },
    {
      path: "/settings",
      name: "settings",
      component: () => import("@/views/SettingsView.vue"),
      meta: { title: "设置" }
    },
    {
      path: "/sources",
      name: "sources",
      component: () => import("@/views/SourcesView.vue"),
      meta: { title: "内容来源" }
    },
    {
      path: "/reference",
      name: "reference",
      component: () => import("@/views/ReferenceView.vue"),
      meta: { title: "概念与公式" }
    },
    {
      path: "/terms",
      name: "terms",
      component: () => import("@/views/LegalView.vue"),
      meta: { title: "用户协议" }
    },
    {
      path: "/privacy",
      name: "privacy",
      component: () => import("@/views/LegalView.vue"),
      meta: { title: "隐私说明" }
    },
    {
      path: "/status",
      name: "status",
      component: () => import("@/views/StatusView.vue"),
      meta: { title: "站点状态", layout: "status" }
    },
    {
      path: "/admin",
      component: () => import("@/views/teacher/TeacherConsoleView.vue"),
      meta: { requiresAdmin: true },
      children: [
        {
          path: "",
          redirect: { name: "teacher-dashboard" }
        },
        {
          path: "dashboard",
          name: "teacher-dashboard",
          component: () => import("@/views/teacher/TeacherDashboardView.vue"),
          meta: { title: "教学总览" }
        },
        {
          path: "students",
          name: "teacher-students",
          component: () => import("@/views/teacher/TeacherStudentsView.vue"),
          meta: { title: "学生管理" }
        },
        {
          path: "students/:userId",
          name: "teacher-student-detail",
          component: () =>
            import("@/views/teacher/TeacherStudentDetailView.vue"),
          meta: { title: "学生详情" }
        },
        {
          path: "logs",
          name: "teacher-logs",
          component: () => import("@/views/teacher/TeacherLogsView.vue"),
          meta: { title: "日志" }
        },
        {
          path: "learning",
          name: "teacher-learning",
          component: () => import("@/views/teacher/TeacherLearningView.vue"),
          meta: { title: "学习分析" }
        },
        {
          path: "content",
          name: "teacher-content",
          component: () => import("@/views/teacher/TeacherContentView.vue"),
          meta: { title: "题库管理" }
        },
        {
          path: "reports",
          name: "teacher-reports",
          component: () => import("@/views/teacher/TeacherReportsView.vue"),
          meta: { title: "内容反馈" }
        },
        {
          path: "announcements",
          name: "teacher-announcements",
          component: () =>
            import("@/views/teacher/TeacherAnnouncementsView.vue"),
          meta: { title: "公告" }
        }
      ]
    },
    {
      path: "/404",
      name: "not-found-page",
      component: () => import("@/views/NotFoundView.vue"),
      meta: { title: "页面不存在" }
    },
    {
      path: "/:pathMatch(.*)*",
      name: "not-found",
      component: () => import("@/views/NotFoundView.vue"),
      meta: { title: "页面不存在" }
    }
  ]
});

router.beforeEach(async (to) => {
  if (to.name === "generic-scene") {
    const id = String(to.params.sceneId ?? "");
    const valid = scenes.some(
      (candidate) => candidate.id === id && candidate.renderer === "generic"
    );
    if (!valid) {
      return { path: "/404" };
    }
  }
  const requiresAdmin = to.matched.some(
    (record) => record.meta.requiresAdmin
  );
  if (!requiresAdmin) {
    return true;
  }
  const auth = useAuthStore();
  await auth.restore();
  if (!auth.isAuthenticated) {
    return {
      name: "login",
      query: { next: to.fullPath }
    };
  }
  if (!auth.isAdmin) {
    return { path: "/404" };
  }
  return true;
});

router.afterEach((to) => {
  const routeTitle =
    typeof to.meta.title === "string" ? to.meta.title : "微观经济学学习工作台";
  const scene = scenes.find((candidate) => candidate.path === to.path);
  const chapter = bankChapters.find(
    (candidate) => candidate.id === String(to.params.chapter ?? "")
  );
  const bookChapter = bookChapterById.get(String(to.params.chapterId ?? ""));
  const glossaryTerm = glossaryTermById.get(String(to.params.termId ?? ""));
  const courseVideo = getCourseVideoSummary(
    String(to.params.videoId ?? "")
  );
  const title =
    scene?.title ??
    courseVideo?.title ??
    (bookChapter ? `第 ${bookChapter.number} 章 ${bookChapter.title}` : null) ??
    glossaryTerm?.title ??
    (chapter && to.name === "bank-practice"
      ? `${chapter.shortTitle}章节练习`
      : chapter && to.name === "bank-exam"
        ? `${chapter.shortTitle}章节测试`
        : chapter && to.name === "bank-questions"
          ? `${chapter.shortTitle}题目`
        : routeTitle);

  document.title = `${title} | 微观经济学学习工作台`;
});

export default router;
