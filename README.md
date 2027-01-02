<p align="center">
  <img src="icons/128.png" width="96" height="96" alt="blue-killer 忍者图标">
</p>

<h1 align="center">blue-killer</h1>

<p align="center">简体中文 · <a href="README.en.md">English</a></p>

<p align="center">在 X 上隐藏干扰内容，随时回看匹配的推文。</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-blue?style=flat-square" alt="GPL-3.0"></a>
  <a href="https://ko-fi.com/lockekk"><img src="https://img.shields.io/badge/Ko--fi-Buy%20me%20a%20coffee-FF5E5B?style=flat-square&logo=kofi&logoColor=white" alt="在 Ko-fi 上请我喝杯咖啡"></a>
</p>

blue-killer 是一款适用于 Chrome 和 Firefox 的扩展，可按蓝标、关注状态、中文推文、广告和关键词过滤内容。你可以查看匹配原因，打开原推文，或稍后从记录中回看。扩展弹窗默认使用**简体中文**，可在顶部切换到 **English**。已选择的语言会保留。

## 在 Chrome 中安装

需要 Chrome 130 或更高版本。

1. 在 [Chrome 应用商店中打开 blue-killer](https://chromewebstore.google.com/detail/blue-killer/jnlciflnjglkhahjdikegbbbndkgkjca)。
2. 点击「添加至 Chrome」，再点击「添加扩展程序」。
3. 刷新已打开的 X 标签页。在 Chrome 的扩展程序菜单中固定 **blue-killer**。

## 在 Firefox 中安装

需要桌面版 Firefox 144 或更高版本。0.2.3 版已提交至 Firefox 附加组件商店。上架后，在商店搜索 `blue-killer`，点击「添加到 Firefox」，确认安装后刷新 X 标签页。

如需提前试用，请下载并解压本仓库的源代码，在仓库根目录运行 `python3 build_firefox.py`（需要 Python 3.9 或更高版本）。打开 `about:debugging#/runtime/this-firefox`，点击「临时载入附加组件」，选择 `dist/` 目录中以 `-firefox.zip` 结尾的文件，然后刷新 X 标签页。重启 Firefox 后，临时扩展会被移除。

### Android 版 Firefox 设置预览

以下截图来自在 Pixel 9 上临时安装的测试版。新版设置界面尚未上架 Firefox 附加组件商店。过滤功能仅适用于在 Firefox 中打开的 x.com 网页。

<p align="center">
  <img src="docs/screenshots/zh-filters.png" height="400" alt="Android 版 Firefox 中的过滤设置，已开启「在 X 上隐藏」，关键词输入框为空">
  <img src="docs/screenshots/zh-rules.png" height="400" alt="默认规则分别匹配未关注的蓝标作者和广告">
</p>

## 升级说明

新安装时默认隐藏直接匹配规则或关键词的推文和回复。旧设置或备份中缺少此选项时，也会默认开启。如果你之前明确关闭了它，升级后仍会保持关闭。若只想预览匹配结果，请取消勾选「匹配规则或关键词的推文和回复」，然后点击「保存」。

## 哪些内容会被隐藏？

默认跳过 X 浏览历史、列表和通知（包括单个列表页面）。如需过滤这些页面，在「过滤设置」中取消勾选「跳过 X 浏览历史、列表和通知」并保存。升级后自动生效，无需导入设置。

启用过滤时，扩展会隐藏「Live on X」面板和手机时间线上方的直播栏。普通推文仍按原有规则处理。

**打开推文详情时，当前推文始终可见。** 回复和同一讨论串中的其他推文仍按规则过滤。从「已保存的匹配记录」打开推文时也一样。返回时间线后恢复正常过滤。

| 匹配情况 | 处理方式 |
| --- | --- |
| 推文或引用内容中的作者或文字命中例外列表 | 整条推文保持可见。例外优先。 |
| 推文或被引用推文的作者在过滤列表中 | 隐藏整条推文。 |
| 推文或回复直接匹配规则或关键词 | 默认隐藏。若只想预览，可在「过滤设置」中关闭对应选项。 |
| 被引用的推文匹配规则或关键词 | 隐藏包含该引用的整条推文。 |
| 推文提及 Grok 或向 @grok 发出请求 | 隐藏该推文。扩展还会单独隐藏 Grok 工具和导航入口。 |
| 出现 Premium 订阅提示 | 隐藏提示及含有「Subscribe to Premium」的推文。 |

Grok 和 Premium 过滤默认开启，可在「过滤设置」中分别关闭。仅出现 Grok 按钮或显示名称不会导致普通推文被隐藏。Grok 检测依赖文本匹配，可能误判英语中 grok 的普通用法。

## 设置过滤规则

打开「过滤设置」，勾选条件并点击「保存」。更改会应用到已打开的 X 标签页。

- **同一条规则内**，所有勾选的条件都必须满足。空规则会被忽略。
- **多条规则之间**，满足任意一条即可。默认第一条规则匹配你未关注的蓝标作者发布的所有语言的推文，第二条匹配广告。
- **关键词**独立匹配。用英文逗号或换行分隔多个词或短语。匹配时忽略大小写，支持部分匹配。

关注状态未知时，不会匹配「我未关注」。

X 可能省略数据或更改页面布局。仅凭广告位标记无法确认推文是广告，因此报告会显示「广告位（未确认）」。

## 作者、例外与设置备份

在「过滤设置」中输入完整的账号名（如 `@example`）或短语，用英文逗号或换行分隔。账号名匹配作者，忽略大小写。正文中仅提及某个账号不会触发作者过滤。过滤列表中的作者发布的推文会直接隐藏，普通关键词则遵循直接隐藏选项。

**例外列表优先。** 推文或引用内容的作者或文字命中例外时，整条推文保持可见，也不会新增匹配记录。已有记录会保留。

点击「保存」后，设置会保存在浏览器的本地扩展存储中。在同一浏览器个人资料中更新扩展时，设置会保留。移除或迁移扩展、更换个人资料前，请用「导出设置」备份过滤条件和语言偏好。「导入设置」会先验证文件，再请你确认是否覆盖现有设置。备份的 JSON 文件以明文保存账号名和关键词，不含历史记录。

## 匹配记录与隐私

扩展图标上的数字表示已保存的推文链接数。同一链接在多个标签页中出现或刷新后再次出现，只计一次。数量为零时不显示数字。弹窗还会显示当前已加载的推文中有多少条匹配。

「已保存的匹配记录」按最近匹配时间从新到旧排列，每页最多显示 40 条。你可以翻页查看原推文和被引用的推文。收起列表后，扩展会释放列表和索引占用的内存。

「复制记录」和「清空记录」作用于所有页面。复制时会临时生成完整的记录文本。清空后图标计数归零，偏好设置会保留。

扩展只读取 X 已在 `x.com` 和 `twitter.com` 上加载的内容，不会为分析推文发起额外请求。设置和匹配记录保存在浏览器的本地扩展存储中。在非无痕模式下，每条有可用 ID 的匹配推文只保留一条记录，包括链接、最近匹配时间、匹配原因及可用的引用链接。

如果写入下一批记录会使本地存储用量超过 8 MiB，扩展会暂停保存记录，为设置预留空间。复制并清空记录后即可恢复保存。

「复制摘要」不包含链接、推文正文或关键词的具体内容。「复制记录」包含链接和匹配的关键词，分享前请先检查。

## 开发

参阅 [Chrome、桌面版 Firefox 和 Android 版 Firefox 真机调试指南](docs/debugging.md)。

运行 `node --test filter.test.cjs counts.test.cjs` 测试过滤和存储功能。要在 Chromium 中测试历史记录分页、弹窗布局和模拟讨论串，请在仓库根目录运行以下命令。

```sh
npm install --no-save --package-lock=false playwright-core
npx playwright-core install chromium
node history.browser.cjs
node popup.browser.cjs
node replies.browser.cjs
```

安装桌面版 Firefox 和 Selenium 4.55.0 后，运行 `python3 firefox.browser.py`，在临时浏览器配置中用本地模拟时间线测试过滤、历史记录、图标计数和暂停功能。

## 支持

如果 blue-killer 让你更轻松地浏览 X，欢迎[在 Ko-fi 上请我喝杯咖啡](https://ko-fi.com/lockekk)。

## 许可证

[GNU 通用公共许可证第 3 版](LICENSE)
