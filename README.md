# 碧蓝航线装备码查询

输入游戏内导出的装备码，页面显示 6 个槽位的装备图标、中文名称和强化等级。也支持直接输入单个装备 ID 查一件。

## 数据同步

装备数据来自碧蓝航线 WIKI 舰队模拟器页面。

同步完全由服务端定时执行，页面没有手动同步按钮，也不提供手动同步接口。

- 启动时若本地数据超过 24 小时或缺失，自动同步一次
- 运行中每 24 小时后台同步一次，间隔可用 `SYNC_INTERVAL_MS` 环境变量调整
- 每次先轻量查询 WIKI 三个源页面的修订号，没有变化就跳过完整 HTML 抓取；超过 7 天会强制完整刷新一次
- 同步失败时保留上一次可用的数据，不会清空页面
- 页面右上角只显示数据更新时间

k3s 部署里通过 PVC `blhx-equip-lookup-data` 把 `/app/data` 持久化，同步结果跨 Pod 重启和换镜像保留，减少对 WIKI 的重复请求。

## 数据来源与版权

装备名称、图标与数据来自 [碧蓝航线 WIKI 碧蓝海事局](https://wiki.biligame.com/blhx/%E8%88%B0%E9%98%9F%E6%A8%A1%E6%8B%9F%E5%99%A8)，遵循 CC BY-NC-SA 3.0，仅限非商业用途。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

[![License: MITNC-1.1](https://img.shields.io/badge/License-MITNC--1.1-red.svg)](https://github.com/the-shop/mitnc/blob/v1.1/LICENSE)
