
<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# BOM Check Tool

A tool to extract specific engineering data from PDF sheets (21, 21A-F) and compare against Excel datasets.

## 🚀 How to Run Online (Vercel)

This is the best method if you are on a restricted PC where you cannot install Node.js.

1.  **Fork/Clone** this repository to your GitHub.
2.  Log in to **[Vercel](https://vercel.com)**.
3.  Click **Add New > Project** and select this repository.
4.  **Build Settings:**
    *   Framework: Vite (Detected automatically)
    *   Build Command: `npm run build`
    *   Output Directory: `dist`
5.  **Environment Variables:**
    *   **Do NOT add your API Key here.** Keep it empty for security.
6.  Click **Deploy**.

### Using on Restricted PCs
1.  Open your deployed Vercel URL (e.g., `https://my-app.vercel.app`).
2.  Click the **Settings** button (top right).
3.  Paste your personal **Gemini API Key**.
4.  (Optional) If `generativelanguage.googleapis.com` is blocked, enter a Proxy URL in the **Base URL** field.

## 💻 Run Locally

1.  **Install dependencies:**
    `npm install`

2.  **Configure API Key:**
    Create `.env.local` and add:
    ```
    GEMINI_API_KEY=your_key_here
    ```

3.  **Run:**
    `npm run dev`
