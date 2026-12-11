# DeepSeek Dino

[简体中文](README.md) · **English**

Play a pixel-art runner above the composer in DeepSeek Harness. Inspired by Chrome's offline Dino game, it lets you jump over cacti and try to beat your best score.

[Download the latest release](https://github.com/XianZiyu/dsh-dino-run/releases/latest) · [Report an issue](https://github.com/XianZiyu/dsh-dino-run/issues)

![DeepSeek Dino running above the composer](docs/gameplay.png)

## Install

**Install from GitHub.** Open **Plugins → Add plugin** in DeepSeek Harness, enter `github:XianZiyu/dsh-dino-run`, then install and enable the plugin. Restart Harness if prompted.

If you use the DSH CLI, pick the command for your profile.

```sh
# Desktop profile
dsh plugin --profile desktop add github:XianZiyu/dsh-dino-run

# Web profile
dsh plugin --profile web add github:XianZiyu/dsh-dino-run
```

**Install a release.** Download `dsh-dino-run-*.tgz` from [GitHub Releases](https://github.com/XianZiyu/dsh-dino-run/releases). In **Add plugin**, enter the absolute path to the downloaded file. The settings page and automatic pause on focus loss are available from `v0.1.1`.

## Play

By default, the entry appears above the composer after about five seconds of deep thinking. Select **Play** to begin.

| Action | How |
| --- | --- |
| Jump | Press Space, ↑, or W, or tap the track on a touchscreen |
| Pause and resume | Switch focus to the composer or another control to pause, then click the track to resume |
| Restart | After the run ends, press Space or click the track |
| Exit | Press Esc when the track has focus, or tap **Exit** on a touchscreen |

A collision counts when the dinosaur's solid pixels overlap the cactus. Obstacle spacing varies, and the results show your distance and best score.

## Settings

Open **Settings → DeepSeek Dino**. Preferences and your best score are stored on the current client.

| Setting | What it does |
| --- | --- |
| Show Dino while thinking | Toggles the game entry above the composer |
| Appearance delay | Sets the wait from the start of deep thinking. The default is 5 seconds |
| Difficulty | Easy, Normal, or Hard. Controls the speed and obstacle spacing from the next run |
| Wandering Dino | Toggles the dinosaur that occasionally appears at the bottom of the window while idle |
| Appearance timing | Set the minimum and maximum seconds for the first wait, the interval, and the time on screen. Use the same value for both to set a fixed time |
| Best score | View or reset your local record |

## Troubleshooting

- **The start prompt is missing.** Check that the plugin is enabled and that the current turn has been in deep thinking for at least your configured delay. If thinking ends sooner, the prompt stays hidden for that turn.
- **Space doesn't jump.** Click the track to give the game focus. When the composer or a settings control has focus, Harness handles the keys.
- **Settings are missing.** Update to `v0.1.1` or later.

## Compatibility and data

The plugin runs in the DeepSeek Harness graphical interface. Starting, pausing on focus loss, resuming with a click, and using menu shortcuts were tested on DeepSeek Harness Desktop 0.2.2 for Windows.

The plugin makes no network requests. It saves your best score, preferences, and developer panel position in local storage on the current client.

## License

[MIT](https://github.com/XianZiyu/dsh-dino-run/blob/main/LICENSE)

## Catalog listing

This project authorizes [DSH Plugin](https://dsh-plugin.org/) to index this repository and display its plugin information.
