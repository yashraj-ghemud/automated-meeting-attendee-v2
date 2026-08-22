// Teams/Zoom DOM changes frequently. Keep selectors here so the automation core stays stable.
// These are intentionally broad and should be verified against the provider's current UI.
export const SELECTORS = {
  continueInBrowser: [
    'text=Continue on this browser',
    'text=Join on the web instead',
    'text=Continue on web'
  ],
  nameInput: [
    'input[placeholder*="name" i]',
    'input[aria-label*="name" i]',
    'input[type="text"]'
  ],
  joinButton: [
    'button:has-text("Join now")',
    'button:has-text("Join")',
    'button[aria-label*="Join" i]'
  ],
  leaveButton: [
    'button:has-text("Leave")',
    'button[aria-label*="Leave" i]',
    '[data-tid*="leave" i]'
  ],
  micButton: [
    'button[aria-label*="microphone" i]',
    'button[aria-label*="mic" i]',
    'button[data-tid*="microphone" i]'
  ],
  cameraButton: [
    'button[aria-label*="camera" i]',
    'button[aria-label*="video" i]',
    'button[data-tid*="camera" i]'
  ],
  inCall: [
    'button:has-text("Leave")',
    '[aria-label*="Leave" i]',
    '[data-tid*="call" i]'
  ]
};
