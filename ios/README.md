# 倒带三消 · 原生 iOS 工程（v3）

> SwiftUI + Canvas + AVFoundation 的单机原生版本。与仓库里的 WebGL / WebAudio 预览版是两套独立实现；**零第三方依赖**（Xcode 工程由 XcodeGen 生成）。

## 先体验网页版

在线试玩：https://hanqi3.github.io/rewind-match3/ （自动进入 iOS 风格交互预览，手机真全屏、带原创配乐与 45 关）

Web 预览与原生工程共用同一套玩法设计，但关卡命名、数值与音频实现各自独立，不保证存档互通。

## v3 原生版包含什么

| 模块 | 内容 |
| --- | --- |
| 关卡 | **45 正式关 + 1 教学关**，5 章：翡翠序曲、暮色钟楼、星穹之巅、潮汐回廊、永恒钟心；另有 序章·校准。每关独立步数、目标分、时砂、锁、晶体、2/3 星阈值；本地进度、最高分、金币、星级与设置持久化。 |
| 特殊棋子 | **火箭 / TNT / 螺旋桨 / 光球** 四种，由四连、L/T、2×2、五连生成；保留并升级手绘 Canvas 美术、专属动画与爆炸/追踪/光球效果。 |
| 组合技 | 特殊棋子两两交换触发，含火箭×火箭十字、火箭×TNT 三行三列、TNT×TNT 巨型爆破、螺旋桨追踪系列、光球系列；特殊棋子可再点引爆，倒带快照保留棋盘上的特殊棋子。 |
| 时间机制 | 消耗时砂倒带一步（分数 / 步数 / 棋盘回退）；连续倒带叠加碎裂，消除裂缝棋子冻结 3 秒，冻结内交换不耗步；四连 / 五连 / 组合技补充时砂。 |
| 障碍 | 普通时间锁、2 级加固时间锁、带红色倒计时环的计时锁；计时锁每步减 1，归零自毁并留下 2 道裂缝。 |
| 道具 | 洗牌 / 清列 / 清行各 1 次；与特殊棋子、锁、裂缝互动。 |
| 原创音频 | `Resources/Sounds/` 共 **24 个 WAV**：2 首循环 BGM（`bgm_lobby.wav` 首页八音盒、`bgm_game.wav` 对局拨弦+沙锤）+ 22 个音效（点击、多级连锁 match/cascade、特殊棋子 rocket/tnt/propeller/light、组合技 combo、倒带、冻结、锁碎裂、道具、胜负、晶体等）。由 `AudioDirector.swift` 统一管理，首次手势后启动；音乐 / 音效开关独立并持久化。 |
| 适配 | 6 个界面 + 5 种弹层；首页 / 地图 / 开局动态显示 5 章 45 关；针对 375×667（iPhone SE）与更大屏做过小屏适配：开局页内容可滚动，底部 CTA 固定 56pt 高，首页 hero 252pt 精确不压顶栏。 |

## 工程结构

```text
ios/
  project.yml                 XcodeGen 工程描述（iOS 16，Swift 5.9，bundle id io.github.hanqi3.rewindmatch3）
  Sources/
    RewindMatch3App.swift     入口
    Models.swift              Level / Gem / SpecialKind / chapterName
    Levels.swift              45 正式关 + 校准关的数据
    GameEngine.swift          交换、消除、特殊棋子、Combo、倒带、冻结、锁、道具
    EngineSelfTest.swift      引擎自检（被 CI 调用）
    GemArt.swift              四类特殊棋子 / 宝石矢量 Canvas 美术
    BoardView.swift           棋盘 Canvas + 输入 + 爆破/飞行动画
    GameScreen.swift          对局 HUD、道具栏、暂停
    GameOverlays.swift        胜利 / 失败弹层
    HomeViews.swift           首页（动态英雄卡 / 章节进度）
    MapProfileViews.swift     冒险地图 / 我的 / 设置 / 玩法手册
    PreGameView.swift         开局预览与开始挑战
    LoginView.swift           本机档案入口
    RootView.swift            根路由与过场
    Artwork.swift             城堡、时钟精灵、图标等 SwiftUI 矢量画
    Theme.swift               设计令牌、CandyButtonStyle、GoldButton、旧 SoundBox 兼容
    AppModel.swift            状态、存档、进度、演示启动参数
    AudioDirector.swift       BGM 循环、音效播放、音乐/音效总线、持久化
  Resources/
    Assets.xcassets/           AppIcon 等
    Sounds/                   24 个原创 WAV
  tools/                      audio-synth.py / gen_sounds.py 等资源生成脚本
```

## 构建与验证

**本地需要：** macOS 14+、Xcode 15+、XcodeGen（`brew install xcodegen`）。无签名的 Linux/Windows 主机不能构建 iOS。

```bash
cd ios
xcodegen generate
xcodebuild -project RewindMatch3.xcodeproj -scheme RewindMatch3 \
  -destination 'platform=iOS Simulator,name=iPhone 16' build
open RewindMatch3.xcodeproj   # 选择模拟器运行
```

**GitHub Actions（本仓库实际用的路径）：** `.github/workflows/ios-build.yml` 在 push `ios/**` 或手动 `workflow_dispatch` 时运行（macos-15 runner + Xcode + XcodeGen）：

1. 以 Debug / iphonesimulator 构建原生 App；
2. 启动模拟器，用 `-demo login|home|map|pregame|game|tutorial` 参数逐个进入界面并截图；
3. 以 Release / iphoneos **无签名** 构建并打包 `RewindMatch3-unsigned.ipa`；
4. 上传 artifacts：`simulator-screenshots`（各界面 PNG + 构建/运行日志）和 `RewindMatch3-unsigned-IPA`。

> **安装说明（重要）：** CI 只产出未签名 IPA，没有 Apple 开发者证书和描述文件，因此**不能直接安装到普通 iPhone**，也不在 App Store 上架。真机安装需要 Apple Developer 账号（付费个人/公司或 Xcode 免费开发签名）重新签名或从 Xcode 直接运行。请勿相信“下载即可安装”的说法。

### 最近一次验证事实

- 模拟器 Debug 构建、无签名设备构建、截图步骤均在 GitHub Actions 通过（run `52948938268`，commit `b6ae400` 之前是编译错误修复，后续均成功构建）。
- 最新一次 UI 小屏修复（commit `00e0aa3`：首页 hero 不再压顶栏、开局页开始按钮不再被拉伸）已通过 CI（run `52953977144`，attempt 2）：模拟器构建、6 个界面截图、无签名设备 IPA 构建与 artifacts 上传全部成功；已人工目检最新 `home.png` 与 `pregame.png`，顶栏不再被遮挡、开始挑战按钮恢复 56pt、内容可滚动。
- WebGL 预览的自动验收另见 [`../ios-preview/README.md`](../ios-preview/README.md)：40+ 步真实浏览器断言、45 关数据校验、2700 局模拟平衡报告。

## 已知限制

- 音频为程序化合成的原创资源，不同设备扬声器/耳机响度体感略有差异；触感反馈仅支持有 Taptic Engine 的真机，模拟器上不触发。
- 第 45 关等终盘关卡较难；模拟机器人不使用玩家可用的倒带连招与道具策略，真人实战体验会更宽松。
- 原生与 Web 预览的关卡表、章节名、音频为各自实现，不共享数据和存档。
