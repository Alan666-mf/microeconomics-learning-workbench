# 服务器与部署说明

## 用途与访问

- 服务器：`115.29.188.27`
- 系统：Ubuntu 24.04，2 vCPU，1.6 GiB 内存，40 GB 磁盘
- 定位：本项目专用，不再承载代理、面板或其他旧站点
- 本机 SSH 别名：`aliyun-115`
- 登录密码、私钥和 Token 不进入本仓库

服务器已经配置只读 Deploy Key，可直接拉取本私有仓库：

```text
仓库目录：/opt/microeconomics-learning-workbench
Git 别名：github-microeconomics
Deploy Key：/root/.ssh/microeconomics_deploy_ed25519
```

## 当前资源状态

- 已新增并启用 2 GiB `/swapfile`，并写入 `/etc/fstab`。
- Swap 参数：`vm.swappiness=10`、`vm.vfs_cache_pressure=50`。
- 持久化配置：`/etc/sysctl.d/99-microecon-workbench.conf`，并在阿里云原有的
  `/etc/sysctl.conf` 中同步修正了 `vm.swappiness`。
- 当前监听端口：`22`（SSH）与 `80`（Nginx）。
- Node.js 24 安装在 `/usr/local/lib/nodejs/`，通过 `/usr/local/bin/node` 暴露。
- `443` 已释放，当前未提供 TLS 服务。
- Docker 服务保留但无运行中的容器。

检查命令：

```bash
free -h
swapon --show
sysctl vm.swappiness vm.vfs_cache_pressure
ss -lntp
```

## 全量配置备份

重置服务器前已经打包旧配置：

```text
/root/project-backups/20261118-project-reset/configs.tar.gz
/root/project-backups/20261118-project-reset/SHA256SUMS
```

备份 SHA-256：

```text
35b7822c1d94ddc419c026b815b8ac3c422e8746f937ca82ee413bafa5d59692
```

本机另存一份于：

```text
<local-backup-dir>/
```

## 已清理的旧环境

- 已停止、禁用并删除 x-ui、Xray 与 SNI Gate。
- 已删除对应 systemd 单元、程序和配置目录。
- 已停止并禁用 MySQL、PHP 8.3 FPM、1Panel 与 tuned；软件包仍保留在磁盘。
- 已移除旧代理订阅入口和订阅文件，相关配置包含在备份中。
- 已删除 Nginx 默认站点，改由本仓库中的站点配置提供首屏。

## 部署链路

Nginx 站点文件由仓库维护：

```text
infra/nginx/microeconomics-learning-workbench.conf
```

应用源码与构建：

```text
web/
web/dist/
```

部署脚本：

```bash
/opt/microeconomics-learning-workbench/scripts/deploy.sh
```

它会按需执行 `npm ci`、构建 Vue 应用，把 Nginx 配置安装到
`/etc/nginx/sites-available/`，检查配置后平滑重载 Nginx。`dist/` 不进入 Git，
由服务器在拉取源码后重新构建。

## 课程视频媒体

课程视频不进入 Git 仓库，存放在服务器独立媒体目录：

```text
/srv/microeconomics-media/videos
```

公网访问：

```text
https://115.29.188.27/media/videos/
https://115.29.188.27/media/videos/manifest.json
https://115.29.188.27/media/videos/manifest.csv
https://115.29.188.27/media/videos/urls.txt
```

当前包含 36 个 1280x720 MP4，总时长约 13.72 小时。文件使用
`micro-chXX-YY.mp4` 稳定编号，索引页提供在线播放和下载链接。
Nginx 静态媒体路由支持 HTTP Range，可直接拖动播放。

## 自动同步

仓库提供 `microeconomics-workbench-sync.service` 与对应 timer。timer 每两分钟检查
`origin/main`，只在服务器工作区干净时执行快进拉取；有更新后自动运行部署脚本。

查看状态：

```bash
systemctl status microeconomics-workbench-sync.timer
journalctl -u microeconomics-workbench-sync.service -n 50 --no-pager
```

手动立即同步：

```bash
/opt/microeconomics-learning-workbench/scripts/server-pull.sh
```

从本机触发也可以执行：

```powershell
ssh aliyun-115 '/opt/microeconomics-learning-workbench/scripts/server-pull.sh'
```

服务器工作区必须保持只读部署副本。若检测到未提交改动，同步会停止，避免覆盖
服务器端手工修改。

## 健康检查

```bash
curl -fsS http://127.0.0.1/healthz
curl -I http://127.0.0.1/
```

公网访问地址：

```text
http://115.29.188.27/
```

SPA 路由由 Nginx 回退到 `index.html`，因此直接打开
`/lab/tax-incidence`、`/lab/monopoly` 或 `/lab/consumer-choice` 均可访问。

公网浏览器回归：

```powershell
cd web
npm run test:public
```

## 待处理

- 当前没有域名，也未启用 HTTPS。
- 若后续加入账号密码，必须先解决无域名条件下的传输安全，不能通过明文 HTTP
  提交凭据。
- UFW 当前未启用；云厂商安全组仍是外层访问控制。调整防火墙前需确认安全组规则，
  避免误封 SSH。

## 首次联调结果

2026-11-18 已验证：

- 私有仓库可通过服务器 Deploy Key 拉取。
- systemd 同步服务可以拉取 `origin/main` 并完成 Nginx 部署。
- `http://115.29.188.27/` 与 `/healthz` 返回 200。
- 原 `/sub`、`/sub.txt`、`/sub.yaml` 入口均返回 404。
- 备份压缩包校验值和重置前一致。

## 重启与恢复验证

2026-11-18 已完成服务器重启：

- Nginx、SSH、Docker 与项目同步 timer 均正常恢复。
- `vm.swappiness` 重启后保持为 10，2 GiB swap 自动挂载。
- 清理了旧 Xray 留下的 Fail2Ban `3x-ipl` jail；配置文件移入重置备份目录。
- Fail2Ban 已恢复运行，当前启用 `sshd` jail，系统没有 failed unit。
- `http://115.29.188.27/healthz` 在重启后继续返回 200。

## Web 构建运行环境

2026-11-18 已安装 Node.js 24.22.3（官方 linux-x64 包，SHA-256 校验通过）。
服务器首次构建会安装 `web/package-lock.json` 锁定的依赖。构建内存上限设为 768 MB，
并使用 2 GiB swap 吸收短时峰值。
