# 小物收纳局

一个纯前端三消收纳小游戏原型。项目不依赖任何框架或构建工具，只需要浏览器即可运行。

## 项目结构

```text
.
├── index.html
├── style.css
├── script.js
├── README.md
├── .nojekyll
├── netlify.toml
└── vercel.json
```

核心页面入口是 `index.html`，必须放在项目根目录。`style.css` 和 `script.js` 使用相对路径引用，适合部署到 GitHub Pages、Netlify 或 Vercel。

## 本地试玩

方式一：直接打开

1. 双击 `index.html`
2. 浏览器打开后即可游玩

方式二：启动本地静态服务器

```bash
python3 -m http.server 8765
```

然后访问：

```text
http://127.0.0.1:8765/index.html
```

## GitHub Pages 部署

本项目已经包含 `.nojekyll` 和 `.github/workflows/deploy-pages.yml`，可以使用 GitHub Pages 发布静态网页。

### 方式一：从 main 分支根目录发布

1. 在 GitHub 创建一个新仓库。
2. 把本项目推送到仓库：

```bash
git remote add origin https://github.com/你的用户名/你的仓库名.git
git branch -M main
git push -u origin main
```

3. 打开 GitHub 仓库页面。
4. 进入 `Settings` -> `Pages`。
5. 在 `Build and deployment` 中选择：

```text
Source: Deploy from a branch
Branch: main
Folder: / (root)
```

6. 保存后等待 GitHub Pages 发布完成。

最终链接通常是：

```text
https://你的用户名.github.io/你的仓库名/
```

### 方式二：使用 GitHub Actions 自动发布

1. 把项目推送到 GitHub 仓库的 `main` 分支。
2. 打开仓库 `Settings` -> `Pages`。
3. 在 `Build and deployment` 中选择：

```text
Source: GitHub Actions
```

4. 之后每次推送到 `main`，`.github/workflows/deploy-pages.yml` 都会自动发布网站。

## Netlify 部署

1. 登录 Netlify。
2. 选择 `Add new site` -> `Import an existing project`。
3. 连接 GitHub 仓库。
4. 构建设置保持为空或使用：

```text
Build command: 留空
Publish directory: .
```

项目中的 `netlify.toml` 已经写好同样的发布配置。

## Vercel 部署

1. 登录 Vercel。
2. 选择 `Add New` -> `Project`。
3. 导入 GitHub 仓库。
4. Framework Preset 选择 `Other`。
5. 构建命令留空，输出目录使用项目根目录。

项目中的 `vercel.json` 已经指定静态文件路由。

## 发布前检查

```bash
python3 -m http.server 8765
```

确认下面三个地址都能打开：

```text
http://127.0.0.1:8765/index.html
http://127.0.0.1:8765/style.css
http://127.0.0.1:8765/script.js
```
