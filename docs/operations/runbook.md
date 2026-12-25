# 运维手册

## 服务

- 静态站点与反向代理：`nginx`
- API：`microeconomics-api.service`
- 数据库：`postgresql`
- 缓存与限流：`redis-server`
- 自动同步：`microeconomics-workbench-sync.timer`
- 数据库备份：`microeconomics-backup.timer`
- 健康检查：`microeconomics-healthcheck.timer`

## 常用检查

```bash
systemctl status nginx microeconomics-api postgresql redis-server --no-pager
systemctl list-timers --no-pager
curl -fsS https://115.29.188.27/healthz
curl -fsS https://115.29.188.27/api/health
free -h
df -h /
```

应用密钥保存在 `/etc/microeconomics/api.env`，权限必须为 `600`。
备份加密密钥保存在 `/etc/microeconomics/backup.key`，必须额外复制到安全位置。

## 证书

站点使用 Let's Encrypt 短期 IP 地址证书，有效期约 6 天。
Certbot 自动续期，并通过 `renew_hook` 重载 Nginx。

```bash
certbot certificates
certbot renew --dry-run
systemctl list-timers | grep certbot
```

证书或续期失败时，先检查 80 端口、`.well-known` 路径和 Certbot 日志。

## 域名入口

正式域名是 `microecon.cc.cd`，A 记录指向 `115.29.188.27`。
IP 入口和域名入口分别使用独立证书，共享
`/etc/nginx/snippets/microeconomics-learning-workbench-app.conf` 中的应用规则。

域名证书由 acme.sh 通过 TLS-ALPN-01 签发，原因是大陆服务器会阻断未备案域名的
80 端口请求，HTTP-01 校验无法完成。域名证书位于：

```text
/etc/nginx/certs/microecon.cc.cd/fullchain.pem
/etc/nginx/certs/microecon.cc.cd/privkey.pem
```

acme.sh 已保存停止和启动 Nginx 的 hooks。域名证书续期时会短暂停止 Nginx，
完成 443 端口验证后自动恢复。检查命令：

```bash
/root/.acme.sh/acme.sh --list
grep -E 'Le_PreHook|Le_PostHook|Le_ReloadCmd|Le_Real' \
  /root/.acme.sh/microecon.cc.cd_ecc/microecon.cc.cd.conf
openssl x509 -in /etc/nginx/certs/microecon.cc.cd/fullchain.pem \
  -noout -subject -issuer -dates
```

域名必须使用 `https://microecon.cc.cd` 访问。未备案域名的 HTTP 请求会在到达
Nginx 之前被运营商或云平台拦截，不能依赖 HTTP 自动跳转。`.cd` 后缀通常不在
常规 ICP 网站备案范围内，因此当前部署不能依赖 80 端口恢复。若必须支持 HTTP
首访，需要迁移到境外服务器，或更换可备案域名。

## 站点状态页

公开状态页位于 `/status`，只读取非敏感运行指标。页面每 15 秒调用一次
`GET /api/status`，展示服务健康、运行时长、CPU、内存、磁盘、网络吞吐曲线、
数据规模、证书和当前部署版本。

服务端状态接口使用只读系统信息和现有 Application 数据，不返回环境变量、
数据库连接串、API 密钥、登录令牌或用户隐私数据。网络采样只保留进程内最近
60 个样本，API 重启后自动重新采样。

发现异常时先检查：

```bash
curl -fsS https://microecon.cc.cd/api/status
curl -fsS https://115.29.188.27/api/health
systemctl status nginx microeconomics-api postgresql redis-server --no-pager
```

证书天数来自 Nginx 实际加载的证书文件。应用代码提交信息来自部署目录的 Git
HEAD，不依赖手工维护的版本号。

## 备份

每日备份写入 `/var/backups/microeconomics/daily`，保留 7 份。
周日备份复制到 `weekly`，保留 4 份。备份文件使用 AES-256-CBC 和 PBKDF2 加密，
同时生成 SHA-256 校验文件。

```bash
systemctl start microeconomics-backup.service
journalctl -u microeconomics-backup.service -n 50 --no-pager
ls -lh /var/backups/microeconomics/daily
```

每周将最新加密备份和 `/etc/microeconomics/backup.key` 分开保存到服务器之外。
备份文件与密钥不得放在同一个位置。

## 恢复演练

恢复会覆盖当前数据库。先在临时数据库验证，确认后再切换生产数据库。

```bash
openssl enc -d -aes-256-cbc -pbkdf2 \
  -pass file:/etc/microeconomics/backup.key \
  -in /var/backups/microeconomics/daily/<file>.dump.enc \
  -out /tmp/microecon-restore.dump
pg_restore --list /tmp/microecon-restore.dump | head
```

生产恢复步骤：

```bash
systemctl stop microeconomics-api.service
runuser -u postgres -- dropdb --if-exists microecon_restore
runuser -u postgres -- createdb -O microecon microecon_restore
runuser -u postgres -- pg_restore --clean --if-exists --no-owner \
  -d microecon_restore /tmp/microecon-restore.dump
runuser -u postgres -- psql -d microecon_restore -c 'select count(*) from questions;'
```

确认恢复数据后，再用相同方式覆盖正式数据库并启动 API。每季度至少演练一次。

## 故障处理

- 网站打不开：检查 Nginx、证书、DNS 和 80/443 端口。
- API 不可用：查看 `journalctl -u microeconomics-api.service`，检查 PostgreSQL 与 Redis。
- 内存不足：检查 `docker stats` 与 `systemctl status`，当前没有业务容器时应主要检查 Node、PostgreSQL、Redis。
- 数据库损坏：停止 API，按恢复流程从最近备份恢复。
- 账号被刷：提高 Nginx 与 API 限流，封禁异常 IP，检查 `audit_log`。
- AI 账单异常：将 `/etc/microeconomics/api.env` 中 `AI_ENABLED` 改为 `false`，重启 API。
- 疑似密钥泄露：轮换 JWT、DeepSeek 和数据库密钥，撤销全部刷新令牌，检查审计日志。

## 教师工作台

教师工作台复用 `admin` 角色，入口为 `/admin/dashboard`。
普通学生访问 `/admin` 会返回 404，未登录用户会跳转到登录页。

教师端包含教学总览、学生管理、学生详情、日志、学习分析、题库管理、
内容反馈和公告。所有账号权限、账号状态、题目、反馈和公告的写操作都会写入
`audit_log`，动作为 `admin.*`，同时记录来源 IP 和客户端。

`004_teacher_portal.sql` 新增 `announcements` 表，并为 `audit_log` 增加用户、
动作和 IP 查询索引。API 启动时会自动执行该迁移。

创建或重置教师账号：

```bash
cd /opt/microeconomics-learning-workbench/api
set -a
source /etc/microeconomics/api.env
set +a
npm run create-admin -- <username> <password> "<displayName>"
```

教师端只读与公告写入需使用管理员账号验收：

```bash
cd /opt/microeconomics-learning-workbench/web
TEACHER_USERNAME=<username> \
TEACHER_PASSWORD=<password> \
BASE_URL=https://115.29.188.27 \
npm run test:teacher-api
```

题目被归档后不会进入学生练习集合。服务启动时的题库种子只补充缺失题目，
不会覆盖教师编辑过的题干、答案或解析。公告只向登录用户返回已发布且未过期的记录，
并按照置顶和时间倒序显示。

## 发布与回滚

服务器只从 Git 拉取代码。发布由同步服务执行前端构建、API 构建和服务重启。
健康检查失败时同步服务会返回失败，不会静默成功。

前端和 API 回滚使用 Git 历史：

```bash
git -C /opt/microeconomics-learning-workbench log --oneline -10
git -C /opt/microeconomics-learning-workbench revert <commit>
/opt/microeconomics-learning-workbench/scripts/server-pull.sh
```

数据库迁移必须向后兼容。删除列或重命名列前，先保留至少一个版本的过渡代码。
