// Teams/Zoom DOM changes frequently. Prefer provider data-tid hooks when available.
export const SELECTORS = {
  continueInBrowser: [
    'button[data-tid="joinOnWeb"]',
    '[data-tid="joinOnWeb"]',
    'button[aria-label*="Join meeting from this browser" i]',
    'text=Continue on this browser',
    'text=Join on the web instead',
    'text=Continue on web'
  ],
  continueWithoutAV: [
    'button:has-text("Continue without audio or video")',
    '[aria-label*="Continue without audio or video" i]',
    'text=Continue without audio or video'
  ],
  nameInput: [
    '[data-tid="prejoin-display-name-input"]',
    'input[aria-label*="name" i]',
    'input[placeholder*="name" i]',
    'input[type="text"]'
  ],
  joinButton: [
    'button[data-tid="prejoin-join-button"]',
    '[data-tid="prejoin-join-button"]',
    'button[aria-label="Join now" i]',
    'button:has-text("Join now")'
  ],
  leaveButton: [
    'button[data-tid*="leave" i]',
    '[data-tid*="leave" i]',
    'button[aria-label*="Leave" i]',
    'button:has-text("Leave")'
  ],
  micButton: [
    '[data-tid="toggle-mute"] button',
    'button[data-tid="toggle-mute"]',
    'button[aria-label*="microphone" i]',
    'button[aria-label*="mic" i]'
  ],
  cameraButton: [
    '[data-tid="toggle-video"] button',
    'button[data-tid="toggle-video"]',
    'button[aria-label*="camera" i]',
    'button[aria-label*="video" i]'
  ],
  inCall: [
    '[data-tid="call-controls"]',
    'button[data-tid*="leave" i]',
    '[data-tid*="leave" i]',
    'button[aria-label*="Leave" i]'
  ],
  lobby: [
    'text=Someone will let you in soon',
    'text=Waiting for someone to let you in',
    'text=You are in the lobby'
  ]
};
