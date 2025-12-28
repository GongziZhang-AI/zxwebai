<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1nFoQffyuzREMvVTA8j1NZeCyDPR0uTK5

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Deploy to Public Access

To deploy this application to the public internet so others can access it through a browser, follow these options:

### Option 1: Deploy to Vercel (Recommended)

1. Push your code to a GitHub repository
2. Go to [Vercel](https://vercel.com) and sign in
3. Click "Add New Project" and select your repository
4. In the environment variables section, add:
   - `PLACEHOLDER_API_KEY`: Your API key
   - `PLACEHOLDER_API_URL`: Your API base URL
5. Click "Deploy"

### Option 2: Manual Deployment

1. Build the project:
   ```bash
   npm run build
   ```
2. The build output is in the `dist/` directory
3. Deploy the contents of the `dist/` directory to your web server

For detailed deployment instructions to various platforms, see [DEPLOYMENT.md](./DEPLOYMENT.md).

## Security Considerations

⚠️ **Important Security Note**: This application currently uses API keys in the frontend code, which means they may be visible to users. This is acceptable for testing and development but may not be appropriate for production applications with sensitive APIs.

For production use, consider implementing a backend proxy to protect your API keys.