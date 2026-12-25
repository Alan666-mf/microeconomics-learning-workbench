<script setup lang="ts">
import { computed, ref } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import { bookChapters } from "@/data/book";
import { courseVideos } from "@/data/courseVideos";
import { glossaryTerms } from "@/data/glossary";
import { bankQuestions } from "@/data/questions";
import { scenes } from "@/data/scenes";
import type { SiteStatus } from "@/types/status";

defineProps<{
  status: SiteStatus;
}>();

interface TreeItem {
  id: string;
  name: string;
  kind: "folder" | "file";
  note: string;
  children?: TreeItem[];
}

const tree: TreeItem[] = [
  {
    id: "root",
    name: "microeconomics-learning-workbench",
    kind: "folder",
    note: "项目根目录",
    children: [
      {
        id: "web",
        name: "web",
        kind: "folder",
        note: "Vue 3 学习工作台与独立状态页",
        children: [
          {
            id: "web-src",
            name: "src",
            kind: "folder",
            note: "前端源代码",
            children: [
              {
                id: "web-views",
                name: "views",
                kind: "folder",
                note: "业务页面",
                children: [
                  {
                    id: "view-home",
                    name: "HomeView.vue",
                    kind: "file",
                    note: "总览、继续学习入口、掌握进度与模块入口"
                  },
                  {
                    id: "view-book",
                    name: "BookIndexView.vue",
                    kind: "file",
                    note: `整书学习目录与 ${bookChapters.length} 章课程入口`
                  },
                  {
                    id: "view-chapter",
                    name: "BookChapterView.vue",
                    kind: "file",
                    note: "章节精读、知识点、图表和章节练习"
                  },
                  {
                    id: "view-video",
                    name: "VideoLessonView.vue",
                    kind: "file",
                    note: `${courseVideos.length} 节视频、字幕、知识节点和联动内容`
                  },
                  {
                    id: "view-lab",
                    name: "LabIndexView.vue",
                    kind: "file",
                    note: `按章节浏览 ${scenes.length} 张图表`
                  },
                  {
                    id: "view-generic",
                    name: "GenericSceneView.vue",
                    kind: "file",
                    note: `${scenes.filter((item) => item.renderer === "generic").length} 张通用图表的参数、公式和检查器`
                  },
                  {
                    id: "view-practice-hub",
                    name: "PracticeHubView.vue",
                    kind: "file",
                    note: "练习汇总、自选组卷与分章练习入口"
                  },
                  {
                    id: "view-practice",
                    name: "PracticeView.vue",
                    kind: "file",
                    note: "练习作答、答题卡、解析和结果"
                  },
                  {
                    id: "view-status",
                    name: "StatusView.vue",
                    kind: "file",
                    note: "当前独立运维状态页"
                  },
                  {
                    id: "view-teacher",
                    name: "teacher",
                    kind: "folder",
                    note: "教师管理控制台",
                    children: [
                      {
                        id: "teacher-pages",
                        name: "8 个页面",
                        kind: "file",
                        note: "总览、学生、日志、分析、题库、反馈、公告、控制台"
                      }
                    ]
                  }
                ]
              },
              {
                id: "web-components",
                name: "components",
                kind: "folder",
                note: "图表、公式、导航、检查器和状态可视化组件"
              },
              {
                id: "web-data",
                name: "data",
                kind: "folder",
                note: `教材、${glossaryTerms.length} 个术语、题目、${scenes.length} 张图表和视频索引`
              },
              {
                id: "web-stores",
                name: "stores",
                kind: "folder",
                note: "账号、进度、题库、UI 与学习数据状态"
              },
              {
                id: "web-api",
                name: "api",
                kind: "folder",
                note: "前端请求客户端与状态接口适配"
              },
              {
                id: "web-styles",
                name: "styles",
                kind: "folder",
                note: "全局设计令牌、布局与响应式规则"
              }
            ]
          },
          {
            id: "web-tests",
            name: "tests",
            kind: "folder",
            note: "单元测试、页面回归、场景布局与公网验收"
          },
          {
            id: "web-public",
            name: "public",
            kind: "folder",
            note: "favicon 与静态资源"
          }
        ]
      },
      {
        id: "api",
        name: "api",
        kind: "folder",
        note: "NestJS 后端",
        children: [
          {
            id: "api-modules",
            name: "src",
            kind: "folder",
            note: "按领域拆分的 API 模块",
            children: [
              {
                id: "api-auth",
                name: "auth",
                kind: "folder",
                note: "登录、JWT、刷新令牌、CSRF 与恢复码"
              },
              {
                id: "api-users",
                name: "users",
                kind: "folder",
                note: "学习档案、活动、掌握状态和视频进度"
              },
              {
                id: "api-content",
                name: "questions",
                kind: "folder",
                note: `${bankQuestions.length} 道题、练习集合与章节考试`
              },
              {
                id: "api-attempts",
                name: "attempts",
                kind: "folder",
                note: "答题记录、计分和结果"
              },
              {
                id: "api-admin",
                name: "admin",
                kind: "folder",
                note: "教师端管理、审计和题库编辑"
              },
              {
                id: "api-announcements",
                name: "announcements",
                kind: "folder",
                note: "公告发布、过期和置顶"
              },
              {
                id: "api-ai",
                name: "ai",
                kind: "folder",
                note: "DeepSeek 流式对话、上下文和额度"
              },
              {
                id: "api-status",
                name: "status",
                kind: "folder",
                note: "服务健康、系统资源和网络采样"
              },
              {
                id: "api-infra",
                name: "database, redis, common",
                kind: "folder",
                note: "迁移、缓存、错误处理和公共审计"
              }
            ]
          },
          {
            id: "api-migrations",
            name: "migrations",
            kind: "folder",
            note: "001 至 004 数据库结构与索引"
          }
        ]
      },
      {
        id: "infra",
        name: "infra",
        kind: "folder",
        note: "服务器运行配置",
        children: [
          {
            id: "infra-nginx",
            name: "nginx",
            kind: "folder",
            note: "IP 与域名双入口、API 代理、视频和 ACME 路径"
          },
          {
            id: "infra-systemd",
            name: "systemd",
            kind: "folder",
            note: "API、同步、备份和健康检查服务"
          }
        ]
      },
      {
        id: "scripts",
        name: "scripts",
        kind: "folder",
        note: "自动同步、部署、健康检查和数据库备份"
      },
      {
        id: "docs",
        name: "docs",
        kind: "folder",
        note: "产品方案、运维手册、决策记录和工作日志"
      }
    ]
  }
];

function folderIds(items: TreeItem[]): string[] {
  return items.flatMap((item) => [
    ...(item.kind === "folder" ? [item.id] : []),
    ...(item.children ? folderIds(item.children) : [])
  ]);
}

const allFolderIds = folderIds(tree);
const expandedIds = ref(new Set(allFolderIds));

const flatItems = computed(() => {
  const rows: Array<TreeItem & { depth: number }> = [];
  const walk = (items: TreeItem[], depth: number) => {
    for (const item of items) {
      rows.push({ ...item, depth });
      if (
        item.kind === "folder" &&
        item.children &&
        expandedIds.value.has(item.id)
      ) {
        walk(item.children, depth + 1);
      }
    }
  };
  walk(tree, 0);
  return rows;
});

function toggle(id: string) {
  const next = new Set(expandedIds.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  expandedIds.value = next;
}

function expandAll() {
  expandedIds.value = new Set(allFolderIds);
}

function collapseAll() {
  expandedIds.value = new Set(["root"]);
}
</script>

<template>
  <section class="architecture-section" aria-labelledby="architecture-title">
    <header class="architecture-head">
      <div>
        <p>完整架构</p>
        <h2 id="architecture-title">从请求到数据，再到发布</h2>
        <span>
          浏览器通过 HTTPS 访问 Nginx，Nginx 分发静态页面、API 与课程视频。
          NestJS 读取 PostgreSQL 和 Redis，并连接 DeepSeek。代码由 GitHub Actions
          检查，服务器定时同步并构建发布。
        </span>
      </div>
      <div class="tree-actions">
        <button type="button" @click="expandAll">全部展开</button>
        <button type="button" @click="collapseAll">全部折叠</button>
      </div>
    </header>

    <div class="runtime-flow" aria-label="请求与数据流">
      <span>浏览器</span>
      <i>→</i>
      <span>Nginx 入口</span>
      <i>→</i>
      <span>Vue SPA</span>
      <i>→</i>
      <span>NestJS API</span>
      <i>→</i>
      <span>PostgreSQL / Redis / DeepSeek</span>
    </div>

    <div class="architecture-grid-lines" aria-hidden="true" />
    <div class="project-tree" role="tree" aria-label="项目目录架构">
      <template v-for="item in flatItems" :key="item.id">
        <button
          v-if="item.kind === 'folder'"
          type="button"
          class="tree-row folder"
          role="treeitem"
          :aria-expanded="expandedIds.has(item.id)"
          :style="{ '--depth': item.depth }"
          @click="toggle(item.id)"
        >
          <AppIcon
            class="tree-chevron"
            :class="{ open: expandedIds.has(item.id) }"
            name="chevron-right"
            :size="12"
          />
          <AppIcon
            class="tree-icon"
            :name="expandedIds.has(item.id) ? 'folder-open' : 'folder'"
            :size="15"
          />
          <span class="tree-name">{{ item.name }}</span>
          <span class="tree-note"># {{ item.note }}</span>
        </button>
        <div
          v-else
          class="tree-row file"
          role="treeitem"
          :style="{ '--depth': item.depth }"
        >
          <span class="tree-spacer" />
          <AppIcon class="tree-icon" name="file" :size="14" />
          <span class="tree-name">{{ item.name }}</span>
          <span class="tree-note"># {{ item.note }}</span>
        </div>
      </template>
    </div>

    <div class="release-notes">
      <div>
        <span>发布</span>
        <p>GitHub Actions → 服务器同步 → Vite 与 TypeScript 构建 → Nginx 重载</p>
      </div>
      <div>
        <span>安全</span>
        <p>Let's Encrypt 证书通过 acme.sh 续期，HTTPS 入口保持 HSTS 与 CSP。</p>
      </div>
      <div>
        <span>数据</span>
        <p>
          当前 {{ status.data.students }} 名学生，
          {{ status.data.questions }} 道已发布题目，
          {{ status.data.attempts }} 条练习记录。
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.architecture-section {
  position: relative;
  overflow: hidden;
  padding: 20px;
  margin-top: 12px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: var(--shadow-sm);
}

.architecture-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 15px;
  border-bottom: 1px solid var(--line);
}

.architecture-head p {
  margin: 0 0 5px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.architecture-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
  line-height: 1.25;
}

.architecture-head > div:first-child > span {
  display: block;
  max-width: 760px;
  margin-top: 7px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.65;
}

.tree-actions {
  display: flex;
  flex: none;
  gap: 6px;
}

.tree-actions button {
  min-height: 32px;
  padding: 5px 10px;
  color: var(--ink);
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
}

.tree-actions button:hover {
  background: var(--paper-strong);
  border-color: var(--forest);
}

.runtime-flow {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
  padding: 14px 0;
  color: var(--ink-soft);
  font-family: var(--font-mono);
  font-size: 12px;
}

.runtime-flow span {
  padding: 5px 9px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.runtime-flow i {
  color: var(--ink);
  font-style: normal;
}

.architecture-grid-lines {
  display: none;
}

.project-tree {
  position: relative;
  overflow-x: auto;
  padding: 8px 0;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  scrollbar-width: thin;
}

.tree-row {
  display: flex;
  width: 100%;
  min-width: 680px;
  min-height: 34px;
  align-items: center;
  gap: 6px;
  padding: 4px 12px 4px calc(12px + var(--depth) * 20px);
  color: var(--ink-soft);
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 12px;
  text-align: left;
}

.tree-row:last-child {
  border-bottom: 0;
}

.tree-row.folder {
  cursor: pointer;
}

.tree-row.folder:hover {
  color: var(--ink);
  background: var(--paper-strong);
}

.tree-chevron {
  flex: none;
  color: var(--muted);
  transition: transform 140ms var(--ease-out);
}

.tree-chevron.open {
  transform: rotate(90deg);
}

.tree-icon {
  flex: none;
  color: var(--muted);
}

.tree-spacer {
  width: 12px;
  flex: none;
}

.tree-name {
  flex: none;
  color: var(--ink);
  font-weight: 600;
}

.tree-row.file .tree-name {
  font-weight: 500;
}

.tree-note {
  min-width: 0;
  margin-left: 8px;
  overflow: hidden;
  color: var(--muted);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.release-notes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding-top: 12px;
}

.release-notes > div {
  padding: 10px 12px;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
}

.release-notes span {
  display: block;
  margin-bottom: 3px;
  color: var(--ink);
  font-size: 12px;
  font-weight: 650;
}

.release-notes p {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
}

@media (max-width: 720px) {
  .architecture-section {
    padding: 15px;
  }

  .architecture-head {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;
  }

  .architecture-head h2 {
    font-size: 23px;
  }

  .release-notes {
    grid-template-columns: 1fr;
  }

  .runtime-flow {
    align-items: flex-start;
  }

  .tree-row {
    min-width: 760px;
  }
}
</style>
