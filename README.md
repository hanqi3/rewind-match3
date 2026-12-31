# Rewind · 倒带三消

在 45 关钟楼庭院冒险里，消耗时砂倒带一步，让消除产生另一条时间线。

[在线试玩](https://hanqi3.github.io/rewind-match3/)

手机和电脑均可直接开始，不需要注册。网页、iOS 和不同浏览器各自在本地存档。隐私浏览、清除网站数据或删除 App 可能会丢失进度。

## 试用特殊棋子

电脑上显示可操作的竖屏 iPhone 界面，手机上直接全屏游玩。打开「玩法」→「试用特殊棋子」，点顶部图标可单独试用，交换棋盘上相邻的道具可测试组合技。按住特殊棋子预览命中范围，松开引爆。试用不扣正式关卡的步数，也不修改存档。

## 怎么玩

- 首关将中间高亮的红心向上滑，凑成直线四连，再点击火箭。也可依次点两颗相邻普通棋子。无效交换不扣步。
- 横竖四连生成相应方向的火箭，T 或 L 形生成炸弹，2×2 生成螺旋桨，直线五连生成光球。单点特殊棋子引爆，拖向相邻特殊棋子触发组合。把光球拖到普通棋子上可以指定清除颜色。
- 两枚火箭清十字，火箭加炸弹清三行三列，双炸弹清 7×7，双光球全屏清除。光球搭配其他道具会转化数量最多的颜色，螺旋桨可以携带火箭或炸弹飞向目标。
- 合成道具补充时砂，上限 9。点击沙漏可倒回刚结束的一步。消除带裂纹的棋子可冻结 3 秒，期间交换不扣步，暂停和消除动画不占用倒计时。
- 收集目标棋子、消掉冰晶覆盖的格子、击碎时间锁或达到目标分。每局各有一次锤子、清行、清列和洗牌。通关可得金币，失败时每局最多使用 100 金币增加 5 步。
- 点击暂停可设置音乐、音效、触感和交换提示。触感取决于设备支持。完成一回合后自动保存，重新打开选择继续游戏。

## 网页与 iOS

仓库根目录和 ios-preview/ 两个入口均加载 site/dist 下的资源，和 iOS 共用同一份代码。游戏不请求远端配置。发布新网页后，需重新构建 App 才能把更新带入已安装版本。

网页可直接打开 site/dist/index.html。推荐在本目录执行下方命令，然后访问 http://localhost:8080/ 。部署到静态网站时仅上传 site/dist 内的内容。

    python3 -m http.server 8080 --directory site/dist

iOS 使用 SwiftUI、WKWebView 和本地文件，附带原生触感及存档备份。支持 iOS 16 及以上的 iPhone 竖屏。Xcode 工程直接引用 ../site/dist，复制时请保留整个 Rewind 目录。

1. 在 Mac 上用 Xcode 打开 ios/RewindMatch3.xcodeproj，选择 RewindMatch3 和 iPhone 模拟器，按 ⌘R。无需安装第三方包。project.yml 只供需要重建工程时使用。
2. 真机运行需要在 Signing & Capabilities 选择开发团队，按需改为自己可用的 Bundle ID。默认沿用 io.github.hanqi3.rewindmatch3。仅在相同应用容器内，第一次启动时才会尝试导入旧版的过关星数和金币等数据。
3. 工程未签名。构建状态见 [GitHub Actions](https://github.com/hanqi3/rewind-match3/actions/workflows/ios-build.yml)。可在 Mac 上执行 bash checks/ios-build.sh 构建模拟器版本并对比包内资源。

## 开发和测试

- site/dist/levels.js 包含关卡布局、消除检测和爆炸结算。buildLevels 中的 moves、target、need 决定当前关卡目标。RAW 的旧步数和分数仅用于对照。
- site/dist/game.js 负责回合、连锁、洗牌、提示和倒带。app.js 与 style.css 负责渲染与操作，audio.js 沿用原项目声音。
- 在解压目录运行 node checks/contracts.cjs 验证合成、组合、工具与回溯。运行 python3 checks/integrity.py 检查打包引用与文件摘要。
- node checks/play.cjs 80 可复现 checks/balance.txt。每行依次为关卡、通过局数/尝试局数、平均使用步数。每关 80 个种子，一半选评分最高的走法，一半从前五种随机选择。未使用倒带、冻结赠步、额外工具或金币续步。结果只用于难度比较，不能代替真人试玩。

## 历史版本

[原网页预览](https://hanqi3.github.io/rewind-match3/ios-preview/legacy.html) · [经典版](https://hanqi3.github.io/rewind-match3/classic.html) · [更新前的完整源码](https://github.com/hanqi3/rewind-match3/tree/459eb4080958320e5073b0f0f725cbff8f7ff877)
