<p align="center">
  <img src="./public/pwa-192x192.png" width="80" height="80" alt="Voicepress waveform">
</p>

<h1 align="center">Voicepress</h1>

<p align="center"><strong>Text to Speech &amp; Dialogue Studio</strong></p>

Voicepress turns scripts and articles into narrated audio or a conversation with up to twelve speakers. Choose from five Gemini voices, edit the delivery, and export the recording with timed captions.

## Inside the studio

- **Text to Speech** — Paste a script, import a document or public article, or transcribe an audio file. Set the language, voice, pronunciation, and pauses.
- **Dialogue** — Write lines or turn an article into a draft conversation. Assign a voice, language, emotion, style and local processing settings to each speaker.
- **Voice Guide** — Preview Kore, Puck, Charon, Fenrir, and Zephyr before assigning them to a role.
- **Saved Audio** — Reopen drafts, compare takes, and choose a master recording.
- **Audio player** — Seek through the waveform, adjust playback speed, and preview fades, loudness adjustments, and background music.

| Input or output | Supported formats |
| --- | --- |
| Document import | PDF (selectable text), TXT, Markdown, DOCX, HTML, SRT, WebVTT |
| Audio export | WAV, MP3 |
| Caption export | SRT, WebVTT |

Files can be up to 8 MB. The import preview shows which text will reach the editor if the document exceeds 12,000 characters.

## Production workflow

1. Choose **AI tools & templates** to start with a local template or request a suggestion. Select part of a narration before opening the tool to edit just that passage. Review the text before applying it. PDF import reads up to the first 200 pages locally and lets you narrow the page range.
2. Choose **Filipino / Tagalog** or **Taglish** for natural mixed-language direction. The model detects language from text. Emotion and accent are suggestions to Gemini. **Local delivery** processes speed and pitch on the resulting WAV.
3. **Generate separate clips** creates a request per sentence or dialogue turn, up to 40 clips per render. Explicit pauses can require more requests. Larger casts and independent speaker processing use separate renders automatically. Two-host dialogue with default delivery can use a single Gemini conversation.
4. Open **Timeline** on a recording to select, split, trim, reposition, regenerate, or mix clips. Click the waveform to place a cut. Use the arrow buttons or drag clips to reorder. Use S to split and Delete to remove a clip outside input fields. Continuous takes need manual cuts for sentence editing. Verify the estimated text after splitting. Separate pause clips are protected from silence removal.
5. Preview the mix, then **Save mix as new take** to use the regular export menu. Timeline processing produces mono 24 kHz WAV and accepts music files up to 50 MB. Mixes are limited to an hour and available browser memory. The existing six-take retention policy still applies.
6. In **Saved Audio**, use **Manage** to organize or duplicate a project. Back up projects as .voicepress archives before clearing browser storage. Restoration creates new project IDs. Library archives include saved project assets, versions, takes, voice preferences and pronunciation rules. Unsaved drafts, usage logs and API keys are excluded. Archive size is limited to 256 MB. Only restore trusted archives.
7. **Studio settings** in the header offers themes, a tour, shortcut help and API request history. Estimates use recorded token counts and standard rates, excluding free allowances. Cancelling generation stops pending requests. A request already received by the service can still count against quota.

## Run locally

Use **Node.js 24** and npm. Run these commands from the repository root.

1. Install dependencies.

   ```sh
   npm install
   ```

2. Create `.env.local` next to `package.json`. Get a [Gemini API key from Google AI Studio](https://aistudio.google.com/api-keys) and replace the placeholder below.

   ```dotenv
   GEMINI_API_KEY=your_key_here
   VOICEPRESS_HOST=127.0.0.1
   ```

   The host setting limits access to this computer. Keep the key in the server environment. Git ignores `.env.local`. Restart the server after editing it.

3. Start the app.

   ```sh
   npm run dev
   ```

4. Open [Voicepress on localhost](http://localhost:3000). Choose **Text to Speech**, select a sample, and click **Generate Speech**. Use **Export** in the player to download the result.

You can explore Studio and save drafts without a key. Voice previews, speech generation, article-to-dialogue conversion, and transcription require Gemini access.

## Storage and privacy

Drafts and recordings stay in the current browser profile for this site. Voicepress uses local storage for project metadata and IndexedDB for audio. Export important recordings before clearing site data or switching browsers.

For AI features, the Express server sends the relevant text or audio to Gemini. URL imports use the server to fetch the public article.

## Development

Voicepress uses React, TypeScript, Tailwind CSS, and Vite on the client. The Express server handles imports and Gemini requests. The app is installable as a PWA in supported browsers.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Express with the Vite development server |
| `npm run lint` | Run TypeScript checks without emitting files |
| `npm test` | Run the utility tests |
| `npm run test:studio` | After building, run isolated Chrome QA on port 4372 with mocked Gemini calls and synthetic files. Screenshots go to `output/playwright/`. |
| `npm run build` | Build the frontend and service worker in `dist/` |
| `npm start` | Start the Express server |

To serve the compiled app, run `npm run build` first and set `NODE_ENV=production` before `npm start`. The server also reads `PORT` (default `3000`) and `APP_URL` for the public origin used in the XML sitemap and robots file. Keep Express running for the API routes.
