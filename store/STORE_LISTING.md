# Chrome Web Store 上架文案（中文模板）

## 扩展名称
JSON 接口格式化（JSON Interface Formatter）

## 简短描述（Short Description）
在页面和 DevTools 中格式化 JSON 响应，支持树形查看、筛选、Diff、复制与导出。

## 详细描述（Detailed Description）
JSON Interface Formatter 面向前后端联调场景，帮助你快速阅读和分析接口返回数据。

核心能力：
- 直接打开 JSON URL 时自动格式化展示
- DevTools 面板查看带鉴权请求的 JSON 响应
- 树形折叠/展开，复制 JSON，复制节点值
- JSON Path 显示与一键复制
- 基线对比（Diff）快速发现接口结构变化
- 按 URL / Method / Status 进行请求筛选
- 深色模式、中文/英文切换
- 导出格式化 JSON 文件
- 大 JSON 分段加载，减少页面卡顿

使用说明：
- 有鉴权接口建议在 DevTools 面板中使用（请求会携带业务页面登录态）
- 地址栏直开 JSON URL 适合无额外鉴权头的接口

## 类别（Category）
开发者工具（Developer Tools）

## 隐私实践摘要（Privacy Practice Summary）
- 不上传数据到外部服务器
- 不做用户跟踪
- 仅在浏览器本地存储用户设置（主题、语言等）

## 建议截图（Suggested Screenshots）
1. 直开 JSON 页面格式化效果（树形 + 高亮）
2. DevTools 面板请求列表 + JSON 结构展示
3. Diff 对比结果界面
4. Popup 设置页（主题/语言/选项）
