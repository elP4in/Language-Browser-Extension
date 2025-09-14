// Popup script for Subtitle OCR Capture extension

let transcript = [];
let isReady = false;

// DOM elements
const captureBtn = document.getElementById('captureBtn');
const captureStatus = document.getElementById('captureStatus');
const captureText = document.getElementById('captureText');
const transcriptList = document.getElementById('transcriptList');
const transcriptCount = document.getElementById('transcriptCount');
const downloadBtn = document.getElementById('downloadBtn');
const clearBtn = document.getElementById('clearBtn');

// Initialize popup
document.addEventListener('DOMContentLoaded', () => {
    loadTranscript();
    setupEventListeners();
    checkExtensionStatus();
});

function setupEventListeners() {
    // Capture button
    captureBtn.addEventListener('click', () => {
        if (isReady) {
            startCapture();
        }
    });
    
    // Download button
    downloadBtn.addEventListener('click', () => {
        downloadTranscript();
    });
    
    // Clear button
    clearBtn.addEventListener('click', () => {
        clearTranscript();
    });
}

async function checkExtensionStatus() {
    try {
        // Check if we can communicate with the background script
        const response = await sendMessage({ action: 'getTranscript' });
        if (response && response.transcript) {
            isReady = true;
            updateStatusIndicator('ready', 'Ready');
        } else {
            updateStatusIndicator('loading', 'Loading...');
            setTimeout(checkExtensionStatus, 1000);
        }
    } catch (error) {
        console.error('Extension not ready:', error);
        updateStatusIndicator('loading', 'Loading...');
        setTimeout(checkExtensionStatus, 1000);
    }
}

function updateStatusIndicator(status, text) {
    captureStatus.className = `status-indicator ${status}`;
    captureText.textContent = text;
    captureBtn.disabled = status !== 'ready';
}

async function loadTranscript() {
    try {
        const response = await sendMessage({ action: 'getTranscript' });
        if (response && response.transcript) {
            transcript = response.transcript;
            updateTranscriptDisplay();
        }
    } catch (error) {
        console.error('Failed to load transcript:', error);
    }
}

function updateTranscriptDisplay() {
    const count = transcript.length;
    transcriptCount.textContent = `${count} item${count !== 1 ? 's' : ''}`;
    
    // Update button states
    downloadBtn.disabled = count === 0;
    clearBtn.disabled = count === 0;
    
    if (count === 0) {
        transcriptList.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📝</div>
                <div class="empty-state-text">
                    No subtitles captured yet.<br>
                    Use the capture button or press <strong>Ctrl+Shift+Y</strong> to start.
                </div>
            </div>
        `;
    } else {
        transcriptList.innerHTML = transcript.map(entry => {
            const [timestamp, ...textParts] = entry.split('] ');
            const text = textParts.join('] ');
            return `
                <div class="transcript-item">
                    <div class="transcript-timestamp">${timestamp}]</div>
                    <div class="transcript-text">${escapeHtml(text)}</div>
                </div>
            `;
        }).join('');
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

async function startCapture() {
    try {
        updateStatusIndicator('loading', 'Starting...');
        
        // Get the current active tab
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        if (!tab) {
            throw new Error('No active tab found');
        }
        
        // Try to send message to content script directly
        try {
            console.log('Attempting direct communication with content script...');
            await chrome.tabs.sendMessage(tab.id, { action: 'startCapture' });
            console.log('Direct communication successful');
        } catch (error) {
            // If direct communication fails, use background script as relay
            console.log('Direct communication failed:', error.message);
            console.log('Using background script as relay...');
            await sendMessage({ action: 'startCaptureOnTab', tabId: tab.id });
        }
        
        // Update status
        updateStatusIndicator('ready', 'Capture Started');
        
        // Reset status after a delay
        setTimeout(() => {
            if (isReady) {
                updateStatusIndicator('ready', 'Ready');
            }
        }, 2000);
        
    } catch (error) {
        console.error('Failed to start capture:', error);
        updateStatusIndicator('ready', 'Error - Try Again');
        
        // Show error message
        showNotification('Failed to start capture. Make sure you\'re on a valid webpage.', 'error');
        
        // Reset status after delay
        setTimeout(() => {
            if (isReady) {
                updateStatusIndicator('ready', 'Ready');
            }
        }, 3000);
    }
}

async function downloadTranscript() {
    try {
        const response = await sendMessage({ action: 'download' });
        if (response && response.success) {
            showNotification('Transcript downloaded successfully!', 'success');
        } else {
            throw new Error('Download failed');
        }
    } catch (error) {
        console.error('Download failed:', error);
        showNotification('Failed to download transcript', 'error');
    }
}

async function clearTranscript() {
    if (transcript.length === 0) return;
    
    if (confirm('Are you sure you want to clear all captured subtitles? This action cannot be undone.')) {
        try {
            const response = await sendMessage({ action: 'clearTranscript' });
            if (response && response.success) {
                transcript = [];
                updateTranscriptDisplay();
                showNotification('Transcript cleared successfully!', 'success');
            } else {
                throw new Error('Clear failed');
            }
        } catch (error) {
            console.error('Clear failed:', error);
            showNotification('Failed to clear transcript', 'error');
        }
    }
}

function sendMessage(message) {
    return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage(message, (response) => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
            } else {
                resolve(response);
            }
        });
    });
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : '#2196F3'};
        color: white;
        padding: 12px 20px;
        border-radius: 6px;
        font-size: 14px;
        font-weight: 500;
        z-index: 10000;
        max-width: 300px;
        word-wrap: break-word;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        animation: slideIn 0.3s ease-out;
    `;
    
    notification.textContent = message;
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.animation = 'slideOut 0.3s ease-in';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }
    }, 3000);
}

// Add CSS for animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// Listen for transcript updates from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'transcriptUpdated') {
        loadTranscript();
    }
});
