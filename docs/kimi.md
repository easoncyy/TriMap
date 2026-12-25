# 问 Kimi

在 G65 星图中打开「桌面抓放」，展开「问 Kimi」。可以修改预填的问题，按「提问 · 1 次」后才会调用模型。试着问“识别出了杯子，为什么还会放偏？”再展开回答下的「对照图谱原文」，跳转到相关节点核对。

课堂上也可从「推理延迟」提问“实验 A 的达标帧比例能代表真机抓取成功率吗？”请作者对照实验条件、观测单位和未测项目复核回答。回答只存在当前阅读组件，切换节点后清除。AI 分析始终标记为待作者复核，不写入知识、反馈或版本。

## 全站额度

- 全体访客免登录、免访问码，同一个数据库共用一个累计计数。默认上限 50 次，无每日刷新。一个访客可以用完整个额度。只限制本站发起的 Kimi 问答，其他程序使用同一把密钥的调用不计入。
- 更改服务端 `KIMI_CALL_LIMIT`，本地重启服务，Pages 更新环境变量并重新部署即可。比如已用 18 次，上限改为 80 后还可用 62 次。设为 0 暂停。上限须为非负十进制整数，错误配置会暂停服务。
- SQLite 和 D1 各自使用现有 `settings` 表中 `kimi_calls_used` 这一行。指向同一数据库的实例应配置相同上限。换数据库会产生独立计数。并发通过单条条件写入扣次。余额为零返回 HTTP 429。打开面板、查额度、无效输入、缺失密钥均不扣次。一旦预扣成功，断网、超时、上游拒绝或答案格式错误均不退还，不自动重试。
- `GET /api/kimi` 可查配置状态、上限、累计和剩余次数。仅同源 `POST /api/kimi` 接受 JSON 字段 `kind`（node 或 relation）、`id` 和 `question`（1 至 300 字）。客户端不能指定图谱、模型、上限或系统提示。

## 运行方式

1. 本机在不纳入 Git 的 `.env.local` 中设置 `KIMI_KEYCHAIN_SERVICE` 为 macOS 钥匙串通用密码服务名，运行 `npm run dev`。服务端按需读取钥匙串。也可使用服务端环境变量 `KIMI_API_KEY`，优先于钥匙串。密钥不能带 NEXT_PUBLIC 前缀。
2. Cloudflare Pages 由 Supervisor 在对应环境添加加密 Secret `KIMI_API_KEY`，按需设置 `KIMI_CALL_LIMIT`，与 Worker 一起发布。无需新增 D1 表。不要将本机钥匙串内容或数据库放入静态目录。预览与正式站若共享 D1，额度也会共享。
3. 接口固定使用 [Kimi Chat Completions](https://platform.moonshot.cn/docs/api/chat) 的 kimi-k3。仅发送问题和从 G65 已公开版本选出的材料，最多 8 个节点、当前关系和 3 项关联实验。服务端只接受本轮材料编号，按编号返回原文片段。编号校验无法保证模型的解读正确，需人工核对。本站不保存问答，模型服务商的数据处理规则仍适用。

## 验证

`npm test` 覆盖额度、并发、来源和错误处理。浏览器回归可在临时数据库启动的服务上运行。指定 Playwright 模块路径和浏览器路径，浏览器测试会拦截 Kimi 请求，不消耗额度。

```sh
TRIMAP_KIMI_BROWSER=1 TRIMAP_STUDY_ORIGIN=http://127.0.0.1:3000 \
  PLAYWRIGHT_MODULE_PATH=/path/to/playwright/index.mjs STUDY_BROWSER=/path/to/chrome \
  node --experimental-strip-types --test tests/kimi-browser.test.ts
```
