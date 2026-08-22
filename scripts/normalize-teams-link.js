const input = process.argv[2];
if (!input) throw new Error("Meeting URL is required");

const url = new URL(input);
const isTeams = url.hostname === "teams.microsoft.com" || url.hostname.endsWith(".teams.microsoft.com");

if (!isTeams || !url.pathname.startsWith("/meet/")) {
  console.log(input);
  process.exit(0);
}

const meetingId = url.pathname.split("/").filter(Boolean)[1];
const passcode = url.searchParams.get("p");

if (!meetingId || !passcode) {
  console.log(input);
  process.exit(0);
}

const params = new URLSearchParams({ p: passcode, anon: "true" });
const normalized = `https://teams.microsoft.com/v2/?meetingjoin=true#/meet/${encodeURIComponent(meetingId)}?${params.toString()}`;
console.log(normalized);
