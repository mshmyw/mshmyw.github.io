---
title: 在 Mac 上用 Codex 调试 Chrome：从 Vibe 虚拟机到浏览器
date: 2026-12-22
slug: vibe-codex-mac
tags: [Mac, Linux, Codex, CloudCLI, MCP, Vibe]
publish: true
draft: false
---

Codex 能列出 Chrome 里打开的标签页，却在新建页面时返回 `approval request failed`。遇到这个现象，我会先看工具审批记录。既然 `list_pages` 已经成功，至少在那次请求里，虚拟机到浏览器的连接是通的。

我的开发环境分在两台机器上。代码、CloudCLI 和 Codex 在 Vibe 的 Linux 虚拟机里运行，日常操作的浏览器在 Mac 上。要让它们配合，得先弄清楚两个方向的连接。

> 本文从一台已经可以通过 SSH 登录的虚拟机开始。Linux 工具版本来自现有环境，Mac 端的转发命令是参考配置，尚未在原宿主机复测。

## 架构与端口

| 从哪里发起 | 访问的端口 | 实际连接到 |
| --- | --- | --- |
| Mac 上的浏览器 | Mac 的 4090 | Linux 上的 CloudCLI |
| Linux 上的 MCP | Linux 的 19222 | Mac 上的 Chrome 调试端口 9222 |

两边的 `127.0.0.1` 各自指向本机。SSH 的 `-L` 负责第一行，`-R` 负责第二行。

```mermaid
flowchart TB
  subgraph Mac["Mac 宿主机"]
    UI["浏览器 localhost:4090"]
    Chrome["独立 Chrome 调试实例 9222"]
  end
  subgraph VM["Vibe Linux 虚拟机"]
    Web["CloudCLI 4090"] --> Codex["Codex"]
    Codex --> MCP["Chrome DevTools MCP"]
    MCP --> CDP["127.0.0.1:19222"]
  end
  UI -->|SSH 本地转发| Web
  CDP -->|SSH 反向转发| Chrome
```

## Mac 宿主机 · 参考启动方案

先启动已有的 Vibe 虚拟机，确认 SSH 可连接。以下假定已安装 Google Chrome。使用独立用户目录，避免暴露日常浏览器会话。

```bash
open -na "Google Chrome" --args \
  --user-data-dir="$HOME/.vibe-chrome-dev" \
  --remote-debugging-address=127.0.0.1 \
  --remote-debugging-port=9222
```

Chrome 就绪后执行。将 SSH 目标替换为实际别名或用户名和地址。若 Vibe 已提供同样的转发，跳过 ssh 命令。

```bash
curl -fsS http://127.0.0.1:9222/json/version
ssh -NT -o ExitOnForwardFailure=yes \
  -L 127.0.0.1:4090:127.0.0.1:4090 \
  -R 127.0.0.1:19222:127.0.0.1:9222 \
  user@vm-host
```

保持此终端运行。Linux 服务启动后，在 Mac 打开 [CloudCLI](http://127.0.0.1:4090)。

## Linux 虚拟机 · 安装与配置

使用已有 Node.js 和 npm 环境。如网络环境需要代理，请使用自己的本地配置。

```bash
node -v
npm -v
# 如需代理，请先在当前终端配置环境变量。
npm install -g @cloudcli-ai/user@example.com @openai/user@example.com user@example.com
npm list -g --depth=0
codex login status
codex mcp list
```

首次使用且尚未登录时执行 `codex login`。仅在列表中缺少 chrome-devtools 时注册。

```bash
codex mcp add chrome-devtools -- chrome-devtools-mcp \
  --browserUrl=http://127.0.0.1:19222 \
  --no-usage-statistics --no-performance-crux
codex mcp get chrome-devtools
```

## Linux 虚拟机 · 日常启动

```bash
# 如需代理，请先在当前终端配置环境变量。
cloudcli --port 4090
```

## 踩坑与解决方案

### list_pages 成功，new_page 报 approval request failed

12 月 18 日的记录显示，当时 CloudCLI 的执行方式无法完成交互审批。能列出页面说明当次连接已通。先检查单个工具的审批配置。

**Linux 虚拟机**中先核对名称并备份配置。备份文件名附带时间，方便回滚。

```bash
codex mcp list
cp -p ~/.codex/config.toml ~/.codex/config.toml.bak-$(date +%Y%m%d-%H%M%S)
nano ~/.codex/config.toml
```

当前配置已有下列段落。恢复环境时仅在缺失时添加一次。按 Ctrl+O、Enter、Ctrl+X 保存退出。

```toml
[mcp_servers.chrome-devtools.tools.new_page]
approval_mode = "approve"
```

> **授权范围**
> 这会预先允许 new_page 打开任意网址。仅用于独立测试浏览器。需要撤销时删除该段并重启服务。

在 Linux 停止旧服务，重新执行 [日常启动命令](#Linux-虚拟机-·-日常启动)。在 Mac 的 CloudCLI 新建 Codex 会话，要求调用 chrome-devtools 的 new_page 打开 https://example.com，再调用 list_pages 确认页面出现。

### 无法列出页面时的排查顺序（补充）

1. Mac 执行 `curl -fsS http://127.0.0.1:9222/json/version`。失败时检查独立 Chrome 是否按上述参数启动。
2. Linux 执行 `curl -fsS http://127.0.0.1:19222/json/version`。若只有这一步失败，检查 SSH 反向转发是否仍在运行。
3. 两端均返回浏览器信息时，在 Linux 用 `codex mcp get chrome-devtools` 核对 browserUrl 的端口为 19222，重开会话验证。
