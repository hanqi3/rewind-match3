# Rewind · iOS 7.0

仓库根目录和 ios-preview/ 两个入口均加载 site/dist 下的资源，和 iOS 共用同一份代码。游戏不请求远端配置。发布新网页后，需重新构建 App 才能把更新带入已安装版本。

网页可直接打开 site/dist/index.html。推荐在仓库根目录执行下方命令，然后访问 http://localhost:8080/ 。部署到静态网站时仅上传 site/dist 内的内容。

    python3 -m http.server 8080 --directory site/dist

iOS 使用 SwiftUI、WKWebView 和本地文件，附带原生触感及存档备份。支持 iOS 16 及以上的 iPhone 竖屏。Xcode 工程直接引用 ../site/dist，复制时请保留整个 Rewind 目录。

1. 在 Mac 上用 Xcode 打开 ios/RewindMatch3.xcodeproj，选择 RewindMatch3 和 iPhone 模拟器，按 ⌘R。无需安装第三方包。project.yml 只供需要重建工程时使用。
2. 真机运行需要在 Signing & Capabilities 选择开发团队，按需改为自己可用的 Bundle ID。默认沿用 io.github.hanqi3.rewindmatch3。仅在相同应用容器内，第一次启动时才会尝试导入旧版的过关星数和金币等数据。
3. 工程未签名。构建状态见 [GitHub Actions](https://github.com/hanqi3/rewind-match3/actions/workflows/ios-build.yml)。可在 Mac 上执行 bash checks/ios-build.sh 构建模拟器版本并对比包内资源。

当前工程编译 Shell/ 下的 Swift 入口。Sources/ 和 Resources/ 保留旧版原生实现，未加入 7.0 构建。

设置底部连续点五下版本号可查看本机主线记录。选择导出 CSV，在 iOS 系统分享面板中自行选择保存位置。

## 构建记录

- 2027-01-02：共享站点资源更新至 v74（时之苔路障、时光竞速模式、无尽修复、中英双语）。Actions 构建的未签名 IPA 会一并打包最新 `site/dist`；重新签名安装即可获得以上内容。
- 2027-01-02：7.0.0（7）离线打包 v79，共享时间残影、竞速、回放与关卡实验室。
