const API_BASE = (window.__API_BASE__ || "").replace(/\/$/, "");
const API_KEY = window.__SCHEDULER_API_KEY__ || "";

function apiHeaders(extra = {}) {
  return API_KEY ? { ...extra, "x-api-key": API_KEY } : extra;
}

const form = document.querySelector("#scheduleForm");
const toast = document.querySelector("#toast");
const meetingsEl = document.querySelector("#meetings");
const refreshBtn = document.querySelector("#refreshBtn");

function showToast(message, error = false) {
  toast.textContent = message;
  toast.style.background = error ? "#fde7e7" : "#edf5ff";
  toast.style.color = error ? "#8f1d1d" : "#174b7a";
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 5000);
}

function fmt(value) {
  return new Date(value).toLocaleString();
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

async function loadMeetings() {
  try {
    const response = await fetch(`${API_BASE}/api/meetings`, { headers: apiHeaders() });
    if (!response.ok) throw new Error("Could not load meetings");
    const data = await response.json();
    if (!data.meetings.length) {
      meetingsEl.innerHTML = '<p class="muted">No meetings scheduled yet.</p>';
      return;
    }
    meetingsEl.innerHTML = data.meetings.map((meeting) => `
      <article class="meeting">
        <div class="meeting-top">
          <div class="name">${esc(meeting.displayName)}</div>
          <span class="status ${esc(meeting.status)}">${esc(meeting.status)}</span>
        </div>
        <div class="meta">${fmt(meeting.startTime)} → ${fmt(meeting.endTime)}</div>
        <div class="meta">${esc(meeting.meetingLink)}</div>
        <div class="meta">Job: ${esc(meeting.id)}</div>
      </article>`).join("");
  } catch (error) {
    meetingsEl.innerHTML = `<p class="muted">${esc(error.message)}</p>`;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    const payload = {
      meetingLink: document.querySelector("#meetingLink").value.trim(),
      displayName: document.querySelector("#displayName").value.trim(),
      startTime: new Date(document.querySelector("#startTime").value).toISOString(),
      endTime: new Date(document.querySelector("#endTime").value).toISOString()
    };
    const response = await fetch(`${API_BASE}/api/schedule-meeting`, {
      method: "POST",
      headers: apiHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Scheduling failed");
    showToast("Meeting scheduled successfully.");
    form.reset();
    await loadMeetings();
  } catch (error) {
    showToast(error.message, true);
  } finally {
    button.disabled = false;
  }
});

refreshBtn.addEventListener("click", loadMeetings);
loadMeetings();
setInterval(loadMeetings, 30000);
