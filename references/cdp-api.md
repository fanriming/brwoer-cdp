# CDP Proxy API 参考

CDP Proxy 提供 HTTP API 接口，通过 Chrome DevTools Protocol 操控浏览器。

## 基础信息

- **Base URL**: `http://localhost:3456`
- **Content-Type**: `application/json`

## API 端点

### /health
获取 Proxy 健康状态和连接信息。

```bash
curl -s http://localhost:3456/health
```

**响应**:
```json
{
  "status": "ok",
  "connected": true,
  "sessions": 3,
  "chromePort": 9222
}
```

### /targets
列出所有已打开的页面 tab。

```bash
curl -s http://localhost:3456/targets
```

**响应**:
```json
[
  {
    "targetId": "ABC123",
    "type": "page",
    "title": "Example Domain",
    "url": "https://example.com",
    "attached": true
  }
]
```

### /new?url={url}
创建新后台 tab，自动等待页面加载完成。

```bash
curl -s "http://localhost:3456/new?url=https://example.com"
```

**响应**:
```json
{ "targetId": "ABC123" }
```

### /close?target={id}
关闭指定 tab。

```bash
curl -s "http://localhost:3456/close?target=ABC123"
```

### /navigate?target={id}&url={url}
导航到指定 URL，自动等待加载完成。

```bash
curl -s "http://localhost:3456/navigate?target=ABC123&url=https://example.com"
```

### /back?target={id}
执行浏览器后退操作。

```bash
curl -s "http://localhost:3456/back?target=ABC123"
```

### /info?target={id}
获取页面基本信息。

```bash
curl -s "http://localhost:3456/info?target=ABC123"
```

**响应**:
```json
{"title":"Example Domain","url":"https://example.com","ready":"complete"}
```

### /eval?target={id}
在页面内执行 JavaScript 代码。

```bash
# 简单表达式
curl -s -X POST "http://localhost:3456/eval?target=ABC123" -d 'document.title'

# 复杂代码（立即执行函数）
curl -s -X POST "http://localhost:3456/eval?target=ABC123" -d '(() => { return document.querySelectorAll("a").length })()'

# 提取数据
curl -s -X POST "http://localhost:3456/eval?target=ABC123" -d '
JSON.stringify(Array.from(document.querySelectorAll("h2")).map(h => h.textContent))
'
```

**响应**:
```json
{"value":"Example Domain"}
```

**错误响应** (400):
```json
{"error":"Uncaught ReferenceError: foo is not defined"}
```

### /click?target={id}
JS 层面对元素执行 click()，简单快速。

```bash
curl -s -X POST "http://localhost:3456/click?target=ABC123" -d 'button.submit'
```

**响应**:
```json
{"clicked":true,"tag":"BUTTON","text":"提交"}
```

### /clickAt?target={id}
CDP 层面对元素执行真实鼠标点击（绕过反自动化检测）。

```bash
curl -s -X POST "http://localhost:3456/clickAt?target=ABC123" -d 'button.upload'
```

**响应**:
```json
{"clicked":true,"x":150,"y":300,"tag":"BUTTON","text":"上传文件"}
```

### /setFiles?target={id}
直接设置 file input 的文件路径，绕过文件选择对话框。

```bash
curl -s -X POST "http://localhost:3456/setFiles?target=ABC123" -d '{
  "selector": "input[type=file]",
  "files": ["/path/to/file.png", "/path/to/doc.pdf"]
}'
```

**响应**:
```json
{"success":true,"files":2}
```

### /scroll?target={id}
滚动页面，触发懒加载。

```bash
# 向下滚动 3000px
curl -s "http://localhost:3456/scroll?target=ABC123&y=3000"

# 方向: down | up | top | bottom
curl -s "http://localhost:3456/scroll?target=ABC123&direction=bottom"
```

**响应**:
```json
{"value":"scrolled down 3000px"}
```

### /screenshot?target={id}
捕获页面截图。

```bash
# 保存到文件（支持 png/jpeg/webp）
curl -s "http://localhost:3456/screenshot?target=ABC123&file=/tmp/shot.png"

# 直接返回图片数据
curl -s "http://localhost:3456/screenshot?target=ABC123&format=jpeg" > /tmp/shot.jpg
```

**响应** (保存到文件):
```json
{"saved":"/tmp/shot.png"}
```

## 常见操作模式

### 1. 页面导航与内容提取
```bash
# 创建新 tab
target=$(curl -s "http://localhost:3456/new?url=https://example.com" | jq -r '.targetId')

# 等待并提取内容
curl -s -X POST "http://localhost:3456/eval?target=$target" -d '
  document.querySelector("main")?.textContent?.slice(0, 500)
'

# 关闭 tab
curl -s "http://localhost:3456/close?target=$target"
```

### 2. 点击并等待跳转
```bash
# 点击链接
curl -s -X POST "http://localhost:3456/click?target=$target" -d 'a.next-page'

# 等待页面稳定
sleep 2

# 获取新 URL
curl -s "http://localhost:3456/info?target=$target"
```

### 3. 滚动加载长列表
```bash
# 滚动到底部触发加载
curl -s "http://localhost:3456/scroll?target=$target&direction=bottom"

# 提取所有已加载项
curl -s -X POST "http://localhost:3456/eval?target=$target" -d '
  JSON.stringify(Array.from(document.querySelectorAll(".item")).map(el => el.textContent))
'
```

### 4. 表单填写与提交
```bash
# 填写输入框
curl -s -X POST "http://localhost:3456/eval?target=$target" -d '
  document.querySelector("input[name=email]").value = "test@example.com"
'

# 点击提交
curl -s -X POST "http://localhost:3456/click?target=$target" -d 'button[type=submit]'
```

## 错误处理

| HTTP 状态 | 含义 | 处理建议 |
|-----------|------|---------|
| 200 | 成功 | - |
| 400 | 请求错误（无效选择器、JS 执行错误） | 检查选择器或代码语法 |
| 404 | 未知端点 | 检查 URL 路径 |
| 500 | 内部错误（Chrome 连接断开等） | 重新运行 check-deps.mjs 检查环境 |

## 超时与重试

- **命令超时**: 30 秒
- **页面加载等待**: 15 秒
- **连接断开**: 自动重置端口缓存，下次请求重新发现 Chrome

## JS 执行技巧

### 穿透 Shadow DOM
```javascript
// 递归查找 shadowRoot 内的元素
function queryShadow(selector, root = document) {
  const parts = selector.split('::shadow');
  let current = root;
  for (const part of parts) {
    current = current.querySelector(part.trim());
    if (!current) return null;
    if (current.shadowRoot) current = current.shadowRoot;
  }
  return current;
}
queryShadow('my-component::shadow .item');
```

### 递归遍历 iframe
```javascript
// 获取所有 iframe 内容
function getAllFrames() {
  const frames = [];
  document.querySelectorAll('iframe').forEach(iframe => {
    try {
      frames.push(iframe.contentDocument);
    } catch(e) { /* cross-origin */ }
  });
  return frames;
}
```

### 等待元素出现
```javascript
// 轮询等待元素
function waitForElement(selector, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      const el = document.querySelector(selector);
      if (el) return resolve(el);
      if (Date.now() - start > timeout) return reject('timeout');
      setTimeout(check, 100);
    };
    check();
  });
}
waitForElement('.loaded-content');
```

### 模拟键盘输入
```javascript
// 触发真实键盘事件
const el = document.querySelector('input');
el.focus();
['keydown', 'keypress', 'input', 'keyup'].forEach(type => {
  el.dispatchEvent(new KeyboardEvent(type, { key: 'a' }));
});
```
