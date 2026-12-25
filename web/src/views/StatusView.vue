<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { getSiteStatus } from "@/api/status";
import AppIcon from "@/components/AppIcon.vue";
import BrandLogo from "@/components/BrandLogo.vue";
import StatusArchitecture from "@/components/StatusArchitecture.vue";
import StatusTrafficChart from "@/components/StatusTrafficChart.vue";
import type { SiteStatus } from "@/types/status";
import {
  formatBytes,
  formatCompactNumber,
  formatDate,
  formatRate,
  formatStatusTime,
  formatUptime,
  serviceStatusLabel
} from "@/utils/statusFormat";

const status = ref<SiteStatus | null>(null);
const loading = ref(true);
const refreshing = ref(false);
const error = ref("");
let timer: ReturnType<typeof setInterval> | undefined;

const operationalCount = computed(
  () =>
    status.value?.services.filter(
      (service) => service.status === "operational"
    ).length ?? 0
);
const overallLabel = computed(() => {
  if (!status.value) {
    return error.value ? "暂时不可用" : "加载中";
  }
  return status.value.overallStatus === "operational" ? "运行正常" : "部分降级";
});
const memoryPercent = computed(
  () => status.value?.system.memory.usedPercent ?? 0
);
const diskPercent = computed(
  () => status.value?.system.disk?.usedPercent ?? 0
);

let inFlight = false;

async function load(initial = false) {
  if (inFlight) {
    return;
  }
  inFlight = true;
  if (initial) {
    loading.value = true;
  } else {
    refreshing.value = true;
  }
  error.value = "";
  try {
    status.value = await getSiteStatus();
  } catch (loadError) {
    error.value =
      loadError instanceof Error
        ? loadError.message
        : "无法读取站点运行状态。";
  } finally {
    inFlight = false;
    loading.value = false;
    refreshing.value = false;
  }
}

onMounted(() => {
  void load(true);
  timer = setInterval(() => void load(), 15_000);
});

onUnmounted(() => {
  if (timer) {
    clearInterval(timer);
  }
});
</script>

<template>
  <main id="main-content" class="status-page">
    <div class="status-ground" aria-hidden="true" />

    <header class="status-topbar">
      <RouterLink class="status-brand" to="/">
        <span class="status-brand-mark"><BrandLogo /></span>
        <span>
          <strong>微观经济学</strong>
          <small>系统状态</small>
        </span>
      </RouterLink>
      <div class="status-topbar-actions">
        <span class="live-indicator"><i />自动刷新</span>
        <button
          type="button"
          class="status-refresh"
          :disabled="refreshing"
          @click="load()"
        >
          <AppIcon name="reset" :size="14" />
          {{ refreshing ? "刷新中" : "刷新" }}
        </button>
        <RouterLink class="status-back" to="/">
          返回学习工作台
          <AppIcon name="arrow-right" :size="14" />
        </RouterLink>
      </div>
    </header>

    <section class="status-intro">
      <div>
        <p class="status-eyebrow">SERVICE STATUS</p>
        <h1>站点状态</h1>
        <p>
          查看网站架构、服务健康、服务器资源和最近网络吞吐。
        </p>
        <div class="status-hero-meta">
          <span>{{ status?.site.domain ?? "microecon.cc.cd" }}</span>
          <span>{{ status?.site.ip ?? "115.29.188.27" }}</span>
          <span>{{ status?.site.environment ?? "production" }}</span>
        </div>
      </div>
      <aside class="overall-state" :class="status?.overallStatus ?? 'loading'">
        <span class="overall-dot" aria-hidden="true" />
        <span>
          <small>整体状态</small>
          <strong>{{ overallLabel }}</strong>
          <em v-if="status">{{ formatStatusTime(status.generatedAt) }}</em>
        </span>
      </aside>
    </section>

    <p v-if="error" class="status-error" role="status">{{ error }}</p>
    <p v-if="loading" class="status-loading">
      <i />
      正在读取服务器运行状态
    </p>

    <template v-if="status">
      <StatusArchitecture :status="status" />

      <section class="metric-grid" aria-label="核心运行指标">
        <article class="metric-card">
          <span>服务器运行时长</span>
          <strong>{{ formatUptime(status.uptime.serverSeconds) }}</strong>
          <small>API 已运行 {{ formatUptime(status.uptime.apiSeconds) }}</small>
        </article>
        <article class="metric-card">
          <span>实时带宽</span>
          <strong>{{ formatRate(status.network.currentRxBps) }}</strong>
          <small>
            出站 {{ formatRate(status.network.currentTxBps) }}，累计接收
            {{ formatBytes(status.network.receivedBytes) }}
          </small>
        </article>
        <article class="metric-card">
          <span>CPU 使用率</span>
          <strong>{{ status.system.cpuUsagePercent }}%</strong>
          <small>
            {{ status.system.cpuCount }} 核，负载
            {{ status.system.loadAverage[0] ?? 0 }}
          </small>
        </article>
        <article class="metric-card">
          <span>可用服务</span>
          <strong>{{ operationalCount }} / {{ status.services.length }}</strong>
          <small>API、数据库、缓存、媒体和 AI</small>
        </article>
      </section>

      <div class="status-dashboard">
        <StatusTrafficChart :samples="status.network.samples" />

        <section class="service-panel">
          <header>
            <div>
              <p>服务健康</p>
              <h2>依赖状态</h2>
            </div>
            <span>{{ status.services.length }} 项</span>
          </header>
          <ol>
            <li
              v-for="service in status.services"
              :key="service.id"
              :class="service.status"
            >
              <span class="service-dot" aria-hidden="true" />
              <span>
                <strong>{{ service.label }}</strong>
                <small>{{ service.detail }}</small>
              </span>
              <span class="service-meta">
                <small>{{ serviceStatusLabel(service.status) }}</small>
                <em v-if="service.latencyMs !== null">
                  {{ service.latencyMs }} ms
                </em>
              </span>
            </li>
          </ol>
        </section>
      </div>

      <section class="resource-layout" aria-label="服务器资源">
        <article class="resource-card">
          <div
            class="resource-gauge"
            :style="{ '--gauge-value': `${memoryPercent * 3.6}deg` }"
          >
            <span>{{ status.system.memory.usedPercent }}%</span>
          </div>
          <div>
            <p>内存使用</p>
            <strong>{{ formatBytes(status.system.memory.usedBytes) }}</strong>
            <small>总量 {{ formatBytes(status.system.memory.totalBytes) }}</small>
          </div>
        </article>
        <article class="resource-card">
          <div
            class="resource-gauge"
            :style="{ '--gauge-value': `${diskPercent * 3.6}deg` }"
          >
            <span>{{ diskPercent }}%</span>
          </div>
          <div>
            <p>磁盘使用</p>
            <strong>{{ formatBytes(status.system.disk?.usedBytes ?? 0) }}</strong>
            <small>
              可用 {{ formatBytes(status.system.disk?.freeBytes ?? 0) }}
            </small>
          </div>
        </article>
        <article class="resource-card resource-stack">
          <div>
            <p>Node.js</p>
            <strong>{{ status.system.nodeVersion }}</strong>
          </div>
          <div>
            <p>系统内核</p>
            <strong>{{ status.system.platform }} {{ status.system.release }}</strong>
          </div>
        </article>
      </section>

      <section class="data-strip" aria-label="业务数据规模">
        <article>
          <span>学生账号</span>
          <strong>{{ formatCompactNumber(status.data.students) }}</strong>
        </article>
        <article>
          <span>已发布题目</span>
          <strong>{{ formatCompactNumber(status.data.questions) }}</strong>
        </article>
        <article>
          <span>答题记录</span>
          <strong>{{ formatCompactNumber(status.data.attempts) }}</strong>
        </article>
        <article>
          <span>图表记录</span>
          <strong>{{ formatCompactNumber(status.data.chartRecords) }}</strong>
        </article>
        <article>
          <span>视频学习记录</span>
          <strong>{{ formatCompactNumber(status.data.videoProgress) }}</strong>
        </article>
      </section>

      <div class="status-lower-grid">
        <section class="status-panel">
          <header>
            <div>
              <p>证书</p>
              <h2>HTTPS 安全</h2>
            </div>
          </header>
          <ul class="certificate-list">
            <li
              v-for="certificate in status.certificates"
              :key="certificate.host"
              :class="certificate.status"
            >
              <span>
                <strong>{{ certificate.label }}</strong>
                <small>{{ certificate.host }}，{{ certificate.issuer }}</small>
              </span>
              <span>
                <strong>{{ certificate.daysRemaining }} 天</strong>
                <small>{{ formatDate(certificate.expiresAt) }} 到期</small>
              </span>
            </li>
          </ul>
        </section>

        <section class="status-panel">
          <header>
            <div>
              <p>版本</p>
              <h2>部署记录</h2>
            </div>
          </header>
          <dl class="deployment-list">
            <div>
              <dt>提交</dt>
              <dd>{{ status.deployment?.commit ?? "未读取" }}</dd>
            </div>
            <div>
              <dt>发布日期</dt>
              <dd>{{ status.deployment?.date ?? "未读取" }}</dd>
            </div>
            <div>
              <dt>提交说明</dt>
              <dd>{{ status.deployment?.title ?? "未读取" }}</dd>
            </div>
            <div>
              <dt>网络接口</dt>
              <dd>{{ status.network.interface }}</dd>
            </div>
          </dl>
        </section>
      </div>
    </template>

    <footer class="status-footer">
      <span>自动刷新间隔 15 秒</span>
      <span v-if="status">最后更新 {{ formatStatusTime(status.generatedAt) }}</span>
      <RouterLink to="/">返回学习工作台</RouterLink>
    </footer>
  </main>
</template>

<style scoped>
.status-page {
  position: relative;
  min-height: 100dvh;
  padding: 0 28px 34px;
  color: var(--ink);
  background: var(--paper);
}

.status-ground {
  position: fixed;
  z-index: 0;
  inset: 0;
  pointer-events: none;
  background: transparent;
}

.status-topbar,
.status-intro,
.metric-grid,
.status-dashboard,
.resource-layout,
.data-strip,
.status-lower-grid,
.status-footer,
.status-loading,
.status-error {
  position: relative;
  z-index: 1;
  width: min(var(--scene-max), 100%);
  margin-inline: auto;
}

.status-topbar {
  display: flex;
  min-height: 72px;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  border-bottom: 1px solid var(--line);
}

.status-brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
}

.status-brand-mark {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
}

.status-brand > span:last-child {
  display: grid;
  gap: 0;
}

.status-brand strong {
  font-size: 15px;
  font-weight: 650;
}

.status-brand small {
  color: var(--muted);
  font-size: 12px;
}

.status-topbar-actions {
  display: flex;
  align-items: center;
  gap: 13px;
  color: var(--muted);
  font-size: 12px;
}

.live-indicator {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.live-indicator i {
  width: 6px;
  height: 6px;
  background: var(--profit);
  border-radius: 50%;
  animation: status-pulse 2.2s ease-in-out infinite;
}

.status-refresh {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  color: var(--muted);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12px;
}

.status-refresh:hover {
  color: var(--ink);
  border-color: var(--line-strong);
}

.status-refresh:disabled {
  cursor: wait;
  opacity: 0.55;
}

.status-back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ink);
  font-weight: 600;
}

.status-back:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}

.status-intro {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 28px;
  align-items: end;
  padding: 36px 0 22px;
}

.status-eyebrow {
  margin: 0 0 8px;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
  letter-spacing: 0.08em;
}

.status-intro h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(28px, 3.6vw, 38px);
  letter-spacing: -0.025em;
  line-height: 1.1;
}

.status-intro > div > p:not(.status-eyebrow) {
  margin: 10px 0 0;
  color: var(--muted);
  font-size: 14px;
}

.status-hero-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.status-hero-meta span {
  padding: 3px 8px;
  color: var(--muted);
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 12px;
}

.overall-state {
  display: flex;
  min-width: 230px;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.overall-state.degraded {
  background: var(--supply-soft);
  border-color: var(--supply);
}

.overall-dot {
  width: 9px;
  height: 9px;
  flex: none;
  background: var(--profit);
  border-radius: 50%;
  box-shadow: 0 0 0 4px rgba(5, 150, 105, 0.14);
}

.overall-state.degraded .overall-dot {
  background: var(--ochre);
  box-shadow: 0 0 0 4px rgba(180, 83, 9, 0.14);
}

.overall-state > span:last-child {
  display: grid;
  gap: 1px;
}

.overall-state small {
  color: var(--muted);
  font-size: 12px;
}

.overall-state strong {
  font-family: var(--font-display);
  font-size: 19px;
}

.overall-state em {
  color: var(--muted);
  font-size: 12px;
  font-style: normal;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.metric-card {
  display: grid;
  min-height: 118px;
  align-content: space-between;
  gap: 8px;
  padding: 14px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.metric-card > span {
  color: var(--muted);
  font-size: 12px;
}

.metric-card > strong {
  overflow: hidden;
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: clamp(20px, 2.2vw, 25px);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.metric-card > small {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.45;
}

.status-dashboard {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(300px, 0.75fr);
  gap: 10px;
  margin-top: 10px;
}

.service-panel,
.status-panel {
  min-width: 0;
  padding: 16px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.service-panel > header,
.status-panel > header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}

.service-panel header p,
.status-panel header p {
  margin: 0 0 3px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.service-panel h2,
.status-panel h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 19px;
}

.service-panel header > span {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
}

.service-panel ol {
  padding: 0;
  margin: 0;
  list-style: none;
}

.service-panel li {
  display: grid;
  grid-template-columns: 7px minmax(0, 1fr) auto;
  gap: 9px;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}

.service-panel li:last-child {
  border-bottom: 0;
}

.service-dot {
  width: 6px;
  height: 6px;
  background: #88948c;
  border-radius: 50%;
}

.service-panel li.operational .service-dot {
  background: var(--profit);
}

.service-panel li.degraded .service-dot {
  background: var(--ochre);
}

.service-panel li.offline .service-dot {
  background: var(--loss);
}

.service-panel li > span:nth-child(2) {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.service-panel li strong {
  font-size: 13px;
  font-weight: 600;
}

.service-panel li small {
  overflow: hidden;
  color: var(--muted);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.service-meta {
  display: grid;
  justify-items: end;
  gap: 2px;
}

.service-meta em {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
  font-style: normal;
}

.resource-layout {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 10px;
}

.resource-card {
  display: flex;
  min-height: 108px;
  align-items: center;
  gap: 13px;
  padding: 14px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.resource-gauge {
  display: grid;
  width: 58px;
  height: 58px;
  flex: none;
  place-items: center;
  background: conic-gradient(
    var(--forest) var(--gauge-value),
    var(--line) 0
  );
  border-radius: 50%;
}

.resource-gauge span {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  color: var(--ink);
  background: var(--paper-strong);
  border-radius: 50%;
  font-family: var(--font-mono);
  font-size: 12px;
}

.resource-card > div:last-child {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.resource-card p {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
}

.resource-card strong {
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 15px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.resource-card small {
  color: var(--muted);
  font-size: 12px;
}

.resource-stack {
  align-items: start;
  flex-direction: column;
  gap: 8px;
}

.resource-stack > div {
  display: grid;
  gap: 2px;
}

.data-strip {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 1px;
  padding: 1px;
  margin-top: 10px;
  overflow: hidden;
  background: var(--line);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.data-strip article {
  display: grid;
  gap: 4px;
  padding: 12px;
  background: var(--paper-strong);
}

.data-strip span {
  color: var(--muted);
  font-size: 12px;
}

.data-strip strong {
  font-family: var(--font-mono);
  font-size: 19px;
  font-weight: 600;
}

.status-lower-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 10px;
}

.certificate-list {
  display: grid;
  padding: 0;
  margin: 0;
  list-style: none;
}

.certificate-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 11px 0;
  border-bottom: 1px solid var(--line);
}

.certificate-list li:last-child {
  border-bottom: 0;
}

.certificate-list li > span {
  display: grid;
  gap: 2px;
}

.certificate-list li > span:last-child {
  justify-items: end;
}

.certificate-list strong {
  font-size: 12.5px;
  font-weight: 600;
}

.certificate-list small {
  color: var(--muted);
  font-size: 12px;
}

.certificate-list li.expiring strong:last-child {
  color: var(--ochre);
}

.deployment-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  padding: 0;
  margin: 10px 0 0;
  background: var(--line);
}

.deployment-list > div {
  padding: 10px;
  background: var(--paper-strong);
}

.deployment-list dt {
  color: var(--muted);
  font-size: 12px;
}

.deployment-list dd {
  overflow: hidden;
  margin: 3px 0 0;
  color: var(--ink-soft);
  font-family: var(--font-mono);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 16px;
  padding-top: 17px;
  margin-top: 18px;
  color: var(--muted);
  border-top: 1px solid var(--line);
  font-size: 12px;
}

.status-footer a {
  color: var(--forest);
}

.status-loading,
.status-error {
  display: flex;
  min-height: 140px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--muted);
  font-size: 12px;
}

.status-loading i {
  width: 7px;
  height: 7px;
  background: var(--forest);
  border-radius: 50%;
  animation: status-pulse 1.8s ease-in-out infinite;
}

.status-error {
  color: var(--loss);
}

@keyframes status-pulse {
  50% {
    opacity: 0.35;
    transform: scale(0.7);
  }
}

@media (max-width: 980px) {
  .metric-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .status-dashboard {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .status-page {
    padding-inline: 16px;
  }

  .status-intro {
    grid-template-columns: 1fr;
    gap: 16px;
    padding-top: 32px;
  }

  .status-topbar-actions .live-indicator,
  .status-back {
    display: none;
  }

  .resource-layout,
  .status-lower-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .resource-stack {
    flex-direction: row;
    align-items: center;
    gap: 22px;
  }

  .data-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .status-footer {
    align-items: flex-start;
    flex-direction: column;
    gap: 4px;
  }
}

@media (max-width: 430px) {
  .metric-grid,
  .data-strip,
  .deployment-list {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .live-indicator i,
  .status-loading i {
    animation: none;
  }
}
</style>
