<script setup lang="ts">
import { onMounted, ref } from "vue";
import { getTeacherLearningSummary } from "@/api/teacher";
import PageHeader from "@/components/PageHeader.vue";
import { bankChapters } from "@/data/questions";
import type { TeacherLearningSummary } from "@/types/teacher";
import { formatDateTime, percent } from "@/utils/adminFormat";

const summary = ref<TeacherLearningSummary | null>(null);
const loading = ref(true);
const message = ref("");

function chapterLabel(chapterId: string) {
  return (
    bankChapters.find((chapter) => chapter.id === chapterId)?.shortTitle ??
    chapterId
  );
}

onMounted(async () => {
  try {
    summary.value = await getTeacherLearningSummary();
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "学习分析加载失败。";
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section>
    <PageHeader
      title="学习分析"
      lead="查看章节正确率、班级表现与最近测试结果。"
    />

    <p v-if="message" class="teacher-message" role="status">{{ message }}</p>
    <p v-if="loading" class="teacher-loading">正在汇总学习数据</p>

    <template v-if="summary">
      <section class="teacher-panel">
        <header class="teacher-panel-head">
          <div>
            <h2>章节正确率</h2>
            <p>每名学生每道题只计入最近一次作答，避免反复刷题影响统计。</p>
          </div>
        </header>
        <div v-if="summary.chapters.length" class="teacher-table-wrap">
          <table class="teacher-table">
            <thead>
              <tr>
                <th scope="col">章节</th>
                <th scope="col">作答记录</th>
                <th scope="col">答对</th>
                <th scope="col">正确率</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="chapter in summary.chapters"
                :key="chapter.chapterId"
              >
                <td>{{ chapterLabel(chapter.chapterId) }}</td>
                <td class="mono-number">{{ chapter.answered }}</td>
                <td class="mono-number">{{ chapter.correct }}</td>
                <td>
                  <div class="teacher-progress-cell">
                    <span><i :style="{ width: `${chapter.accuracy}%` }" /></span>
                    <strong>{{ percent(chapter.accuracy) }}</strong>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="teacher-empty">暂无可用答题记录。</p>
      </section>

      <section class="teacher-panel">
        <header class="teacher-panel-head">
          <div>
            <h2>班级表现</h2>
            <p>活跃人数按近 7 日登录、练习或图表记录统计。</p>
          </div>
        </header>
        <div v-if="summary.classes.length" class="teacher-table-wrap">
          <table class="teacher-table">
            <thead>
              <tr>
                <th scope="col">班级</th>
                <th scope="col">学生人数</th>
                <th scope="col">近 7 日活跃</th>
                <th scope="col">平均正确率</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in summary.classes"
                :key="item.className || '__empty__'"
              >
                <td>{{ item.className || "未填写班级" }}</td>
                <td class="mono-number">{{ item.students }}</td>
                <td class="mono-number">{{ item.activeStudents }}</td>
                <td>
                  <div class="teacher-progress-cell">
                    <span><i :style="{ width: `${item.accuracy}%` }" /></span>
                    <strong>{{ percent(item.accuracy) }}</strong>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="teacher-empty">暂无班级数据。</p>
      </section>

      <section class="teacher-panel">
        <header class="teacher-panel-head">
          <div>
            <h2>最近测试</h2>
            <p>全站最近 20 次练习与测试提交。</p>
          </div>
        </header>
        <div v-if="summary.recentExams.length" class="teacher-table-wrap">
          <table class="teacher-table">
            <thead>
              <tr>
                <th scope="col">学生</th>
                <th scope="col">班级</th>
                <th scope="col">章节</th>
                <th scope="col">模式</th>
                <th scope="col">结果</th>
                <th scope="col">提交时间</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="attempt in summary.recentExams"
                :key="attempt.id"
              >
                <td>
                  <strong>{{ attempt.displayName || attempt.username }}</strong>
                  <small>{{ attempt.username }}</small>
                </td>
                <td>{{ attempt.className || "未填写" }}</td>
                <td>{{ chapterLabel(attempt.chapterId) }}</td>
                <td>{{ attempt.mode === "exam" ? "章节测试" : "章节练习" }}</td>
                <td class="mono-number">
                  {{ attempt.correctCount }} / {{ attempt.total }}
                </td>
                <td>{{ formatDateTime(attempt.finishedAt) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="teacher-empty">暂无测试记录。</p>
      </section>
    </template>
  </section>
</template>
