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

## 从开发会话整理笔记

在本项目的 Codex 会话中输入「用 `$obsidian-note` 把这次排障整理到 Obsidian 的开发环境目录」。后续可指定文件名或 slug 补充同一篇笔记。Skill 优先使用指定的库，其次读取 `VAULT`，默认使用 `~/obsidian`。整理笔记不会触发发布。

手写时可将[技术文档模板](.agents/skills/obsidian-note/assets/技术文档.md)复制到库内的模板目录，用 Obsidian 核心插件「模板」插入。填写摘要、分类、标签和 slug，保留默认草稿标记。分类用于笔记归档，博客导入仍归入 AI 笔记。

## 图片和附件

导入支持行内 Markdown `![说明](图/a%20b.png)`、`[数据](data.csv)` 和 Obsidian 的 `![[图/a b.png|说明]]`、`[[data.csv|数据]]`。先查文章所在目录，再查库根目录，只有文件名时还会搜索全库。重名时请写相对路径。草稿预览以 `.drafts/` 为库根目录，需将引用的文件一起放入。缺失文件会提示正文行号。

- 单文件上限 20 MiB。静态 PNG、JPEG、WebP、GIF 转为无损 WebP 并移除元数据，尺寸别名不保留。请人工检查截图中的账号、二维码和其他敏感信息。
- UTF-8 TXT、CSV、JSON 通过隐私扫描后按原内容复制。暂不支持 PDF、Office、SVG、动画、引用式本地链接和笔记跨链。外部 HTTP(S) 链接不下载。
- 导入后连同文章审阅并提交 `content/assets/<slug>/` 中对应的资源。更新或下架后，构建不会复制失去引用的资源，仓库中不再使用的文件需另行清理。预览不会写入正式资源目录。
- 执行 `node --test assets.test.mjs` 验证附件处理。

## 发布演练

使用 [blog-publish](.agents/skills/blog-publish/SKILL.md) 时可说「用 `$blog-publish` 预览开发环境/示例.md，不上线」。也可以直接运行以下命令。

    node .agents/skills/blog-publish/scripts/rehearse.mjs preview "开发环境/示例.md"
    python3 -m http.server 4173 --bind 127.0.0.1 -d .preview

preview 从原库读取草稿和相对附件，允许预览同名文章的修改。用 new 或 update 替换 preview 可演练正式导入，用 remove 加 slug 演练下架。成功后覆盖 .preview，不改原稿、正式文章或 dist，不提交或推送。演练会检查首页、分类、文章路径和搜索索引。Mermaid 图还需在浏览器中检查。运行 `node --test` 回归测试。
