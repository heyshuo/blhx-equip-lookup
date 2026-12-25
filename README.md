# 碧蓝航线装备码查询

输入游戏内导出的装备码，页面显示 6 个槽位的装备图标、中文名称和强化等级。也支持直接输入单个装备 ID 查一件。

## 运行

本地开发

```powershell
node server.mjs
```

打开 <http://localhost:8080>

## 数据同步

装备数据来自碧蓝航线 WIKI 舰队模拟器页面，包含 906 件装备、273 件特殊兵装和全部图标直链。新增装备后不需要改代码，同步一次即可。

同步完全由服务端定时执行，页面没有手动同步按钮，也不提供手动同步接口。

- 启动时若本地数据超过 24 小时或缺失，自动同步一次
- 运行中每 24 小时后台同步一次，间隔可用 `SYNC_INTERVAL_MS` 环境变量调整
- 每次先轻量查询 WIKI 三个源页面的修订号，没有变化就跳过完整 HTML 抓取；超过 7 天会强制完整刷新一次
- 同步失败时保留上一次可用的数据，不会清空页面
- 页面右上角只显示数据更新时间

k3s 部署里通过 PVC `blhx-equip-lookup-data` 把 `/app/data` 持久化，同步结果跨 Pod 重启和换镜像保留，减少对 WIKI 的重复请求。镜像内也打包了一份初始快照作为兜底。

## 构建镜像

推送到 GitHub 的 `main` 分支，或在 Actions 页面手动点 Run workflow，会自动构建并推送镜像到 GHCR。

- 镜像地址是 `ghcr.io/heyshuo/blhx-equip-lookup`，全部小写，由 `${{ github.repository }}` 自动生成
- 标签取北京时间当前日期和时间，格式 `YYYYMMDD-HHMMSS`，例如 `20261225-194320`
- 不生成 `latest` 标签，每次构建都是独立标签
- 构建前会尝试同步一次 WIKI 最新数据，失败则沿用仓库内的数据快照
- 权限使用 GitHub 内置的 `GITHUB_TOKEN`，不用额外配置 Secret

构建完成后，在 Actions 运行页的 Summary 里会直接给出完整镜像地址和可复制的更新命令。

本地构建仍可用 `build-command.txt` 里的命令，适合测试

```powershell
$tag = Get-Date -Format 'yyyyMMdd-HHmmss'; $image = "blhx-equip-lookup:$tag"; docker build -t $image .
```

## 在 k3s 中拉取并部署

主清单是 `k3s/blhx-equip-lookup-deployment.yaml`，当前镜像为本地标签 `blhx-equip-lookup:20261225-203044`。

Windows 上构建并导出同名 tar，WinSCP 传到 k3s 服务器后导入到 containerd

```bash
sudo k3s ctr images import /tmp/blhx-equip-lookup-20261225-203044.tar
k3s kubectl apply -f k3s/blhx-equip-lookup-deployment.yaml
k3s kubectl -n default rollout status deployment/blhx-equip-lookup
```

以后换新版镜像，直接更新 Deployment 的镜像即可

```bash
k3s kubectl set image deployment/blhx-equip-lookup web="blhx-equip-lookup:新标签"
```

如果改用 GitHub Actions 推到 GHCR 的镜像，把清单里的 `image` 换成 `ghcr.io/heyshuo/blhx-equip-lookup:对应标签`。Public 仓库不需要拉取密钥；Private 仓库先在 k3s 节点用命令行创建拉取密钥，令牌不要写进 YAML

```bash
k3s kubectl create secret docker-registry ghcr-pull \
  --docker-server=ghcr.io \
  --docker-username=你的GitHub用户名 \
  --docker-password=你的GHCR令牌
k3s kubectl patch deployment blhx-equip-lookup --type=json \
  -p='[{"op":"add","path":"/spec/template/spec/imagePullSecrets","value":[{"name":"ghcr-pull"}]}]'
```

`k3s/blhx-equip-lookup-deployment.yaml` 按 Kubernetes 常规实践配置了标准标签、滚动更新、资源请求与限制、非 root 运行（UID/GID 10001）、能力裁剪、启动与就绪存活探针，以及关闭 ServiceAccount Token 自动挂载。清单内自带 `blhx-equip-lookup-data` PVC（20Mi，默认 local-path）挂载到 `/app/data`，`fsGroup: 10001` 保证非 root 用户可写；镜像里已把 `/app` 属主设为 UID 10001 的 `appuser` 用户。

## 装备码格式

Base64 解码后形如 `1A1A/0/PIO/0/0\0`。5 个普通装备栏用 `/` 分隔，第 5 栏与特殊兵装用 `\` 分隔，`0` 表示空槽。每段是大写 32 进制，数值等于 `装备ID + 强化等级`。解码模块在 `lib/decode.mjs`，普通装备与特殊兵装分别查表，避免两者 ID 相同造成串号。

## 测试

```powershell
node --test
```

包含 4 个真实装备码、单 ID 查询和错误输入的用例。

## 数据来源与版权

装备名称、图标与数据来自 [碧蓝航线 WIKI 碧蓝海事局](https://wiki.biligame.com/blhx/%E8%88%B0%E9%98%9F%E6%A8%A1%E6%8B%9F%E5%99%A8)，遵循 CC BY-NC-SA 3.0，仅限非商业用途。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

[![License: MITNC-1.1](https://img.shields.io/badge/License-MITNC--1.1-red.svg)](https://github.com/the-shop/mitnc/blob/v1.1/LICENSE)
