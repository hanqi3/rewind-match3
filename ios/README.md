# 倒带三消 · 原生 iOS 版（v2.0.0）

同一套「倒带三消」玩法，重做成一部完整可玩的原生 iPhone 应用：SwiftUI + CoreGraphics 手绘棋盘与原创美术，离线单机，iOS 16.0 及以上，无第三方依赖，无广告、无内购、无联网请求。

> 画面预览：[`Screenshots/`](Screenshots/) · 构建状态：GitHub Actions 的 macOS 15 / Xcode 模拟器编译并截图，另行构建了未签名真机 IPA。

## 现在就能玩的三条路

### 1. 浏览器立刻体验（最快）
网页原版依然在线：<https://hanqi3.github.io/rewind-match3/>  
它和 iOS 版是同一套核心规则，但画面是网页美术；iOS 版有全新的原生宫殿美术、登录/主页/地图/开局/结算全流程。

### 2. 在 Mac 的 iPhone 模拟器里直接运行（无需签名）
需要一台装有 Xcode 15+ 的 Mac：

```bash
cd ios
brew install xcodegen
xcodegen generate
open RewindMatch3.xcodeproj
```

在 Xcode 顶部选择任意 iPhone 模拟器，按 `⌘R` 即可试玩。也可以用命令行：

```bash
cd ios
xcodegen generate
xcodebuild -project RewindMatch3.xcodeproj -scheme RewindMatch3 \
  -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath build-sim CODE_SIGNING_ALLOWED=NO build
```

### 3. 在真 iPhone 上安装
我无法替你的手机完成 Apple 签名（没有你的 Apple ID / 开发者账号），所以发布的是**未签名 IPA**，iOS 不会直接点开安装。请选择一种方式：

- **AltStore / Sidekick**：电脑安装 AltStore，把下面的 IPA 加入 AltStore，用你的 Apple ID 免费签名安装（免费账号有效期 7 天，到期重签）。
- **Sideloadly / iOS App Installer**：连接 iPhone，把 IPA 拖入 Sideloadly，输入 Apple ID 由电脑签名安装。
- **Xcode 真机调试**：用 Xcode 打开 `RewindMatch3.xcodeproj`，在 *Signing & Capabilities* 选择你的 Team / 改一个唯一 Bundle ID，然后 `⌘R`。直接使用本仓库的源码即可。
- **有付费开发者账号**：可用 Apple Configurator / Xcode 导出签名的可安装包，或自行上 TestFlight / App Store。

**下载（GitHub Release）**：<https://github.com/hanqi3/rewind-match3/releases/tag/rewind-ios-v2.0.0>
- [`RewindMatch3-unsigned.ipa`](https://github.com/hanqi3/rewind-match3/releases/download/rewind-ios-v2.0.0/RewindMatch3-unsigned.ipa)（真机未签名包，约 0.87 MB，由 CI 对应 16bcf8be 的构建产出）
- [`RewindMatch3-screenshots.zip`](https://github.com/hanqi3/rewind-match3/releases/download/rewind-ios-v2.0.0/RewindMatch3-screenshots.zip)（iPhone SE 3 模拟器实际运行截图：登录、主页、地图、开局、正式对局、新手引导 6 张）

CI 每次推送也会在 [Actions](https://github.com/hanqi3/rewind-match3/actions) 生成同名 IPA 与截图 Artifacts。

## 玩法与内容（iOS 原生版）

- **完整流程**：首次启动创建本机档案（昵称必填/可选、邮箱可选，全部仅存本机）→ 王庭主页 → 冒险地图 → 开局准备 → 对局 → 胜利/失败结算 → 下一关/重来/回地图。底部 王国 / 冒险 / 我的 三个页签；设置、玩法说明、个人资料（统计、AURA 节奏笔记、最近记录、退出登录确认）。
- **序章「校准」**：时钟精灵「嘀嗒」逐步教练式引导（可跳过），先学会交换、倒带一次，再进入正式关卡；一共 15 个正式关卡，分三章：翡翠序曲、暮色钟楼、星穹之巅。
- **倒带 = 时砂**：每关 3–5 枚时砂（最多存 9），花 1 枚回退到上一步，棋盘、得分、剩余步数逐格还原；连续倒带 1/2/3 道裂缝叠加（上限 3）。失败后也能花费时砂倒带重来。
- **时间锁 · 路障**：锁住的宝石不可交换也不参与三消，消除它相邻的宝石可震裂锁；有 1–2 点耐久；红色倒计时锁每走一步减 1，归零崩解并留下 2 道裂缝。过关必须清除全部时间锁。
- **裂缝冻结**：消除带粉色裂纹的宝石，立刻冻结 3 秒；倒计时内可自由交换，不计步数、不进历史，结束后继续结算。
- **时间晶体**：四连生成晶体并保留，消除晶体收集它、补 1 枚时砂（至多 9）；第 5 关起部分关卡要求收集晶体才可过关。
- **交叉 · 时间塌缩**：同一次消除中横排与竖排相交（L / T 形），以交点为中心清除周围 3×3，是大范围破锁与抢分手段。
- **三种有限道具**（每关各 1 次）：洗牌（免费重排，保证无现成三消且有可走步）、清列 / 清行（选择一整行/列，消耗 1 步，清除路上所有未锁宝石；对线上/邻接的锁造成伤害；被锁的宝石不参与消除）。
- **智能节奏 AURA**：完全在本机运行的轻量自适应难度。依据最近表现微调目标分（约 -14% 到 +10%）、步数（±1~3）、倒计时锁时长和一格锁耐久；连败会放宽，连胜会略加挑战；可在设置中关闭。
- **视听**：6 种玻璃质感宝石、原创时钟精灵和粉金宫殿手绘、环形时间轴、VHS 倒带噪点、得分飘字/爆裂粒子、时间冻结 HUD、9 个由脚本合成的原创 WAV 音效（开关可调）、触感反馈（开关可调）。

## 目录

```
ios/
  project.yml            XcodeGen 工程定义（iOS 16，Swift 5.9，仅 iPhone 竖屏）
  Sources/               14+1 个 Swift 文件（引擎、模型、自检、视图、手绘美术、音效）
  Resources/             AppIcon（原创 1024 图标）与 Sounds/*.wav（9 个原创音效）
  Screenshots/           模拟器实际运行截图（750×1334，iPhone SE 3 尺寸）
  ci/push_api.js         本次开发时因本机直连 GitHub 不稳定而用的 Git Data API 推送脚本
.github/workflows/ios-build.yml   CI：XcodeGen → 模拟器编译 → 截图/引擎自检 → 未签名 IPA
```

## 自动化验证

- GitHub Actions 工作流 `.github/workflows/ios-build.yml`：模拟器 Debug 构建、6 个核心界面状态的实际截图（登录、主页、地图、开局、正式对局、教学），以及 Release `iphoneos` 未签名 IPA 打包。工作流 run `50478781359`（提交 `16bcf8be`）已成功完成，发布的 IPA 和截图来自这一次构建。
- **已有一个同步编译通过但尚未完成验证的后续版本**：提交 `77f68743` 修复了开局页主按钮在小屏被滚出首屏、地图副标题被截断的问题，并新增了 `-demo selftest` 引擎自检和 9 个额外界面演示状态。该提交的模拟器编译已通过，但截图/自检阶段的 CI 任务长时间停在截图步骤，没有产出可用 Artifacts，因此它**不在**上面发布的 IPA 中，也不要把自检称为“已通过”。
- `-demo selftest` 的源码在 `ios/Sources/EngineSelfTest.swift`，仅在自检模式运行并尝试写入 Documents/selftest.txt。等后续有人拉到 Mac/CI 上验证通过后再作为回归测试使用。

## 已知边界（如实说明）

- 这是**单机离线原型**：登录是本机档案，不是联网账号；没有云同步、排行榜、内购或推送。
- 未签名 IPA 不能直接安装到未越狱的 iPhone；需要你自己用 Apple ID 侧载或 Xcode 签名。若没有 Mac/Apple 账号，最省事的仍是先玩网页版。
- 只在 iPhone SE 3 的模拟器（375×667pt）上做主视觉验收；更大屏幕会等比扩展，但尚未逐个机型截图；未做 iPad 专门适配。
- 自动化覆盖的是引擎逻辑、构建与界面截图；没有在真实触屏 iPhone 上执行 XCUITest 手势回归。拿到真机后如发现手感/布局问题，请把机型与截图发我，我继续改。
