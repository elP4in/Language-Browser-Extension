// Background script for Subtitle OCR Capture extension

// Initialize transcript storage
let transcript = [];

// Load transcript from storage on startup
chrome.storage.local.get(['transcript'], (result) => {
  if (result.transcript) {
    transcript = result.transcript;
  }
});

// Handle keyboard shortcuts
chrome.commands.onCommand.addListener((command) => {
  if (command === "capture_subtitles") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        // Send message to content script to start capture
        chrome.tabs.sendMessage(tabs[0].id, { action: "startCapture" });
      }
    });
  }
});

// Handle messages from content script and popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "addToTranscript") {
    const timestamp = new Date().toLocaleTimeString();
    const entry = `[${timestamp}] ${msg.text}`;
    transcript.push(entry);
    
    // Save to storage
    chrome.storage.local.set({ transcript: transcript });
    
    // Notify popup if it's open
    chrome.runtime.sendMessage({ action: 'transcriptUpdated' }).catch(() => {
      // Ignore errors if popup is not open
    });
    
    // Send confirmation back to content script
    sendResponse({ success: true, entry: entry });
  }
  
  if (msg.action === "captureVisibleTab") {
    chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        sendResponse({ error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ dataUrl: dataUrl });
      }
    });
    return true; // Keep message channel open for async response
  }
  
  if (msg.action === "getTranscript") {
    sendResponse({ transcript: transcript });
  }
  
  if (msg.action === "clearTranscript") {
    transcript = [];
    chrome.storage.local.set({ transcript: [] });
    sendResponse({ success: true });
  }
  
  if (msg.action === "download") {
    const blob = new Blob([transcript.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `subtitles_capture_${timestamp}.txt`;
    
    chrome.downloads.download({
      url: url,
      filename: filename
    });
    
    sendResponse({ success: true });
  }
  
  if (msg.action === "startCaptureOnTab") {
    // Relay message to content script
    chrome.tabs.sendMessage(msg.tabId, { action: "startCapture" }, (response) => {
      if (chrome.runtime.lastError) {
        sendResponse({ error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ success: true });
      }
    });
    return true; // Keep message channel open for async response
  }
  
  return true; // Keep message channel open for async response
});
