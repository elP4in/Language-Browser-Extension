// Content script for Subtitle OCR Capture extension

// Wait for Tesseract to be available
let isTesseractReady = false;
let captureMode = false;

// Check if Tesseract is loaded
function checkTesseractReady() {
  if (typeof Tesseract !== 'undefined') {
    isTesseractReady = true;
    console.log('Tesseract.js is ready');
    
    // Test Tesseract with a simple operation
    testTesseract();
  } else {
    console.log('Waiting for Tesseract.js to load...');
    setTimeout(checkTesseractReady, 100);
  }
}

// Test Tesseract functionality
async function testTesseract() {
  try {
    // Create a simple test canvas with text
    const testCanvas = document.createElement('canvas');
    testCanvas.width = 200;
    testCanvas.height = 50;
    const ctx = testCanvas.getContext('2d');
    
    // Draw test text
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 200, 50);
    ctx.fillStyle = 'black';
    ctx.font = '16px Arial';
    ctx.fillText('Test OCR', 10, 30);
    
    // Test OCR recognition
    const { data: { text } } = await Tesseract.recognize(testCanvas, 'eng');
    console.log('Tesseract test successful:', text.trim());
  } catch (error) {
    console.error('Tesseract test failed:', error);
  }
}

// Start checking for Tesseract
checkTesseractReady();

// Listen for messages from background script and popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  console.log('Content script received message:', msg);
  
  if (msg.action === "ping") {
    // Respond to ping to confirm content script is loaded
    console.log('Content script responding to ping');
    sendResponse({ status: "ready" });
    return true;
  }
  
  if (msg.action === "startCapture") {
    console.log('Content script received startCapture message');
    if (!isTesseractReady) {
      console.log('Tesseract not ready yet');
      alert("Tesseract.js is still loading. Please wait a moment and try again.");
      return;
    }
    console.log('Starting capture mode');
    startCaptureMode();
  }
});

function startCaptureMode() {
  if (captureMode) {
    return; // Already in capture mode
  }
  
  captureMode = true;
  
  // Create overlay for selecting subtitle region
  const overlay = document.createElement("div");
  overlay.id = "subtitle-ocr-overlay";
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(0, 0, 0, 0.3);
    z-index: 999999;
    cursor: crosshair;
    user-select: none;
  `;
  
  // Add instructions
  const instructions = document.createElement("div");
  instructions.style.cssText = `
    position: fixed;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 10px 20px;
    border-radius: 5px;
    font-family: Arial, sans-serif;
    font-size: 14px;
    z-index: 1000000;
    pointer-events: none;
  `;
  instructions.textContent = "Click and drag to select subtitle area. Press ESC to cancel.";
  overlay.appendChild(instructions);
  
  document.body.appendChild(overlay);
  
  let startX, startY, rect;
  let isSelecting = false;
  
  // Mouse down - start selection
  overlay.addEventListener('mousedown', (e) => {
    e.preventDefault();
    startX = e.clientX;
    startY = e.clientY;
    isSelecting = true;
    
    // Create selection rectangle
    rect = document.createElement("div");
    rect.style.cssText = `
      position: fixed;
      border: 2px dashed #ff0000;
      background: rgba(255, 0, 0, 0.1);
      z-index: 1000001;
      pointer-events: none;
    `;
    document.body.appendChild(rect);
  });
  
  // Mouse move - update selection rectangle
  overlay.addEventListener('mousemove', (e) => {
    if (!isSelecting || !rect) return;
    
    const currentX = e.clientX;
    const currentY = e.clientY;
    
    const left = Math.min(startX, currentX);
    const top = Math.min(startY, currentY);
    const width = Math.abs(currentX - startX);
    const height = Math.abs(currentY - startY);
    
    rect.style.left = left + "px";
    rect.style.top = top + "px";
    rect.style.width = width + "px";
    rect.style.height = height + "px";
  });
  
  // Mouse up - finish selection
  overlay.addEventListener('mouseup', async (e) => {
    if (!isSelecting || !rect) return;
    
    e.preventDefault();
    isSelecting = false;
    
    const endX = e.clientX;
    const endY = e.clientY;
    
    const x = Math.min(startX, endX);
    const y = Math.min(startY, endY);
    const w = Math.abs(endX - startX);
    const h = Math.abs(endY - startY);
    
    // Clean up overlay and rectangle
    overlay.remove();
    rect.remove();
    captureMode = false;
    
    // Only process if selection is large enough
    if (w < 10 || h < 10) {
      return;
    }
    
    // Show processing message
    showProcessingMessage();
    
    try {
      // Capture the selected area
      await captureAndProcessText(x, y, w, h);
    } catch (error) {
      console.error('OCR Error:', error);
      showErrorMessage('OCR processing failed: ' + error.message);
    }
  });
  
  // ESC key to cancel
  const cancelHandler = (e) => {
    if (e.key === 'Escape') {
      overlay.remove();
      if (rect) rect.remove();
      captureMode = false;
      document.removeEventListener('keydown', cancelHandler);
    }
  };
  document.addEventListener('keydown', cancelHandler);
}

async function captureAndProcessText(x, y, w, h) {
  try {
    console.log(`Starting OCR capture at (${x}, ${y}) with size ${w}x${h}`);
    
    // Capture visible tab
    const dataUrl = await new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ action: "captureVisibleTab" }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('Tab capture error:', chrome.runtime.lastError);
          reject(new Error(chrome.runtime.lastError.message));
        } else if (response && response.error) {
          console.error('Tab capture response error:', response.error);
          reject(new Error(response.error));
        } else {
          console.log('Tab captured successfully');
          resolve(response.dataUrl);
        }
      });
    });
    
    // Create image element
    const img = new Image();
    img.crossOrigin = "anonymous";
    
    await new Promise((resolve, reject) => {
      img.onload = () => {
        console.log('Image loaded successfully');
        resolve();
      };
      img.onerror = (error) => {
        console.error('Image load error:', error);
        reject(new Error('Failed to load captured image'));
      };
      img.src = dataUrl;
    });
    
    // Create canvas and crop the selected area
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    
    // Draw the cropped image
    ctx.drawImage(img, x, y, w, h, 0, 0, w, h);
    console.log(`Canvas created with size ${w}x${h}`);
    
    // Process with Tesseract
    console.log('Starting OCR recognition...');
    const { data: { text } } = await Tesseract.recognize(canvas, 'eng', {
      logger: m => {
        if (m.status === 'recognizing text') {
          updateProcessingMessage(`Processing... ${Math.round(m.progress * 100)}%`);
        } else if (m.status === 'loading tesseract core') {
          updateProcessingMessage('Loading OCR engine...');
        } else if (m.status === 'initializing tesseract') {
          updateProcessingMessage('Initializing OCR...');
        }
      }
    });
    
    console.log('OCR recognition completed');
    const cleanText = text.trim();
    console.log('Recognized text:', cleanText);
    
    if (cleanText) {
      // Send to background script
      chrome.runtime.sendMessage({
        action: "addToTranscript",
        text: cleanText
      }, (response) => {
        if (response && response.success) {
          console.log('Text added to transcript successfully');
          showSuccessMessage(`Captured: "${cleanText}"`);
        } else {
          console.error('Failed to add text to transcript:', response);
          showErrorMessage('Failed to save captured text');
        }
      });
    } else {
      console.log('No text detected in selected area');
      showErrorMessage("No text detected in the selected area");
    }
    
  } catch (error) {
    console.error('Capture error:', error);
    showErrorMessage('Failed to capture text: ' + error.message);
  } finally {
    // Clean up processing message
    const processingMsg = document.getElementById("subtitle-ocr-message");
    if (processingMsg) {
      setTimeout(() => {
        if (processingMsg.parentNode) {
          processingMsg.parentNode.removeChild(processingMsg);
        }
      }, 1000);
    }
  }
}

function showProcessingMessage(message = "Processing...") {
  const msg = document.createElement("div");
  msg.id = "subtitle-ocr-message";
  msg.style.cssText = `
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: rgba(0, 0, 0, 0.9);
    color: white;
    padding: 20px 30px;
    border-radius: 8px;
    font-family: Arial, sans-serif;
    font-size: 16px;
    z-index: 1000002;
    text-align: center;
    max-width: 300px;
  `;
  msg.textContent = message;
  document.body.appendChild(msg);
}

function updateProcessingMessage(message) {
  const msg = document.getElementById("subtitle-ocr-message");
  if (msg) {
    msg.textContent = message;
  }
}

function showSuccessMessage(text) {
  const msg = document.createElement("div");
  msg.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: #4CAF50;
    color: white;
    padding: 15px 20px;
    border-radius: 5px;
    font-family: Arial, sans-serif;
    font-size: 14px;
    z-index: 1000002;
    max-width: 300px;
    word-wrap: break-word;
  `;
  msg.textContent = text;
  document.body.appendChild(msg);
  
  // Remove after 3 seconds
  setTimeout(() => {
    if (msg.parentNode) {
      msg.parentNode.removeChild(msg);
    }
  }, 3000);
}

function showErrorMessage(text) {
  const msg = document.createElement("div");
  msg.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: #f44336;
    color: white;
    padding: 15px 20px;
    border-radius: 5px;
    font-family: Arial, sans-serif;
    font-size: 14px;
    z-index: 1000002;
    max-width: 300px;
    word-wrap: break-word;
  `;
  msg.textContent = text;
  document.body.appendChild(msg);
  
  // Remove after 5 seconds
  setTimeout(() => {
    if (msg.parentNode) {
      msg.parentNode.removeChild(msg);
    }
  }, 5000);
}

// Clean up any existing messages
function cleanupMessages() {
  const existingMsg = document.getElementById("subtitle-ocr-message");
  if (existingMsg) {
    existingMsg.remove();
  }
}

// Handle page navigation
window.addEventListener('beforeunload', cleanupMessages);
