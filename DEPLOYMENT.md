# 部署指南

本指南将帮助您将 AI 应用部署到公网，使其他人可以通过浏览器访问。

## 部署选项

### 1. 部署到 Vercel (推荐)

Vercel 是部署 Vite/React 应用的最简单选择。

#### 步骤：
1. 将您的代码推送到 GitHub、GitLab 或 Bitbucket 仓库
2. 访问 [https://vercel.com](https://vercel.com) 并创建一个账户
3. 点击 "New Project" 并导入您的仓库
4. 在环境变量设置中添加：
   - `PLACEHOLDER_API_KEY`: 您的 API 密钥
   - `PLACEHOLDER_API_URL`: API 基础 URL
5. 点击 "Deploy"，Vercel 将自动构建并部署您的应用

#### 项目配置：
在项目根目录创建 `vercel.json` 文件：
```json
{
  "rewrites": [
    {"source": "/(.*)", "destination": "/index.html"}
  ]
}
```

### 2. 部署到 Netlify

#### 步骤：
1. 将您的代码推送到 GitHub、GitLab 或 Bitbucket 仓库
2. 访问 [https://netlify.com](https://netlify.com) 并创建一个账户
3. 点击 "New site from Git" 并导入您的仓库
4. 在构建设置中配置：
   - 构建命令: `npm run build`
   - 发布目录: `dist`
5. 在环境变量设置中添加：
   - `PLACEHOLDER_API_KEY`: 您的 API 密钥
   - `PLACEHOLDER_API_URL`: API 基础 URL
6. 点击 "Deploy"

### 3. 部署到 GitHub Pages

#### 步骤：
1. 在项目根目录创建 `.github/workflows/deploy.yml` 文件：
```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v3

      - name: Setup Node
        uses: actions/setup-node@v3
        with:
          node-version: '18'

      - name: Install and Build
        run: |
          npm install
          npm run build

      - name: Deploy to GitHub Pages
        uses: peaceiris/actions-gh-pages@v3
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./dist
```

2. 在 GitHub 仓库设置中启用 GitHub Pages
3. 在 Settings > Secrets and variables > Actions 中添加环境变量：
   - `PLACEHOLDER_API_KEY`
   - `PLACEHOLDER_API_URL`

### 4. 手动部署到服务器

#### 构建项目：
1. 安装依赖：
   ```bash
   npm install
   ```

2. 构建项目：
   ```bash
   npm run build
   ```

3. 构建后的文件将位于 `dist/` 目录中

#### 服务器配置：
将 `dist/` 目录中的文件部署到您的 Web 服务器（如 Nginx、Apache），并确保服务器配置能够处理单页应用的路由。

**Nginx 示例配置：**
```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /path/to/your/dist/folder;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # 如果您需要代理 API 请求
    location /api/ {
        proxy_pass https://your-api-endpoint.com/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 环境变量设置

无论您选择哪种部署方式，都需要正确设置环境变量：

- `PLACEHOLDER_API_KEY`: 您的 API 密钥
- `PLACEHOLDER_API_URL`: API 基础 URL

## 注意事项

1. **API 密钥安全**：当前应用在前端使用 API 密钥，这在生产环境中存在安全风险。API 密钥可能会在客户端暴露，建议仅用于测试或在受控环境中使用。

2. **CORS 政策**：如果您的 API 不允许跨域请求，您可能需要设置代理或使用后端服务来处理 API 请求。

3. **自定义域名**：部署后，您可以配置自定义域名以提供更专业的访问地址。

## 故障排除

如果部署后应用无法正常工作，请检查：

1. 浏览器控制台是否有错误
2. 网络请求是否成功
3. 环境变量是否正确设置
4. 服务器配置是否支持前端路由

## 更新应用

要更新已部署的应用，请：

1. 修改代码
2. 推送到版本控制系统（如 GitHub）
3. 部署平台将自动重新构建和部署（如果启用了自动部署）

---

如需帮助，请查看项目源代码或联系开发团队。