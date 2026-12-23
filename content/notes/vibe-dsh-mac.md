---
title: 在 Mac 上运行 DeepSeek Harness：用 Vibe 搭建独立的 AI 开发环境
summary: 从一次 HTTP 401 讲起，沿着 Mac 浏览器、Vibe 端口转发和 Debian 服务逐段验证 DSH Web，并划清项目共享和备份的边界。
date: 2026-12-23
category: 开发环境
tags: [Mac, Vibe, Debian, DeepSeek Harness, VirtioFS]
slug: vibe-dsh-mac
publish: true
draft: false
---

在 Mac 浏览器里打开本机的 4080 端口，页面显示 `authentication required`。这时我会先回到 Debian 终端，找刚刚启动 DSH 时打印的登录链接。只要确认响应来自 DSH，眼前这条报错其实已经回答了一个问题：请求从 Mac 走到虚拟机，再返回浏览器，这条路是通的。

第一篇写 Vibe 和 Chrome 时，浏览器是被调试的一端。这次方向反过来，浏览器留在 Mac 上，开发工具和 Web 服务跑在 Debian 里。要把这套环境用顺，先分清两件事：浏览器访问的是哪个端口，工具改动的是哪一份文件。

## 三个端口，两台系统

这份记录来自 M1 Pro 上的日常操作手册，使用 Debian 13 ARM64、Node.js 24 和 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（下文简称 DSH）。假定 Mac 已安装 Vibe，已有装好 DSH 的独立磁盘和名为 `dsh` 的普通用户。

> 本次整理未在 Mac 上重新实测启动、插件登录与备份。以下端口沿用原环境，项目路径已替换为示例。运行前请核对本机版本和实际监听地址。

```mermaid
flowchart TD
  A[Mac 浏览器 · 127.0.0.1:4080] -->|Vibe NAT 转发| B[Debian 网卡 · 3081]
  B -->|socat| C[Debian 回环地址 · 3080]
  C --> D[DSH Web]
  D -->|读取| E[Debian 项目目录]
  F[Mac 单个仓库] -->|VirtioFS 只读挂载| E
```

为什么多一个 3081？这套配置里，DSH 只监听 Debian 自己的 `127.0.0.1:3080`。从虚拟网卡进来的连接需要一个接收点，所以我让 socat 在网卡地址的 3081 端口接收，再连接 Debian 的回环地址。Mac 和 Debian 虽然都能写 `127.0.0.1`，指向的却是各自的系统。

## 先把项目挂对，再启动服务

### Mac 终端

我把虚拟磁盘放在 `~/vibe-workspace`，项目单独存放。下面的例子只共享一个仓库。先把 `PROJECT` 改成实际目录，确认同一磁盘没有其他运行中的实例。

```bash
PROJECT="$HOME/Projects/example"
cd "$HOME/vibe-workspace" &&
test -f ./debian-dsh.raw &&
test -d "$PROJECT" &&
vibe --no-default-mounts \
  --cpus 4 --ram 4G \
  --forward 4080:3081 \
  --mount "$PROJECT:/srv/project:read-only" \
  ./debian-dsh.raw
```

[Vibe 的命令说明](https://github.com/lynaghk/vibe)列出了挂载权限和 NAT 转发参数。这里显式指定只读，适合先看代码。需要改代码时，正常关机后把 `read-only` 换成 `read-write` 再启动。此后在 Debian 删除共享文件，Mac 上那一份也会消失。

只读仍能读取目录里的配置和密钥。共享之前先检查隐藏文件。需要安装原生依赖时，我会在 Debian 的独立工作目录另建工作副本，避免两个系统共用同一套 `node_modules`。

### Debian 终端

先执行 `whoami`。如果显示 root，执行 `su - dsh`，已经是 dsh 就直接继续。

```bash
export PATH="$HOME/.local/bin:$PATH"
command -v dsh socat
node -v
findmnt -T /srv/project -o TARGET,FSTYPE,OPTIONS
ls -la /srv/project
```

我会找三个信号：挂载目标是 `/srv/project`，文件系统为 `virtiofs`，目录里能认出 Mac 仓库的文件。只看到根分区时先停下来。一个同名的空目录也可以正常进入，却会让后面的操作落到虚拟磁盘上。

## 接通浏览器和 DSH

在 Debian 用 `ss -lntp` 检查 3081。已有自己的转发进程就跳过下面这段。这里通过路由表选择源地址，有 VPN 或多网卡时先用 `ip -4 addr` 核对它属于 Vibe 的 NAT 网卡。

```bash
GUEST_IP=$(ip -4 route get 1.1.1.1 | awk '{
  for(i=1;i<=NF;i++) if($i=="src") print $(i+1)
  exit
}')
printf '%s\n' "$GUEST_IP"
```

确认地址后，在同一终端执行。能访问这块虚拟网卡的其他设备也可能连到 3081，因此要核对网络范围，保留 DSH 的认证。

```bash
if [ -n "$GUEST_IP" ]; then
  socat TCP4-LISTEN:3081,bind="$GUEST_IP",reuseaddr,fork TCP4:127.0.0.1:3080 &
fi
```

随后启动 Web 服务，保持前台运行。

```bash
dsh web --no-open
```

看清终端实际打印的端口。如果是 3080，把本次登录链接复制到 Mac 浏览器，只把端口改成 4080，路径和查询参数保持原样。令牌只用于本次登录，别放进笔记或截图。进入工作区后选择 `/srv/project`。

## 网页打不开时，从里面往外查

在 Debian 的另一个终端，先绕过代理直连服务。

```bash
ss -lntp | grep -E ':(3080|3081) '
curl --noproxy '*' --max-time 5 -sS -o /dev/null \
  -w 'HTTP %{http_code}\n' http://127.0.0.1:3080/
```

接着在 Mac 另开终端，检查最外层入口。

```bash
lsof -nP -iTCP:4080 -sTCP:LISTEN
curl --noproxy '*' --max-time 5 -sS -o /dev/null \
  -w 'HTTP %{http_code}\n' http://127.0.0.1:4080/
```

| 看到的结果 | 下一步 |
| --- | --- |
| Debian 的 3080 拒绝连接 | 查看 DSH 前台日志和实际端口。服务退出后，socat 仍可能在监听 |
| 3080 有响应，3081 没有监听 | 核对虚拟网卡地址，再看 socat 的启动报错 |
| 两个端口都在，Mac 的 4080 超时 | 检查 Vibe 启动参数和 Mac 上监听进程的身份 |
| Mac 的 4080 被占用 | 关机后改成 `--forward 4081:3081`，登录链接同步改为 4081 |
| 两端都收到 DSH 的 401 | 用本次完整登录链接重试，保持主机名一致，必要时用无痕窗口排除旧会话 |

这组检查也能解释一件看似矛盾的事。安装插件时我会按 Ctrl+C 暂停 DSH，保留虚拟机和 socat。此时 3081 仍在，浏览器却打不开网页，完全符合预期。

## 网页能开，插件却装不上

浏览器访问 DSH 是从 Mac 进入 Debian。安装插件时，发起网络请求的是 Debian。前一条路径走通，对后一条没有保证。

如果出现 `ECONNRESET` 或 TLS EOF，我会先在 Debian 测试 npm 注册表。直连正常就跳过代理。确实需要 Mac 代理时，把下面的示例主机名和端口换成 Debian 能访问的地址，先测试再导出变量。

```bash
PROXY_URL=http://mac-host.example:7899
curl -IL --max-time 12 -x "$PROXY_URL" https://registry.npmjs.org/
```

确认成功后在同一个终端执行，保留本机直连。不要通过关闭证书校验来解决连接问题。

```bash
export HTTP_PROXY="$PROXY_URL" HTTPS_PROXY="$PROXY_URL"
export http_proxy="$PROXY_URL" https_proxy="$PROXY_URL"
export NO_PROXY=localhost,127.0.0.1,::1
export no_proxy="$NO_PROXY" NODE_USE_ENV_PROXY=1
```

### 可选的 Codex Subscription 插件

原手册记录的是第三方插件 3.3.2。[插件仓库](https://github.com/WSL043/dsh-codex-subscription)的安装示例已经更新。这里保留当时的版本，方便复查旧环境。安装前先核对包来源、依赖范围和本机 DSH 版本。

```bash
dsh --version
command -v pnpm
npm view dsh-codex-subscription@3.3.2 version repository peerDependencies
```

遇到 `spawn pnpm ENOENT`，先检查启动 DSH 的账号和 PATH。确实缺少 pnpm 时，原环境使用 `npm install -g --prefix "$HOME/.local" pnpm@10`，再用 `pnpm -v` 确认。

确认信任插件且版本兼容后，停止前台服务，以 dsh 用户安装到 Web 配置。以下为原手册命令，当前组合未实测。

```bash
dsh plugin --profile web add dsh-codex-subscription@3.3.2
```

重新运行 `dsh web --no-open`，使用新链接登录。若授权回调停在 Mac 浏览器，先看插件提供的远程授权说明。回调访问的是哪台机器，和前面排查 3080 时一样重要。

## 关机后，要备份哪一份

保存工作，在前台按 Ctrl+C 停止 DSH。若之前用 `su - dsh` 切换过账号，执行 `exit` 返回原会话。确认身处 Debian 且 `whoami` 输出 root 后，再执行 `poweroff`。

等 Vibe 退出、Mac 终端恢复提示符后，可以在支持克隆的 APFS 卷上为磁盘留一份副本。

```bash
cd "$HOME/vibe-workspace" &&
cp -cn debian-dsh.raw "debian-dsh-backup-$(date +%Y%m%d-%H%M%S).raw" &&
ls -lh *.raw
```

同盘克隆方便回退，但磁盘损坏时两份都可能丢失。重要数据还需要独立备份。尤其要记得，`/srv/project` 里的代码来自 Mac。恢复昨天的虚拟磁盘，无法撤销今天对共享项目的删除。

## 附录：已有镜像缺少工具时

日常启动不需要重装。先在 Debian 用 `lsblk`、`df -hT /` 和 `command -v dsh socat` 检查磁盘与工具。缺少网络工具时，可由 root 执行下列补装命令（未实测）。

```bash
apt-get update && apt-get install -y socat iproute2 curl ca-certificates
```

如果只是找不到 dsh，先核对普通用户的 `npm config get prefix` 和 PATH，再按 [DSH 项目说明](https://github.com/deepseek-ai/deepseek-harness)确认安装方式。若根分区空间不足，先关机备份，分别核对虚拟磁盘、分区和文件系统的容量，再决定是否扩容。
