<script setup lang="ts">
import { nextTick, onMounted, reactive, ref } from "vue";
import {
  exportTeacherQuestions,
  getTeacherQuestions,
  importTeacherQuestions,
  saveTeacherQuestion,
  updateTeacherQuestionStatus
} from "@/api/teacher";
import AdminPagination from "@/components/AdminPagination.vue";
import AppIcon from "@/components/AppIcon.vue";
import PageHeader from "@/components/PageHeader.vue";
import { bankChapters } from "@/data/questions";
import type {
  Paged,
  TeacherQuestion,
  TeacherQuestionInput,
  TeacherQuestionOption,
  TeacherQuestionStatus,
  TeacherQuestionType
} from "@/types/teacher";
import {
  formatDateTime,
  questionStatusLabels,
  questionTypeLabels
} from "@/utils/adminFormat";

interface QuestionDraft {
  id: string;
  chapterNumber: number;
  type: TeacherQuestionType;
  stem: string;
  options: TeacherQuestionOption[];
  choiceAnswer: string;
  judgeAnswer: boolean;
  answerText: string;
  explanation: string;
  difficulty: "基础" | "提高";
  status: TeacherQuestionStatus;
}

const filters = reactive({
  chapter: "",
  type: "",
  status: "",
  search: ""
});
const page = ref(1);
const pageSize = 20;
const result = ref<Paged<TeacherQuestion>>({
  items: [],
  total: 0,
  page: 1,
  pageSize
});
const loading = ref(true);
const message = ref("");
const updatingId = ref("");
const saving = ref(false);
const formMessage = ref("");
const dialog = ref<HTMLDialogElement | null>(null);
const draft = ref<QuestionDraft | null>(null);
const isEditing = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const importing = ref(false);

function chapterLabel(chapterId: string, chapterNumber: number) {
  return (
    bankChapters.find((chapter) => chapter.id === chapterId)?.shortTitle ??
    `第 ${chapterNumber} 章`
  );
}

async function load(nextPage = page.value) {
  page.value = nextPage;
  loading.value = true;
  message.value = "";
  try {
    result.value = await getTeacherQuestions({
      ...filters,
      page: page.value,
      pageSize
    });
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "题库加载失败。";
  } finally {
    loading.value = false;
  }
}

function resetFilters() {
  filters.chapter = "";
  filters.type = "";
  filters.status = "";
  filters.search = "";
  void load(1);
}

function emptyDraft(): QuestionDraft {
  return {
    id: `teacher-${Date.now().toString(36)}`,
    chapterNumber: 1,
    type: "single",
    stem: "",
    options: [
      { key: "A", text: "" },
      { key: "B", text: "" }
    ],
    choiceAnswer: "A",
    judgeAnswer: true,
    answerText: "",
    explanation: "",
    difficulty: "基础",
    status: "draft"
  };
}

async function openNewQuestion() {
  isEditing.value = false;
  draft.value = emptyDraft();
  formMessage.value = "";
  await nextTick();
  dialog.value?.showModal();
}

async function editQuestion(question: TeacherQuestion) {
  isEditing.value = true;
  draft.value = {
    id: question.id,
    chapterNumber: question.chapter_number,
    type: question.type,
    stem: question.stem,
    options: question.options?.map((option) => ({ ...option })) ?? [],
    choiceAnswer:
      question.type === "single" && typeof question.answer === "string"
        ? question.answer
        : "A",
    judgeAnswer:
      question.type === "judge" && typeof question.answer === "boolean"
        ? question.answer
        : true,
    answerText: question.answer_text,
    explanation: question.explanation,
    difficulty: question.difficulty,
    status: question.status
  };
  formMessage.value = "";
  await nextTick();
  dialog.value?.showModal();
}

function closeDialog() {
  dialog.value?.close();
  draft.value = null;
  isEditing.value = false;
  formMessage.value = "";
}

function handleDialogClose() {
  draft.value = null;
  isEditing.value = false;
  formMessage.value = "";
}

function dismissDialog(event: MouseEvent) {
  if (event.target === dialog.value) {
    closeDialog();
  }
}

function addOption() {
  if (!draft.value) {
    return;
  }
  const usedKeys = new Set(draft.value.options.map((option) => option.key.trim()));
  let code = 65;
  while (usedKeys.has(String.fromCharCode(code)) && code < 90) {
    code += 1;
  }
  const key = usedKeys.has(String.fromCharCode(code))
    ? `OPT${draft.value.options.length + 1}`
    : String.fromCharCode(code);
  draft.value.options.push({ key, text: "" });
}

function removeOption(index: number) {
  if (!draft.value) {
    return;
  }
  draft.value.options.splice(index, 1);
}

function answerForDraft(value: QuestionDraft) {
  if (value.type === "single") {
    return value.choiceAnswer.trim();
  }
  if (value.type === "judge") {
    return value.judgeAnswer;
  }
  return null;
}

async function saveDraft() {
  if (!draft.value || saving.value) {
    return;
  }
  const value = draft.value;
  if (!value.id.trim() || !value.stem.trim()) {
    formMessage.value = "请填写题目编号和题干。";
    return;
  }
  if (!value.answerText.trim() || !value.explanation.trim()) {
    formMessage.value = "请填写答案与解析。";
    return;
  }
  const options =
    value.type === "single"
      ? value.options.filter((option) => option.key.trim() && option.text.trim())
      : value.type === "judge"
        ? [
            { key: "true", text: "正确" },
            { key: "false", text: "错误" }
          ]
        : [];
  if (value.type === "single" && options.length < 2) {
    formMessage.value = "单选题至少需要两个有效选项。";
    return;
  }
  if (
    value.type === "single" &&
    !options.some((option) => option.key === value.choiceAnswer.trim())
  ) {
    formMessage.value = "正确选项必须与一个选项编号一致。";
    return;
  }
  saving.value = true;
  formMessage.value = "";
  const payload: TeacherQuestionInput = {
    id: value.id.trim(),
    chapterNumber: value.chapterNumber,
    type: value.type,
    stem: value.stem.trim(),
    options,
    answer: answerForDraft(value),
    answerText: value.answerText.trim(),
    explanation: value.explanation.trim(),
    difficulty: value.difficulty,
    status: value.status
  };
  try {
    await saveTeacherQuestion(payload.id, payload);
    closeDialog();
    await load();
    message.value = "题目已保存。";
  } catch (error) {
    formMessage.value =
      error instanceof Error ? error.message : "题目保存失败。";
  } finally {
    saving.value = false;
  }
}

async function changeStatus(
  question: TeacherQuestion,
  event: Event
) {
  const status = (event.target as HTMLSelectElement)
    .value as TeacherQuestionStatus;
  updatingId.value = question.id;
  message.value = "";
  try {
    await updateTeacherQuestionStatus(question.id, status);
    await load();
    message.value = `题目状态已改为${questionStatusLabels[status]}。`;
  } catch (error) {
    (event.target as HTMLSelectElement).value = question.status;
    message.value =
      error instanceof Error ? error.message : "题目状态更新失败。";
  } finally {
    updatingId.value = "";
  }
}

async function exportQuestions() {
  message.value = "";
  try {
    const data = await exportTeacherQuestions();
    const normalized = data.map((question) => ({
      id: question.id,
      chapterNumber: question.chapter_number,
      type: question.type,
      stem: question.stem,
      options: question.options ?? [],
      answer: question.answer,
      answerText: question.answer_text,
      explanation: question.explanation,
      difficulty: question.difficulty,
      status: question.status
    }));
    const blob = new Blob([JSON.stringify(normalized, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `microeconomics-questions-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    message.value = `已导出 ${data.length} 道题目。`;
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "题目导出失败。";
  }
}

function normalizeImportItem(value: unknown) {
  if (!value || typeof value !== "object") {
    return value;
  }
  const item = value as Record<string, unknown>;
  return {
    id: item.id,
    chapterNumber: item.chapterNumber ?? item.chapter_number,
    type: item.type,
    stem: item.stem,
    options: item.options ?? [],
    answer: item.answer ?? null,
    answerText: item.answerText ?? item.answer_text,
    explanation: item.explanation,
    difficulty: item.difficulty ?? "基础",
    status: item.status ?? "published"
  };
}

async function importQuestions(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file || importing.value) {
    return;
  }
  importing.value = true;
  message.value = "";
  try {
    const parsed = JSON.parse(await file.text()) as unknown;
    if (!Array.isArray(parsed)) {
      throw new Error("导入文件必须是题目数组。");
    }
    const payload = parsed.map(normalizeImportItem);
    const response = await importTeacherQuestions(payload);
    await load(1);
    message.value = `已导入 ${response.imported} 道题目。`;
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : "题目导入失败。";
  } finally {
    importing.value = false;
    if (fileInput.value) {
      fileInput.value.value = "";
    }
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <section>
    <PageHeader
      title="题库管理"
      lead="筛选、编辑和上下架题目。归档题目不会进入学生练习。"
    >
      <template #actions>
        <button
          type="button"
          class="button button-secondary button-small"
          @click="exportQuestions"
        >
          <AppIcon name="download" :size="14" />
          导出
        </button>
        <label class="button button-secondary button-small">
          <AppIcon name="file" :size="14" />
          {{ importing ? "导入中" : "导入" }}
          <input
            ref="fileInput"
            class="visually-hidden"
            type="file"
            accept="application/json"
            :disabled="importing"
            @change="importQuestions"
          >
        </label>
        <button type="button" class="button button-small" @click="openNewQuestion">
          <AppIcon name="plus" :size="14" />
          新建题目
        </button>
      </template>
    </PageHeader>

    <form class="teacher-filter-bar" @submit.prevent="load(1)">
      <label>
        <span>关键词</span>
        <input
          v-model="filters.search"
          type="search"
          placeholder="题目编号、题干或解析"
        >
      </label>
      <label>
        <span>章节</span>
        <select v-model="filters.chapter">
          <option value="">全部章节</option>
          <option
            v-for="chapter in bankChapters"
            :key="chapter.id"
            :value="chapter.id"
          >
            {{ chapter.shortTitle }}
          </option>
        </select>
      </label>
      <label>
        <span>类型</span>
        <select v-model="filters.type">
          <option value="">全部类型</option>
          <option value="term">名词解释</option>
          <option value="single">单选题</option>
          <option value="judge">判断题</option>
          <option value="short">简答题</option>
          <option value="calculation">计算题</option>
        </select>
      </label>
      <label>
        <span>状态</span>
        <select v-model="filters.status">
          <option value="">全部状态</option>
          <option value="draft">草稿</option>
          <option value="published">已发布</option>
          <option value="archived">已归档</option>
        </select>
      </label>
      <div class="teacher-filter-actions">
        <button type="submit" class="button button-small">筛选</button>
        <button
          type="button"
          class="button button-secondary button-small"
          @click="resetFilters"
        >
          重置
        </button>
      </div>
    </form>

    <p v-if="message" class="teacher-message" role="status">{{ message }}</p>

    <section class="teacher-panel">
      <header class="teacher-panel-head">
        <div>
          <h2>题目列表</h2>
          <p>共 {{ result.total }} 道题。</p>
        </div>
      </header>
      <p v-if="loading" class="teacher-loading">正在加载题库</p>
      <div v-else-if="!result.items.length" class="teacher-empty">
        当前条件下没有题目。
      </div>
      <div v-else class="teacher-table-wrap">
        <table class="teacher-table">
          <thead>
            <tr>
              <th scope="col">题目</th>
              <th scope="col">章节</th>
              <th scope="col">类型</th>
              <th scope="col">难度</th>
              <th scope="col">状态</th>
              <th scope="col">更新时间</th>
              <th scope="col">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="question in result.items" :key="question.id">
              <td class="teacher-question-cell">
                <strong>{{ question.stem }}</strong>
                <small>{{ question.id }}，版本 {{ question.version }}</small>
              </td>
              <td>{{ chapterLabel(question.chapter_id, question.chapter_number) }}</td>
              <td>{{ questionTypeLabels[question.type] }}</td>
              <td>{{ question.difficulty }}</td>
              <td>
                <select
                  class="teacher-status-select"
                  :value="question.status"
                  :disabled="updatingId === question.id"
                  :aria-label="`${question.id} 的发布状态`"
                  @change="changeStatus(question, $event)"
                >
                  <option value="draft">草稿</option>
                  <option value="published">已发布</option>
                  <option value="archived">已归档</option>
                </select>
              </td>
              <td>{{ formatDateTime(question.updated_at) }}</td>
              <td>
                <button
                  type="button"
                  class="teacher-text-button"
                  @click="editQuestion(question)"
                >
                  编辑
                  <AppIcon name="chevron-right" :size="13" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <AdminPagination
        :page="result.page"
        :page-size="result.pageSize"
        :total="result.total"
        :busy="loading"
        @change="load"
      />
    </section>

    <dialog
      ref="dialog"
      class="teacher-dialog teacher-question-dialog"
      aria-labelledby="question-dialog-title"
      @click="dismissDialog"
      @close="handleDialogClose"
    >
      <form v-if="draft" class="teacher-dialog-form" @submit.prevent="saveDraft">
        <header>
          <div>
            <span>{{ questionTypeLabels[draft.type] }}</span>
            <h2 id="question-dialog-title">
              {{ isEditing ? "编辑题目" : "新建题目" }}
            </h2>
          </div>
          <button
            type="button"
            class="teacher-icon-button"
            aria-label="关闭题目编辑"
            @click="closeDialog"
          >
            <AppIcon name="close" :size="18" />
          </button>
        </header>

        <div class="teacher-form-grid">
          <label class="teacher-field teacher-field-wide">
            <span>题目编号</span>
            <input
              v-model="draft.id"
              type="text"
              maxlength="160"
              :disabled="isEditing"
              required
            >
          </label>
          <label class="teacher-field">
            <span>章节</span>
            <select v-model.number="draft.chapterNumber">
              <option
                v-for="chapter in bankChapters"
                :key="chapter.id"
                :value="Number(chapter.id.slice(-2))"
              >
                {{ chapter.shortTitle }}
              </option>
            </select>
          </label>
          <label class="teacher-field">
            <span>题型</span>
            <select v-model="draft.type">
              <option value="term">名词解释</option>
              <option value="single">单选题</option>
              <option value="judge">判断题</option>
              <option value="short">简答题</option>
              <option value="calculation">计算题</option>
            </select>
          </label>
          <label class="teacher-field">
            <span>难度</span>
            <select v-model="draft.difficulty">
              <option value="基础">基础</option>
              <option value="提高">提高</option>
            </select>
          </label>
          <label class="teacher-field">
            <span>状态</span>
            <select v-model="draft.status">
              <option value="draft">草稿</option>
              <option value="published">已发布</option>
              <option value="archived">已归档</option>
            </select>
          </label>
          <label class="teacher-field teacher-field-wide">
            <span>题干</span>
            <textarea v-model="draft.stem" rows="4" required />
          </label>
        </div>

        <fieldset v-if="draft.type === 'single'" class="teacher-option-editor">
          <legend>选项</legend>
          <div
            v-for="(option, index) in draft.options"
            :key="index"
            class="teacher-option-row"
          >
            <input
              v-model="option.key"
              type="text"
              maxlength="20"
              aria-label="选项编号"
            >
            <input
              v-model="option.text"
              type="text"
              aria-label="选项内容"
            >
            <button
              type="button"
              aria-label="删除选项"
              :disabled="draft.options.length <= 2"
              @click="removeOption(index)"
            >
              <AppIcon name="close" :size="14" />
            </button>
          </div>
          <button
            type="button"
            class="teacher-text-button"
            @click="addOption"
          >
            <AppIcon name="plus" :size="13" />
            添加选项
          </button>
        </fieldset>

        <div class="teacher-form-grid">
          <label
            v-if="draft.type === 'single'"
            class="teacher-field"
          >
            <span>正确选项编号</span>
            <input
              v-model="draft.choiceAnswer"
              type="text"
              maxlength="20"
            >
          </label>
          <label
            v-else-if="draft.type === 'judge'"
            class="teacher-field"
          >
            <span>正确答案</span>
            <select v-model="draft.judgeAnswer">
              <option :value="true">正确</option>
              <option :value="false">错误</option>
            </select>
          </label>
          <label class="teacher-field teacher-field-wide">
            <span>参考答案</span>
            <textarea v-model="draft.answerText" rows="3" required />
          </label>
          <label class="teacher-field teacher-field-wide">
            <span>解析</span>
            <textarea v-model="draft.explanation" rows="8" required />
          </label>
        </div>

        <p class="teacher-form-status" role="status">{{ formMessage }}</p>
        <footer>
          <button
            type="button"
            class="button button-secondary button-small"
            @click="closeDialog"
          >
            取消
          </button>
          <button
            type="submit"
            class="button button-small"
            :disabled="saving"
          >
            {{ saving ? "保存中" : "保存题目" }}
          </button>
        </footer>
      </form>
    </dialog>
  </section>
</template>
