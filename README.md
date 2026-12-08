<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

## GitHub Pages deployment

In this repository's Settings > Pages, set Source to **GitHub Actions**.
The deployment workflow builds the app with Vite and publishes only `dist`
when changes reach `main`. Pull requests build without deploying.

The site URL is https://predatore-ux.github.io/relentlessng/.
Vite uses `/relentlessng/` for assets. Hash routing keeps navigation and
refreshes working on GitHub Pages (for example, `/relentlessng/#/cart`).
Add `predatore-ux.github.io` to Firebase Authentication's authorized domains
if sign-in reports an unauthorized domain. Do not put Gemini secrets into
the frontend build; browser bundles are public.

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/6a508055-c2e9-4278-ae17-367cb406a8a3

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
