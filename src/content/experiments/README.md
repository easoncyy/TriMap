# 光谱实验室 · G65

实验 A 已完成数值模拟。B、C 仅用几何测试图跑通过程，等待真实拍摄与标注。以下分析由 AI 辅助生成，待作者复核。未测量机器人抓放成功率。

## 先跑 A

在仓库根目录使用 Node.js 24 或更高版本。已安装依赖时可跳过第一行。批处理只用 Node 内置模块。

```sh
npm ci
node src/content/experiments/run-a.mjs
node src/content/experiments/preview.mjs
```

[本机预览](http://127.0.0.1:3214/) 是独立 Next 入口，可通过 PORT 覆盖端口。只在启动时复制公开结果，重跑 A 后重启预览。服务只监听本机，不使用项目数据库。选「匀速公式验证」，展开简化模型，将推理延迟从 70 ms 改到 75 ms，误差应从 20 变为 21 mm。切到匀速外推，理论上能消掉无噪声直线运动的滞后。

批量模拟只在 Node 进程运行。前端每次计算固定 120 帧，初始暂停于第 49 帧便于看到历史。单步前进 50 ms，重置回第 1 帧并保留参数。换场景回到第 49 帧，换实验会重新初始化模拟。改参按新配置重算整段，导出仅含当前帧及之前的样本。播放到末尾停止，页面隐藏或系统切换减少动效时暂停。

## 实跑记录与解释

2026-12-12，macOS arm64，Node 24.22.0。12 种配置各 4 个种子（65、314、2718、2026），每个种子 120 帧，共 5,760 条。主键为 case、seed、frame。同一帧使用同一执行时刻、方向和随机扰动，先按种子再按帧配对。方向由种子固定，转弯轨迹互为旋转，不能视作四种独立运动类型。帧有时间相关性，以下均为描述性统计。

- A1 以 200 mm/s、100 ms 和 400 mm/s、60 ms 核对 20 mm、24 mm 的理论值。逐帧最大绝对偏差分别约为 2.17 × 10⁻¹³、4.37 × 10⁻¹³ mm。容差 10⁻⁹ mm 仅用于消除浮点边界误差。
- A2 演示速度、阈值同时变化的两种条件，不能用这两组单独估计速度的因果效应。
- A3 固定平均速率 200 mm/s、采集 10 ms、通信 20 ms、等待 150 ms、抖动 ±25 ms、单轴噪声 ±2 mm、阈值 20 mm。每行 480 帧。

| 推理 ms | 策略 | 平均误差 mm | P95 mm | 阈值内 |
|---:|---|---:|---:|---:|
|70|沿用历史位置|48.57|72.88|0.0%|
|70|匀速外推|16.84|31.87|63.3%|
|70|周期重观测|19.44|31.47|54.2%|
|70|重观测后外推|4.86|10.02|100.0%|
|15|沿用历史位置|37.94|58.14|1.7%|
|15|匀速外推|11.51|22.40|88.1%|
|15|周期重观测|8.72|16.93|99.4%|
|15|重观测后外推|2.58|4.95|100.0%|

这里降低推理延迟让四种策略的平均误差都下降。组合策略的阈值内比例已达上限，继续加速没有提高这个比例。15 ms 沿用历史位置的平均误差仍大于 70 ms 重观测后外推。后一比较同时改变了策略和延迟，只说明单看推理时间无法给整条链路排序。实际模型加速是否损失精度，需要另做检测和闭环测量。

### 数学约定与数据契约 v1

[模拟内核](simulation.ts) 同时供浏览器和 [批处理](run-a.mjs) 使用。平面无边界，位置单位 mm，公式中时间为秒，数据时间字段为 ms。直线为旋转后的 (vt,0)。转弯用 a(t)=1.6t+0.35sin(2t)，位置为旋转后的 v/1.6 × (sin a,1−cos a)。切向速率为 v × (1+0.4375cos(2t))，v 是完整调制周期的平均值。观测可以追溯到第 0 帧之前。噪声、抖动以种子和帧号的整数散列生成，分别在对称区间内均匀采样。

L = max(0, 采集 + 推理 + 通信 + 抖动)。一次指令的最终观测年龄为 L + 等待；理想流水线每 50 ms 刷新时为 L + (等待 mod 50 ms)。刷新假定可并发处理，忽略拥塞、丢帧和重观测成本。每帧独立构造一次决策，使用成对扰动，不模拟连续相机缓存。速度外推使用两次相距 100 ms 的带噪观测，按实际观测年龄外推。误差是目标与预测的欧氏距离。只有无噪声匀速直线且沿用历史位置时才用 e = v × Δt 核对。未建模标定、机械臂动力学、碰撞、抓取与接触。

- [原始 CSV](../../../public/experiments/a/raw.csv) 记录执行时间、抖动、链路延迟、观测年龄、真值、最近与前次观测、预测、误差、阈值判定和可用时的理论值。
- [配置与统计 JSON](../../../public/experiments/a/summary.json) 的 results 按 id 对应 case。config 与顶层 seeds、frames、stepMs、baselineMs 一起复现配置。n 为帧数，mean、median、p95、max 单位 mm，分位数按 (n−1)p 线性插值，withinRate 为误差不超过阈值的比例，residual 为 A1 最大绝对偏差。浏览器导出的 JSON 含单次 config、rows、stats。
- [策略对照图](../../../public/experiments/a/comparison.svg) 可单独运行 `node src/content/experiments/chart-a.mjs` 重绘。两个脚本都接受可选的输出目录参数，默认写入 public/experiments/a。
- [登记入口](index.ts) 按共享 ContentModule 输出 exp-a、exp-b、exp-c，唯一结果为 result-a-motion-v1，证据为 ev-a-motion-v1。A 为 simulation/completed，B、C 为 code/planned，results 为空。引用现有 latency、feedback、vision、experiment，不引入新关系。

## B、C 安装与运行

在仓库根目录先执行 `cd src/content/experiments`。建议独立 Python 3.12 环境，本轮用 3.14.7。macOS Apple Silicon 或 Linux 使用下列命令。

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python run-bc.py --fixture
.venv/bin/python run-bc.py --photos local/photos
```

Windows PowerShell 可直接指定虚拟环境解释器，不必调整脚本执行策略。

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe run-bc.py --fixture
.venv\Scripts\python.exe run-bc.py --photos local/photos
```

最后一行需要先完成拍摄。默认 CPU、4 线程，可用 `--threads 2` 降低占用。已支持的环境可指定 `--device mps` 或 `--device cuda`。CUDA 需匹配驱动的同版本 PyTorch 和 torchvision，参照 [PyTorch 安装说明](https://pytorch.org/get-started/locally/)。设备不可用会停止，不在同一次测量中切换设备。每次使用独立输出目录，默认 local/run-时间戳，可用 `--out local/新目录名` 指定尚不存在的目录。仅允许写入本实验的 local/，禁止写入预览工程或 public/。

使用 [Torchvision Faster R-CNN MobileNetV3-Large 320 FPN](https://docs.pytorch.org/vision/stable/models/generated/torchvision.models.detection.fasterrcnn_mobilenet_v3_large_320_fpn.html) 的 COCO_V1，类别 cup。固定 torch 2.10.0、torchvision 0.25.0、FP32。首次需下载约 74 MiB [官方权重](https://download.pytorch.org/models/fasterrcnn_mobilenet_v3_large_320_fpn-907ea3f9.pth)。[Torchvision 代码许可](https://github.com/pytorch/vision/blob/v0.25.0/LICENSE) 为 BSD-3-Clause。[官方权重说明](https://docs.pytorch.org/vision/stable/models.html) 提醒训练数据可能附带额外条件。本项目仅提供课程实验调用代码，不分发权重或 COCO 图片，公开再分发前由作者确认授权。

本机 Python 首次 HTTPS 下载因证书链失败，改用系统 curl 通过 HTTPS 获取原文件，校验 SHA-256 后放入 Torch Hub 缓存。遇到相同问题可修复 Python 证书链，或将校验后的同名文件置于 `torch.hub.get_dir()` 下的 checkpoints 子目录。脚本在加载前核对缓存摘要，完整值见 [程序](run-bc.py)。请勿禁用 TLS 校验。

### 拍摄和标注

在 local/photos 下建立以下五个目录。建议先选 10 个不同杯子或机位组合，每个组合固定杯子、相机距离、焦距、背景与曝光，轮换五种条件拍摄，记录同一组合编号，避免连拍重复计数。控制遮挡面积时参照无遮挡图，以下范围是拍摄建议。

| 子目录 | 条件 |
|---|---|
| normal | 光照充分、背景简单、杯子完整可见 |
| light-occlusion | 用遮挡物挡住约 10% 至 30% 的杯子 |
| heavy-occlusion | 遮挡约 50% 至 70%，仍可用参考图确定位置 |
| low-light | 降低照明并锁定曝光，不增加遮挡 |
| cluttered | 加入外形相似的非杯物品，保持杯子可见 |

使用 JPG、JPEG 或 PNG，保持同组内文件主名唯一。每张图配同名 JSON，如 normal/01.jpg 对应 normal/01.json。按 EXIF 转正后的原图像素标注所有杯子，左上为原点，向右、向下为正，依次为左、上、右、下。遮挡时依照同机位无遮挡参考标出包含杯柄的完整外接框。无法确定边界时重拍。示例仅表示格式。

```json
{"boxes":[[148,71,392,308]]}
```

无杯负样本明确写空数组。缺图、缺标、坐标非法或测试标识混入会停止。小于 10 张会提醒。不要拍摄人脸、反射中的身份信息或地址。原图、标注、检测框和失败图片只放本地忽略目录。分享前另行审查版权和隐私。

### 实拍到位后的验收

1. 五组建议各至少 10 张。作者在本地核对拍摄来源、授权、背景与反射隐私，复查成对机位及全部杯子框。测试图、截图与重复照片不计入样本量。导入器核对测试标识、已知测试图缩略图和实拍像素重复；裁剪、翻拍或其他生成图仍需人工识别。
2. 用同一批照片在同一设备按默认协议运行。核对权重摘要、每档图片数量与逐图哈希一致性，每图每档有 5 次计时，按 raw.json 重算五组和四档汇总。重点核查漏检、误检和无匹配时的空值。
3. 仅供本地查看的照片、标注、逐图哈希、画框图和失败图留在忽略目录。去掉元数据仍会保留画面内容。作者复核后由 Supervisor 仅选取脱敏汇总和统计图，核对无文件名、绝对路径或个人信息，再更新正式登记与公开文件清单测试。直接改报告标签不能证明数据来源。

### 统一协议

1. [导入与分析](detection.py) 按组和文件名排序，核对内容 SHA-256。B 取 C 的 640 档，避免重复测量。每张图保持纵横比缩放、居中补灰到正方形。模型内部缩放上下限固定为当前边长，实际输入张量逐档断言为 320、480、640、960。
2. 每档预热 3 次，按相同顺序逐图重复 5 次，batch=1。单调时钟包围 eval/inference_mode 下的完整模型调用，包含模型内部变换、候选框和 NMS，排除读图、外部缩放、传输、坐标还原与画框。MPS 和 CUDA 前后同步。CPU 记录采样时进程 RSS 最大值，加速设备记录采样时已分配张量内存最大值，均以 MiB 计，不能视作真实峰值或跨设备直接对比。
3. 每图只用首次计时输出评分。保留置信度至少 0.50 的 cup 框，映射回原图，按置信度降序贪心匹配未用的最高 IoU 标注，IoU 至少 0.50。TP、FP、FN 分别为匹配、多余和遗漏框。召回为 TP/(TP+FN)，置信度分全部、匹配、误检三类统计。中心距离与平均 IoU 只计已匹配框，分母为零记 null。只看中心误差可能掩盖漏检。
4. 各档顺序固定，缓存、系统负载、热状态和设备实现均可能影响延迟。模型未为每种尺寸重新训练。这是图像检测评估，不能据此宣称抓取、放置或控制性能。正式比较前建议重跑并交换档位顺序，记录设备与环境。

### 输出与接入

- raw.json 保存逐图标注、预测、匹配索引、漏检索引、耗时与内存。timing.csv 每次计时一行。boxes 下为标注图，绿色为真值、蓝色为匹配、红色为误检。failures 另存漏检或误检图。performance.svg 并排比较平均延迟、P95、召回率与中心误差。
- summary.json 版本 1 由 [report.ts](report.ts) 校验，groups 是 B 的五组，sizes 是 C 的四档。可从 B 或 C 页面在本地读取，不上传。kind=fixture 的报告只用于测试，界面拒绝展示。kind=photos 需使用真实照片，格式检查不能认证拍摄真实性，作者仍需审阅。
- 组件 [Laboratory](../../components/laboratory/index.tsx) 接收 LaboratoryProps，experimentId 为 exp-a、exp-b 或 exp-c，默认 A。Supervisor 在实验路由或研究面板挂载，传只读 graph、lens 和 onLocate。可选 report 仅传已校验的实拍汇总。无报告时 B、C 显示待采集。正式研究登记需作者确认后更新实验状态和证据。未修改共享路由、数据库、锁文件或线上环境。
- 按 Supervisor 的 AGENT_OWNERSHIP.md，离线程序与依赖收在 src/content/experiments/，Node 测试位于 tests/experiments-simulation.test.ts，便于 npm test 发现。测试样本在本地运行时生成。浏览器检查需可用的 Playwright 与 Chromium，在仓库根目录运行 `node src/content/experiments/browser.mjs`，可设置 PLAYWRIGHT_MODULE、CHROME_PATH、LAB_URL。Python 测试在本目录执行 `python test_detection.py`。

## 流程验证记录

2026-12-12 在 macOS arm64、Python 3.14.7 上运行 `run-bc.py --fixture`，再以 `--device mps` 独立复跑。同一程序按五种条件生成各一幅有测试标识的几何图，真实运行预训练模型。每个设备有 20 份图像与输入尺寸组合、100 个计时样本，另有每档 3 次预热。两个设备分别导出了 20 张画框图、14 张失败图。重新从 raw.json 汇总各档，与写入的指标一致。

| 流程样本 | 原始输出 | 计时 | 测试图表 |
|---|---|---|---|
| [CPU](runs/fixture-cpu/summary.json) | [逐图 JSON](runs/fixture-cpu/raw.json) | [CSV](runs/fixture-cpu/timing.csv) | [SVG](runs/fixture-cpu/performance.svg) |
| [MPS](runs/fixture-mps/summary.json) | [逐图 JSON](runs/fixture-mps/raw.json) | [CSV](runs/fixture-mps/timing.csv) | [SVG](runs/fixture-mps/performance.svg) |

[测试样本上的框](runs/fixture-cpu/normal-320.png) 与 [同一样本的漏检输出](runs/fixture-cpu/normal-960-failure.png) 用于检查绘制和失败导出。当前环境 MPS 运行较慢，建议先用 CPU。测试期间有其他开发进程运行，设备间没有控制负载。这些记录只能验证代码路径，不能用来推断遮挡、光照、分辨率或设备对真实杯子检测的影响。Windows、CUDA 和真实拍摄数据尚未验证。

### 前端验收范围

采用项目的深色观测台和系统中文字体，主体展示轨迹和误差，移动端在滑杆上方保留当前读数。文案以学生可复算的位置、时间和阈值为主。未引入营销模板、装饰动画或外部照片。

Playwright 在 Chromium 检查 1440、1024、820、768、390、320 px，没有文档横向溢出。通过触摸模拟、键盘调参、暂停、单步、重置、导出回放、减少动态的静止初始状态，以及拒绝测试报告和无效文件的检查。浏览器导出与 Node 的同配置误差逐帧差值小于 10⁻⁹ mm。实机触控、接入正式路由后的图谱跳转、实拍报告展示仍待复核。

design-taste-frontend 三轮后为 GATE: OPEN 10，未使用豁免。copy-actions（首屏有五个操作）、moment-none（未使用指定动效）、hero-screen（内容超过一屏）、one-heading（标题与实验问题共存）、container 和 container-edges（两处检查未识别模块化容器）、另一条 container-edges 和 row-lines（面板保留内边距）、split-pair（双栏首行相差 12 px）、no-visual（手机图形占比低于宣传页要求）保留。另有 10 项非阻塞提示，涉及图形占比、中文标题、按钮和字数等。此处优先保留实验控件和读数。通用网页门禁未通过。

独立预览的生产构建也通过了上述浏览器回放。性能脚本在 1440 和 390 px 各测三轮，0 项失败、4 项警告（主机负载和解析的 JS 体积），无失败请求，布局偏移为零。布局脚本带截图运行时因未识别模板容器而异常，改用 JSON 输出后检查了五档宽度，均报告缺少全局 .wrap，未测得横向溢出。页面使用局部 CSS Modules 容器。

仓库检查通过类型检查、96 项 Node 测试、3 项 Python 测试、根项目生产构建与临时 SQLite 集成测试。内容和离线链接校验各有 0 个阻塞与 18 个基线提醒。A 的第二次运行与归档的 CSV、JSON 和 SVG 逐字节相同。
