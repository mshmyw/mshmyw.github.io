# 博客维护

在仓库根目录使用 Node 24。首次运行 npm ci，之后 npm run build 和 npm run preview，在 http://localhost:4173 预览。推送 main 会触发 Pages 部署，仓库 Pages 来源应设为 GitHub Actions。

文章放在 content/分类/文件名.md，访问路径为 /分类/文件名/。文件名直接决定 URL。构建跳过草稿、禁发、空正文和含 SUBID= 的内容。archive 存放旧模板和待审查内容，不参与构建，公开仓库中的文件仍然可见。

## 选择性导入

在 Obsidian 源文件的 YAML 中设置 title、slug（小写英文或数字，可用连字符）、publish: true 和 draft: false。建议填写 date 和 tags。
先人工确认全文及元数据可公开。检查仅覆盖少量模式。仓库本身公开，勿提交私人文件。

    npm run stage -- "开发环境/示例.md"
    npm run build
    npm run preview

源目录默认 ~/obsidian，可使用 VAULT 环境变量覆盖。复制到 content/notes/<slug>.md。更新同名文章在命令末尾加 --update。导入不会提交或推送。仅提交已审阅的文件。下架时删除仓库副本并重新部署，Git 历史仍会保留旧文。源文档改回草稿不会自动撤稿。

## 历史归档

旧文章统一存放在 content/history/原主题/ 下，归入「历史归档」。原主题仅用于归档页筛选。archive/ 仍是非发布目录。新导入的 Obsidian 文章默认归入 content/notes/（AI 笔记）。手写新文可放在 content/其他分类/。首页和归档分别按年份排列，上一篇与下一篇仅在各自范围内跳转。全站搜索覆盖两者。

## 单篇草稿预览

在 .drafts/ 下保存与 slug 同名的 Markdown，设置 draft: true 和 publish: false。运行 npm run draft -- vibe-codex-mac 后执行 python3 -m http.server 4173 --bind 127.0.0.1 -d .preview。仅在可信网络中分享预览地址。预览内容包含在预览站搜索索引中。可选的 .drafts/mermaid.min.js 用于本地渲染。草稿和预览产物均被 Git 忽略，正式构建只读取 content/。

导入、草稿预览和构建会检查常见的密钥、内网地址、邮箱及本机路径。错误仅提示类别和位置。规则不能识别所有业务信息，提交前仍需人工复核。公开仓库中的历史版本也可能包含已删除的内容。草稿预览建议仅绑定本机。
