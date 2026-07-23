import os
import re
import shutil
import tempfile
import uuid
from urllib.parse import urlparse

from flask import Flask, request, jsonify, render_template, send_file, after_this_request
import yt_dlp

app = Flask(__name__)

DOWNLOAD_ROOT = os.path.join(tempfile.gettempdir(), "yt98_downloads")
os.makedirs(DOWNLOAD_ROOT, exist_ok=True)

ALLOWED_YOUTUBE_HOSTS = {"youtu.be", "youtube.com", "youtube-nocookie.com"}


def is_youtube_url(url):
    """Only allow public YouTube URLs when this service is internet-facing."""
    try:
        parsed = urlparse(url)
        hostname = (parsed.hostname or "").lower().rstrip(".")
    except ValueError:
        return False

    if parsed.scheme not in {"http", "https"} or not hostname:
        return False

    return any(
        hostname == allowed or hostname.endswith(f".{allowed}")
        for allowed in ALLOWED_YOUTUBE_HOSTS
    )


def human_size(num_bytes):
    if not num_bytes:
        return None
    size = float(num_bytes)
    for unit in ["B", "KB", "MB", "GB"]:
        if size < 1024.0:
            return f"{size:.1f} {unit}"
        size /= 1024.0
    return f"{size:.1f} TB"


def safe_filename(name):
    name = re.sub(r'[\\/*?:"<>|]', "", name or "video")
    return name.strip()[:120] or "video"


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/health")
def health():
    return jsonify({"status": "ok"})


@app.route("/api/info", methods=["POST"])
def api_info():
    data = request.get_json(silent=True) or {}
    url = (data.get("url") or "").strip()

    if not url:
        return jsonify({"error": "Please paste a YouTube link first."}), 400

    if not is_youtube_url(url):
        return jsonify({"error": "Please enter a valid YouTube URL."}), 400

    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "skip_download": True,
        "noplaylist": True,
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
    except Exception as exc:  # noqa: BLE001
        return jsonify({"error": f"Could not read that link. ({exc})"}), 400

    video_formats = []
    audio_formats = []

    for f in info.get("formats", []):
        vcodec = f.get("vcodec") or "none"
        acodec = f.get("acodec") or "none"

        if vcodec == "none" and acodec == "none":
            continue

        filesize = f.get("filesize") or f.get("filesize_approx")
        entry = {
            "format_id": f.get("format_id"),
            "ext": f.get("ext"),
            "height": f.get("height"),
            "fps": f.get("fps"),
            "vcodec": vcodec,
            "acodec": acodec,
            "filesize": filesize,
            "filesize_str": human_size(filesize) or "size unknown",
            "has_audio": acodec != "none",
            "has_video": vcodec != "none",
            "note": f.get("format_note") or "",
            "tbr": f.get("tbr"),
        }

        if entry["has_video"]:
            video_formats.append(entry)
        else:
            audio_formats.append(entry)

    # Sort video formats: highest resolution & fps first
    video_formats.sort(key=lambda x: (x["height"] or 0, x["fps"] or 0), reverse=True)
    # De-duplicate by (height, fps, ext) keeping the first (already best sorted) one
    seen = set()
    deduped = []
    for f in video_formats:
        key = (f["height"], f["fps"], f["ext"])
        if key in seen:
            continue
        seen.add(key)
        deduped.append(f)
    video_formats = deduped

    audio_formats.sort(key=lambda x: (x["tbr"] or 0), reverse=True)

    return jsonify(
        {
            "title": info.get("title"),
            "thumbnail": info.get("thumbnail"),
            "duration": info.get("duration"),
            "uploader": info.get("uploader"),
            "webpage_url": info.get("webpage_url") or url,
            "video_formats": video_formats,
            "audio_formats": audio_formats,
        }
    )


@app.route("/api/download")
def api_download():
    url = request.args.get("url", "").strip()
    format_id = request.args.get("format_id", "").strip()
    has_audio = request.args.get("has_audio", "1") == "1"
    has_video = request.args.get("has_video", "1") == "1"

    if not url or not format_id:
        return jsonify({"error": "Missing url or format_id"}), 400

    if not is_youtube_url(url):
        return jsonify({"error": "Please enter a valid YouTube URL."}), 400

    job_dir = os.path.join(DOWNLOAD_ROOT, uuid.uuid4().hex)
    os.makedirs(job_dir, exist_ok=True)
    outtmpl = os.path.join(job_dir, "%(title)s.%(ext)s")

    if has_video and not has_audio:
        fmt = f"{format_id}+bestaudio/best"
    else:
        fmt = format_id

    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "format": fmt,
        "outtmpl": outtmpl,
        "merge_output_format": "mp4",
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([url])
    except Exception as exc:  # noqa: BLE001
        shutil.rmtree(job_dir, ignore_errors=True)
        return jsonify({"error": f"Download failed. ({exc})"}), 500

    files = os.listdir(job_dir)
    if not files:
        shutil.rmtree(job_dir, ignore_errors=True)
        return jsonify({"error": "Download produced no file."}), 500

    filepath = os.path.join(job_dir, files[0])
    download_name = safe_filename(files[0])

    @after_this_request
    def cleanup(response):
        shutil.rmtree(job_dir, ignore_errors=True)
        return response

    return send_file(filepath, as_attachment=True, download_name=download_name)


if __name__ == "__main__":
    app.run(
        debug=os.environ.get("FLASK_DEBUG") == "1",
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "5000")),
    )
