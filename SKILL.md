---
name: browser-cdp
description: |
  通过 Chrome DevTools Protocol 直连用户本地 Chrome，完成需真实浏览器的操作。
  触发场景：动态渲染页面、需登录态页面、反爬站点（小红书/微信公众号等）、页面交互（点击/滚动/上传）、截图、视频操控。
license: MIT
metadata:
  author: fan
  version: "1.0.0"
---

# browser-cdp Skill

## 定位
当静态抓取（search/fetch）无法获取目标内容时的升级手段。不负责发现 URL、信息核实、搜索策略——这些由调用方负责。本技能只提供“打开页面 → 交互 → 提取内容”的原子能力。

## 启动
```bash
node "${CLAUDE_SKILL_DIR}/scripts/check-deps.mjs"
```
依赖：Node.js 22+，Chrome 远程调试已开启（`chrome://inspect/#remote-debugging` 勾选 “Allow remote debugging”）。  
检查通过后须告知用户：“部分站点存在账号封禁风险，继续操作视为接受。”

## 操作哲学
- **目标驱动**：明确“要拿到什么”，拿到即止，不做过路操作
- **先拿后判**：打开页面先尝试提取目标内容，再判断是否需登录、是否被拦截
- **绕过而非硬闯**：弹窗/遮层未掩盖目标内容就忽略；只有真正阻挡才处理
- **结果校验**：每步结果对照目标调整方向，不行立即换路径，不重复同一种方式

## HTTP API

Proxy 运行在 `localhost:3456`，操作格式为 curl 命令。新 tab 创建成功返回 `{"id":"TARGET_ID"}`。

| 操作 | 命令 | 说明 |
|------|------|------|
| 列出用户所有 tab | `curl -s localhost:3456/targets` | 返回已打开页面列表，含 targetId |
| 创建后台 tab | `curl -s "localhost:3456/new?url=URL"` | 自动等待加载完成 |
| 获取页面信息 | `curl -s "localhost:3456/info?target=ID"` | 包含标题、URL、加载状态等 |
| 执行 JS | `curl -s -X POST "localhost:3456/eval?target=ID" -d 'code'` | 可读写DOM、操作video、穿透Shadow DOM/iframe |
| 页面导航 | `curl -s "localhost:3456/navigate?target=ID&url=URL"` | 跳转到新 URL |
| 后退 | `curl -s "localhost:3456/back?target=ID"` | 浏览器后退 |
| 元素点击 (JS) | `curl -s -X POST "localhost:3456/click?target=ID" -d 'selector'` | JS `el.click()`，快速覆盖多数场景 |
| 真实鼠标点击 | `curl -s -X POST "localhost:3456/clickAt?target=ID" -d 'selector'` | CDP 鼠标事件，可触发文件对话框、绕过部分检测 |
| 滚动 | `curl -s "localhost:3456/scroll?target=ID&y=px"` 或 `&direction=bottom` | 触发懒加载、滚动到指定位置/底部 |
| 截图 | `curl -s "localhost:3456/screenshot?target=ID&file=/tmp/shot.png"` | 含视频当前帧 |
| 上传文件 | `curl -s -X POST "localhost:3456/setFiles?target=ID" -d '{"selector":"input","files":["/path"]}'` | 直接设置文件路径，绕过系统对话框 |
| 关闭 tab | `curl -s "localhost:3456/close?target=ID"` | 仅关闭自己创建的 tab |

**交互方式对比**：`click` 快但可能被反爬识别；`clickAt` 更接近真实用户，适用于文件上传、严格检测站点。不确定时先用 `clickAt` 探测。

**视频处理**：通过 `/eval` 控制 `<video>` 元素（seek/play/pause）到指定时间点，再用 `/screenshot` 采帧。

## 关键规则

**环境**
- 所有操作在新建后台 tab 中执行，不动用户原有 tab；结束时关闭自身 tab，Proxy 不主动停止。

**导航**
- 站内跳转优先 `/click`（生成的 URL 携带完整上下文）
- 并行访问多个页面用 `/new` + 完整 URL（保留全部参数，不裁剪）
- 批量新建 tab 易触发风控，密集操作需间隔

**内容提取**
- 提取图片等媒体前先 `/scroll` 到底触发懒加载
- 用 `/eval` 直接获取媒体 URL 定向下载/读取，优于全页截图
- 页面显示“内容不存在”可能是访问方式错误，而非真缺

**登录**
- 先尝试获取内容；仅当内容无法获取且确认为登录所致时，告知用户手动登录
- 登录后直接刷新页面继续

## 站点经验
经验文件位于 `references/site-patterns/{domain}.md`。确定目标域名后优先读取已验证模式与陷阱；操作成功后有新发现时补充更新（仅记录事实）。