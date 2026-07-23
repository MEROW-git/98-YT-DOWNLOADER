(function () {
  const urlInput = document.getElementById("urlInput");
  const fetchBtn = document.getElementById("fetchBtn");
  const errorBox = document.getElementById("errorBox");
  const loadingBox = document.getElementById("loadingBox");
  const resultBox = document.getElementById("resultBox");
  const thumbImg = document.getElementById("thumbImg");
  const vidTitle = document.getElementById("vidTitle");
  const vidUploader = document.getElementById("vidUploader");
  const vidDuration = document.getElementById("vidDuration");
  const videoTableBody = document.getElementById("videoTableBody");
  const audioTableBody = document.getElementById("audioTableBody");
  const videoTable = document.getElementById("videoTable");
  const audioTable = document.getElementById("audioTable");
  const tabBtns = document.querySelectorAll(".tab-btn");
  const downloadStatus = document.getElementById("downloadStatus");
  const clockEl = document.getElementById("clock");

  let currentUrl = "";

  function fmtDuration(sec) {
    if (!sec && sec !== 0) return "Unknown";
    sec = Math.round(sec);
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const parts = [];
    if (h) parts.push(String(h).padStart(2, "0"));
    parts.push(String(m).padStart(2, "0"));
    parts.push(String(s).padStart(2, "0"));
    return parts.join(":");
  }

  function updateClock() {
    const now = new Date();
    let h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, "0");
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12;
    if (h === 0) h = 12;
    clockEl.textContent = `${h}:${m} ${ampm}`;
  }
  updateClock();
  setInterval(updateClock, 15000);

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove("hidden");
  }

  function clearError() {
    errorBox.textContent = "";
    errorBox.classList.add("hidden");
  }

  function setLoading(isLoading, text) {
    loadingBox.classList.toggle("hidden", !isLoading);
    if (text) document.getElementById("loadingText").textContent = text;
  }

  function bestBadge(height) {
    if (!height) return "";
    if (height >= 2160) return '<span class="qual-badge">4K</span>';
    if (height >= 1440) return '<span class="qual-badge">QHD</span>';
    if (height >= 1080) return '<span class="qual-badge">FHD</span>';
    if (height >= 720) return '<span class="qual-badge">HD</span>';
    return "";
  }

  function renderVideoFormats(formats) {
    videoTableBody.innerHTML = "";
    if (!formats.length) {
      videoTableBody.innerHTML =
        '<tr><td colspan="6" style="text-align:center;padding:14px;">No video formats found.</td></tr>';
      return;
    }
    formats.forEach((f) => {
      const tr = document.createElement("tr");
      const resLabel = f.height ? `${f.height}p` : f.note || "?";
      tr.innerHTML = `
        <td>${resLabel} ${bestBadge(f.height)}</td>
        <td>${f.fps || "-"}</td>
        <td>${(f.ext || "").toUpperCase()}</td>
        <td>${f.has_audio ? "Yes" : "No (merged)"}</td>
        <td>${f.filesize_str}</td>
        <td><button class="win98-btn small dl-btn">Download</button></td>
      `;
      tr.querySelector(".dl-btn").addEventListener("click", () => {
        startDownload(f.format_id, f.has_audio, true);
      });
      videoTableBody.appendChild(tr);
    });
  }

  function renderAudioFormats(formats) {
    audioTableBody.innerHTML = "";
    if (!formats.length) {
      audioTableBody.innerHTML =
        '<tr><td colspan="4" style="text-align:center;padding:14px;">No audio-only formats found.</td></tr>';
      return;
    }
    formats.forEach((f) => {
      const tr = document.createElement("tr");
      const bitrate = f.tbr ? `${Math.round(f.tbr)} kbps` : "Unknown";
      tr.innerHTML = `
        <td>${bitrate}</td>
        <td>${(f.ext || "").toUpperCase()}</td>
        <td>${f.filesize_str}</td>
        <td><button class="win98-btn small dl-btn">Download</button></td>
      `;
      tr.querySelector(".dl-btn").addEventListener("click", () => {
        startDownload(f.format_id, true, false);
      });
      audioTableBody.appendChild(tr);
    });
  }

  function startDownload(formatId, hasAudio, hasVideo) {
    downloadStatus.classList.remove("hidden");
    downloadStatus.className = "status-bar-msg";
    downloadStatus.textContent = "Starting download... this window will grab the file via your browser.";

    const params = new URLSearchParams({
      url: currentUrl,
      format_id: formatId,
      has_audio: hasAudio ? "1" : "0",
      has_video: hasVideo ? "1" : "0",
    });

    const link = document.createElement("a");
    link.href = `/api/download?${params.toString()}`;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => {
      downloadStatus.classList.add("status-ok");
      downloadStatus.textContent =
        "Download requested. Check your browser's download bar/folder for progress.";
    }, 1200);
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      videoTable.classList.toggle("hidden", tab !== "video");
      audioTable.classList.toggle("hidden", tab !== "audio");
    });
  });

  async function fetchInfo() {
    const url = urlInput.value.trim();
    clearError();
    resultBox.classList.add("hidden");
    downloadStatus.classList.add("hidden");

    if (!url) {
      showError("Please paste a YouTube link first.");
      return;
    }

    fetchBtn.disabled = true;
    setLoading(true, "Reading video information...");

    try {
      const res = await fetch("/api/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();

      if (!res.ok) {
        showError(data.error || "Something went wrong.");
        return;
      }

      currentUrl = data.webpage_url || url;
      thumbImg.src = data.thumbnail || "";
      vidTitle.textContent = data.title || "Unknown title";
      vidUploader.textContent = data.uploader || "Unknown";
      vidDuration.textContent = fmtDuration(data.duration);

      renderVideoFormats(data.video_formats || []);
      renderAudioFormats(data.audio_formats || []);

      resultBox.classList.remove("hidden");
    } catch (err) {
      showError("Network error: " + err.message);
    } finally {
      setLoading(false);
      fetchBtn.disabled = false;
    }
  }

  fetchBtn.addEventListener("click", fetchInfo);
  urlInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") fetchInfo();
  });
})();
