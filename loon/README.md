# Loon

存放 Loon 使用的分流规则、插件、脚本和配置片段。

## 子目录

- `configs/`: Loon 配置片段或完整配置。
- `plugins/`: `.plugin` 插件文件。
- `rules/`: 由 `shared/rules/*.yaml` 自动生成的分流规则列表。
- `scripts/`: 插件或重写规则引用的脚本。

## 文件建议

- 插件使用 `.plugin` 后缀。
- 当前生成规则固定使用 `.list` 后缀，原公开路径保持不变。
- 脚本按语言使用 `.js` 等后缀。

## 已收录插件

酷安插件使用新版 Rewrite 语法，需要 **Loon 3.5.1（978）或更新版本**。YouTube 插件需要 **3.5.1（983）或更新版本**，SideStore 插件需要 **3.5.3（1007）或更新版本**。安装或更新插件前请检查版本与 Build。

可在 Loon 的插件详情查看版本日期，或在插件文件顶部查看 `#!date`。该字段使用北京时间的 12 位发布版本，例如 `202612041053`。`#!loon_version` 显示最低兼容版本。 [Loon 插件元数据](https://nsloon.app/docs/Plugin/#插件信息)

- [`plugins/coolapk.plugin`](plugins/coolapk.plugin) 独立控制酷安开屏、首页「头条」、每日热闻「全部」、评论区和帖子详情的广告过滤。原有响应改写已用 iOS 酷安 16.7.3 抓包回放验证，评论区过滤已有用户真机验证。开屏优化、首页「头条」、每日热闻规则及本次新增开关仍待真机验证。
- [`plugins/youtube-enhance.plugin`](plugins/youtube-enhance.plugin) 提供 YouTube / YouTube Music 去广告与播放增强。可单独关闭各列表广告过滤、账户设置改写和 InitPlayback 接管。原作者为 Maasea，遵循 Apache-2.0 许可。 [上游项目](https://github.com/Maasea/sgmodule)
- `plugins/youtube.plugin`: YouTube 与 YouTube Music 去广告及播放增强插件，作者为 [KnowSky404](https://github.com/KnowSky404)；当前版本仅适配 YouTube Music，YouTube 支持尚未实现。可通过远程链接直接安装，运行脚本全部托管于本项目，不调用第三方 Worker 或上游远程脚本。广告过滤、后台播放和画中画固定开启，仅向用户提供 Music 选段、升级入口及调试开关；不要与 `youtube-enhance.plugin` 同时启用。
- [`plugins/sidestore.plugin`](plugins/sidestore.plugin): SideStore 本机回环插件，作者为 [KnowSky404](https://github.com/KnowSky404)；使用 Loon 的 `include-tun` 和 `[IP Rewrite]` 替代 SideStore 访问 `10.7.0.1` 时所需的 LocalDevVPN 回环功能。无需脚本或 MITM，当前已核对官方配置，尚未完成真机续签验证。

### 酷安

在 Loon 的插件页面点「+」，粘贴远程插件链接并启用插件。启用 Loon 的 MitM，并确认系统已信任 Loon 的证书。[酷安插件链接](https://raw.githubusercontent.com/KnowSky404/ProxyKit/main/loon/plugins/coolapk.plugin)

在 Loon 的酷安插件详情中调整以下五个开关，默认全部开启。

- **过滤开屏广告**控制 `/v6/main/init` 的开屏配置改写及 `/v6/sponsor/loadAd` 中 `pid=splash_945` 的 GET 空列表响应。配置改写关闭回前台开屏及广告预加载，保留首页配置卡和其他设置。
- **过滤评论区广告**在 `/v6/feed/replyList` 只移除 `feedDetailReplySponsorCard`，保留正常评论及其顺序。
- **过滤帖子详情广告**在 `/v6/feed/detail` 移除 `detailSponsorCard`，保留帖子正文、置顶评论和其他详情。
- **过滤首页头条广告**在 `/v6/main/indexV8` 移除启动、刷新及翻页响应中的顶层 `card/sponsorCard`，保留正常帖子、轮播、刷新卡及顺序。
- **过滤每日热闻广告**在 `/v6/page/dataList` 匹配「每日热闻 → 全部」的标签组合，只移除 `card/sponsorCard`，保留普通帖子及顺序。

若更新酷安后发现正常评论缺失，可单独关闭「过滤评论区广告」并刷新评论。酷安插件会放行该接口的原始响应，其他广告过滤开关可继续开启。

插件使用 Loon 内置 JSON 改写和 Mock 功能处理上述 `api.coolapk.com` 请求，无需下载脚本。启用或更新插件后，可下拉刷新「首页 → 头条」、「每日热闻 → 全部」和帖子评论。

如果更新插件后开屏广告仍偶发，先完全退出酷安再冷启动。若仍复发，可尝试卸载并重装酷安，重装前请先保存需要的本地数据。有用户反馈重装后恢复正常，是否与旧缓存有关仍待确认。

### YouTube Enhance

在 Loon 的插件详情中可调整以下开关，默认全部开启。

- **过滤浏览列表广告**作用于 `browse`，包括首页等使用该接口的列表。
- **过滤搜索结果广告**作用于 `search`。
- **过滤独立推荐接口广告**作用于独立的 `next` 请求。`get_watch` 响应内的推荐与播放器一同处理，继续由原有播放器规则控制。
- **过滤 Shorts 播放流广告**作用于 `reel/reel_watch_sequence`。已有的「屏蔽 Shorts 按钮」开关独立控制导航入口，默认关闭。
- **改写账户设置**作用于 `account/get_setting`，控制后台播放和下载等设置项的注入。播放器的后台播放、画中画和广告过滤仍由共用的播放器规则处理。
- **接管 InitPlayback**同时控制 InitPlayback 的 Worker 中继、触发播放器回退的逻辑，以及 `log_event` 的请求头处理和播放配置读取。关闭后这些请求和响应由 App 按原流程处理，其他规则可继续运行。

已有的上传按钮、选段按钮、字幕语言和调试设置可继续使用。字幕语言填写 `off` 可关闭翻译。新开关已通过本地配置回归测试，仍待 Loon 真机验证。 [YouTube Enhance 插件链接](https://raw.githubusercontent.com/KnowSky404/ProxyKit/main/loon/plugins/youtube-enhance.plugin)

### SideStore：替代 LocalDevVPN

参考 [Luke 的博客](https://bssn520.github.io/p/22/)，配置语法与最低版本以 [Loon 官方插件文档](https://nsloon.app/docs/Plugin/#ip-rewrite)、[通用配置文档](https://nsloon.app/docs/General/#include-tun)及 [3.5.3（1007）官方发布示例](https://t.me/s/loonnews?q=1007)为依据。本插件仅适配 Loon，目标为 SideStore 使用默认地址 `10.7.0.1` 的本机连接。

1. 确认 Loon 为 **3.5.3（1007）或更新版本**；仅版本号为 3.5.3、Build 低于 1007 时仍不支持。SideStore 应已完成安装、设备配对和账号设置。
2. 在 Loon 的插件页面导入 [`sidestore.plugin`](plugins/sidestore.plugin) 并启用。文件发布到 GitHub `main` 分支后，也可添加[远程插件链接](https://raw.githubusercontent.com/KnowSky404/ProxyKit/main/loon/plugins/sidestore.plugin)。
3. 关闭 LocalDevVPN 或旧的 SideStore WireGuard 隧道及其自动连接，断开再连接一次 Loon VPN，让包含路由生效。刷新时保持 Loon VPN 连接。
4. 打开 SideStore，检查 Device Reachability，再手动刷新一个 App；实际刷新成功后，再配置快捷指令定时运行 SideStore 的刷新操作。插件本身不执行续签。

插件中的核心配置如下；请保留在 `.plugin` 文件内导入，主配置不支持 `[IP Rewrite]`：

```ini
[General]
include-tun = 10.7.0.1/32
ipv6-vif = off

[IP Rewrite]
10.7.0.1 = reflect
```

包含路由和反射规则共同实现同一个回环功能，由 SideStore 插件的总开关一起启停。

`include-tun` 将单个 IPv4 地址纳入 TUN，与原有包含路由合并；`reflect` 对命中的数据包交换源、目的 IP 并回注本机，端口与载荷保持原样，先于分流规则、HTTP Rewrite、脚本和 MITM 执行，因此无需添加 `DIRECT` 规则。该插件沿用官方示例关闭 IPv6 VIF，**影响整个 Loon TUN 的 IPv6 虚拟接口**；关闭插件并重连后，若其他插件没有声明 `off`，则恢复主配置中的模式。这不等于关闭系统全部 IPv6，也不修改 `ip-mode`。

若设备仍不可达，先检查 Build、插件启用状态和 VPN 是否已重连，再检查是否有更靠前的插件对 `10.7.0.1` 声明了其他 IP Rewrite 动作。按当前官方文档，`include-tun = 10.7.0.1/32` 优先于相同的 `bypass-tun` 条目，也比 `10.0.0.0/8` 更具体，无需为此删除整个私网绕过配置。若 SideStore 使用自定义目标地址，本插件的默认配置不适用，需按实际目标同时调整包含路由与回环地址。

本插件只提供本机回环；设备配对、Apple 账号和 Anisette 服务仍由 SideStore 管理，具体安装前置条件及故障排查参见 [SideStore 官方文档](https://docs.sidestore.io/docs/installation/install)。本地检查不能替代 iPhone / iPad 上的导入、可达性及实际刷新验证，当前不声明已经完成真机验证。

## 已收录脚本

- `scripts/youtube.request.js`: Loon 专用 YouTube 请求脚本。原始逻辑及实现来源为 [Maasea/sgmodule](https://github.com/Maasea/sgmodule/blob/master/Script/Youtube/youtube.request.js)，本仓库将跨域 URL 重写改为 Loon `$httpClient` 二进制请求与响应中继；修改说明见 `scripts/youtube.request.NOTICE`，许可全文见 `scripts/LICENSE-APACHE-2.0`。
- `scripts/youtube/request.js`: YouTube 请求脚本；当前仅处理 YouTube Music，在设备内拒绝带广告标记的 InitPlayback 响应并触发 App 自身的 Player/GetWatch 回退，不访问第三方 Worker。
- `scripts/youtube/response.js`: YouTube 响应脚本；当前仅处理 YouTube Music，在设备内处理 Player/GetWatch 和 Guide protobuf，固定移除播放器广告字段并启用后台播放与画中画，同时提供 Music 选段和升级入口开关。

## Rewrite / Script 语法

- 按 [Loon 新版 Script 文档](https://nsloon.app/docs/Script/script_v2/) 使用 `request/response if ... then script(...) with ...`。URL 正则显式保留 `i` 标志，以延续旧配置忽略大小写的匹配行为；Body 属性使用 `requires_body`、`binary_body_mode`。
- 插件参数使用 `script("路径", {${参数名}})` 传入，脚本收到包含原参数名及类型的 `$argument` 对象。YouTube Enhance 的整条规则通过 `enable=${参数名}` 启停，沿用原有脚本、参数和 60 秒超时。
- 酷安插件按新版 Rewrite 语法使用 `response if ... then response.json.jq(...)`。该语法从 Loon 3.5.1（978）起支持。[Loon 新版 Rewrite 文档](https://nsloon.app/docs/Rewrite/rewrite_v2/)
- 本地回归验证：在仓库根目录运行 `bun test tests/loon`。测试检查配置约束和模拟脚本行为，不能替代 Loon 真机导入及播放验证。

## 已收录规则

以下 `.list` 由共享 YAML 生成，禁止直接编辑。新增、修改或删除规则时，同时生成 Loon、Quantumult X 和 sing-box 产物并维护三个 README 索引；命令见 [rulegen](../tools/rulegen/README.md)。Loon 的 `no-resolve` 继续保留，跨客户端差异见 [规则格式](../docs/rule-format.md)。插件与脚本不由规则生成器管理。

- `rules/binance.list`: Binance App 分流规则，基于 iOS App 抓包整理。
- `rules/bitget-wallet.list`: Bitget Wallet App 分流规则，基于 iOS App Loon 抓包整理。
- `rules/bybit.list`: Bybit App 分流规则，基于 iOS App Loon 抓包整理。
- [`rules/telegram.list`](rules/telegram.list): Telegram 官方服务域名及 IPv4/IPv6 网段，包含 Telegraph、Telescope 与 Desktop 更新；[范围和引用说明](../shared/README.md#telegram)。
- `rules/ur.list`: UR App 分流规则，基于 iOS App Loon 抓包整理。
- [`rules/wechat.list`](rules/wechat.list): 微信 / WeChat 分流规则，保留原有域名和 `43.160.0.0/12`，并参考 blackmatrix7 补充两条 User-Agent 和 `AS132203`，共 34 条；ASN 非微信独占。策略及私网直连由主配置管理，[迁移说明](../sing-box/README.md#wechat-迁移说明)与[上游对照及客户端差异](../sing-box/README.md#wechat-上游对照与客户端差异)。
- `rules/wise.list`: Wise App 分流规则，基于 iOS App Loon 抓包整理。
