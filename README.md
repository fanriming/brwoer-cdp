# browser-cdp

通过 Chrome DevTools Protocol (CDP) 操控浏览器进行网页操作。

## 功能

- **页面操控**: 创建/关闭 tab、导航、前进/后退
- **元素交互**: 点击、滚动、表单填写、文件上传
- **内容提取**: 执行 JavaScript 提取页面数据
- **截图**: 捕获页面渲染状态（包括视频当前帧）
- **站点经验**: 积累特定网站的操作模式

## 使用前提

1. Node.js 22+（或安装 `ws` 模块）
2. Chrome 开启远程调试：`chrome://inspect/#remote-debugging`

## 快速开始

```bash
# 环境检查（自动启动 CDP Proxy）
node scripts/check-deps.mjs

# Proxy 运行在 http://localhost:3456
# 查看 API 文档: references/cdp-api.md
```

## API 示例

```bash
# 创建新 tab
target=$(curl -s "http://localhost:3456/new?url=https://example.com" | jq -r '.targetId')

# 执行 JavaScript
curl -s -X POST "http://localhost:3456/eval?target=$target" -d 'document.title'

# 点击元素
curl -s -X POST "http://localhost:3456/click?target=$target" -d 'button.submit'

# 截图
curl -s "http://localhost:3456/screenshot?target=$target&file=/tmp/shot.png"

# 关闭 tab
curl -s "http://localhost:3456/close?target=$target"
```

## 目录结构

```
browser-cdp/
├── SKILL.md              # Skill 定义
├── scripts/
│   ├── cdp-proxy.mjs     # CDP 代理服务器
│   ├── check-deps.mjs    # 环境检查
│   └── match-site.mjs    # 站点经验匹配
└── references/
    ├── cdp-api.md        # API 参考文档
    └── site-patterns/    # 站点经验存储
```

## License

MIT
