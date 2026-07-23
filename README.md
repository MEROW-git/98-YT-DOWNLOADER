# Tube98

A small, responsive YouTube downloader with a Windows 98-inspired interface.
Tube98 uses Flask for the web app and
[yt-dlp](https://github.com/yt-dlp/yt-dlp) to inspect and download media.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/MEROW-git/98-YT-DOWNLOADER/tree/deploy)

> Only download media you own or have permission to use. You are responsible
> for complying with YouTube's Terms of Service and applicable copyright law.

## Features

- Reads video title, channel, duration, and thumbnail
- Lists available resolutions, frame rates, formats, and estimated file sizes
- Supports video and audio-only downloads
- Merges separate video and audio streams with FFmpeg
- Cleans up temporary download files automatically
- Responsive Windows 98-style interface for desktop and mobile

## Requirements

- Python 3.10 or newer
- [FFmpeg](https://ffmpeg.org/download.html) on your `PATH`
- A supported JavaScript runtime such as
  [Deno](https://docs.deno.com/runtime/getting_started/installation/)

FFmpeg is required when YouTube supplies video and audio as separate streams,
which is common for higher resolutions. A JavaScript runtime is required for
full YouTube extraction support in current yt-dlp releases.

Check that both programs are available:

```powershell
python --version
ffmpeg -version
deno --version
```

## Setup on Windows

Open PowerShell in the project directory:

```powershell
python -m venv venv
.\venv\Scripts\python.exe -m pip install --upgrade pip
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe app.py
```

Open [http://localhost:5000](http://localhost:5000) in your browser.

Using the virtual environment's Python directly avoids PowerShell activation
policy errors. If you prefer to activate it:

```powershell
.\venv\Scripts\Activate.ps1
python app.py
```

## Setup on macOS or Linux

```bash
python3 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python app.py
```

Then visit [http://localhost:5000](http://localhost:5000).

## Deploy on Render

The `deploy` branch includes a Docker image with Python, FFmpeg, Deno,
yt-dlp's JavaScript support, and Gunicorn.

1. Sign in to [Render](https://dashboard.render.com/).
2. Select **New**, then **Blueprint**.
3. Connect GitHub and select `MEROW-git/98-YT-DOWNLOADER`.
4. Select the `deploy` branch if Render asks for a branch.
5. Apply the Blueprint found in `render.yaml`.
6. Wait for the Docker build and health check to pass.

Render provides an `onrender.com` URL after the first successful deployment.
Every later push to `deploy` triggers another deployment.

The service uses temporary storage: completed downloads are streamed to the
browser and removed afterward. Do not expose a public downloader without
considering bandwidth, abuse prevention, and your hosting provider's terms.

## Usage

1. Paste a YouTube URL.
2. Select **Get Video Info**.
3. Choose the video or audio-only tab.
4. Select **Download** beside the format you want.

File-size values may be estimates because YouTube does not always provide an
exact size before a download starts.

## Project structure

```text
yt98/
|-- app.py                 Flask routes and yt-dlp integration
|-- requirements.txt       Python dependencies
|-- templates/
|   `-- index.html         Application page
`-- static/
    |-- css/win98.css      Theme and responsive layout
    |-- js/app.js          Browser-side interactions
    `-- img/               Static image assets
```

## API

### `POST /api/info`

Accepts JSON containing a YouTube URL:

```json
{
  "url": "https://www.youtube.com/watch?v=..."
}
```

Returns video metadata plus the available video and audio formats.

### `GET /api/download`

Accepts `url`, `format_id`, `has_audio`, and `has_video` query parameters.
Tube98 downloads the chosen format, merges audio when necessary, sends the
finished file to the browser, and removes its temporary working directory.

## Troubleshooting

### `ModuleNotFoundError: No module named 'flask'`

Install the project dependencies with the virtual environment:

```powershell
.\venv\Scripts\python.exe -m pip install -r requirements.txt
```

### FFmpeg is not found

Install FFmpeg, add its `bin` directory to your system `PATH`, restart your
terminal, and verify it with:

```powershell
ffmpeg -version
```

### YouTube extraction suddenly fails

YouTube changes regularly. Update yt-dlp and restart the app:

```powershell
.\venv\Scripts\python.exe -m pip install --upgrade yt-dlp
```

The built-in Flask server is intended for local development and personal use,
not direct exposure to the public internet.
