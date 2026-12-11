# DeepSeek Dino

**简体中文** · [English](README.en.md)

在 DeepSeek Harness 的输入框上方玩一局像素跑酷。灵感来自 Chrome 离线小恐龙游戏，跳过仙人掌，挑战自己的最高分。

[下载发布包](https://github.com/XianZiyu/dsh-dino-run/releases/latest) · [报告问题](https://github.com/XianZiyu/dsh-dino-run/issues)

![小恐龙在 DeepSeek Harness 输入框上方跳过仙人掌](docs/gameplay.png)

## 安装

**体验当前源码。** 打开 DeepSeek Harness 的「插件 → 添加插件」，输入 `github:XianZiyu/dsh-dino-run`，安装并启用。如果提示重启，按提示操作。

使用 DSH 命令行时，可以直接安装到当前使用的 profile。桌面版通常用 `desktop`，网页版通常用 `web`。

```sh
dsh plugin --profile desktop add github:XianZiyu/dsh-dino-run
# Web profile
dsh plugin --profile web add github:XianZiyu/dsh-dino-run
```

**安装已发布版本。** 到 [GitHub Releases](https://github.com/XianZiyu/dsh-dino-run/releases) 下载 `dsh-dino-run-*.tgz`，在「添加插件」中填入文件的本地绝对路径。设置页和失焦暂停功能从 `v0.1.1` 起提供。

## 怎么玩

默认情况下，DeepSeek Harness 的「深度求索中」持续约 5 秒后，跑道入口会出现在输入框上方。点击「点击开始」即可开跑。

| 操作 | 方法 |
| --- | --- |
| 跳跃 | 空格、↑ 或 W，触屏设备轻点跑道 |
| 暂停与继续 | 切到输入框或其他控件时暂停，点回跑道继续 |
| 重开 | 游戏结束后按空格，或点击跑道 |
| 退出 | 跑道获得焦点时按 Esc，触屏设备轻点「退出」 |

只有恐龙和仙人掌的实心像素重叠才算撞到障碍。间距随机变化，游戏结束后可以查看本局里程和最高分。

## 设置

打开 **设置 → DeepSeek Dino**。偏好和最高分保存在当前客户端。

| 设置项 | 作用 |
| --- | --- |
| 思索时显示小恐龙 | 控制输入框上方的跑酷入口 |
| 登场等待时间 | 从深度思索开始计时，默认 5 秒 |
| 游戏难度 | 简单、普通、困难，影响速度和障碍间距，下一局生效 |
| 底部彩蛋 | 开关空闲时游走的小恐龙 |
| 彩蛋计时 | 可分别填写首次等待、再次出现间隔和停留时长的最短、最长秒数。两值相同则按固定时间 |
| 最高分 | 查看或重置本地纪录 |

## 常见问题

- **没看到「点击开始」**。确认插件已启用，且当前会话显示「深度求索中」并达到设定的等待时间。深度思索提前结束时，本轮入口会取消。
- **按空格没有跳跃**。先点击跑道，让游戏获得焦点。焦点在输入框或设置控件时，按键会交给宿主。
- **找不到设置页**。如果装的是首发版 `v0.1.0`，请更新到 `v0.1.1` 或更高版本。

## 兼容性与数据

插件在 DeepSeek Harness 图形界面运行。开局、失焦暂停、点回继续和菜单按键已在 Windows 版 DeepSeek Harness 0.2.2 实测。

插件本身不发起网络请求。最高分、游戏偏好和开发面板位置通过当前客户端的本地存储保存。

## 许可证

[MIT](https://github.com/XianZiyu/dsh-dino-run/blob/main/LICENSE)

## 收录声明

本项目授权 [DSH Plugin](https://dsh-plugin.org/) 收录本仓库，并在该站展示插件信息。
