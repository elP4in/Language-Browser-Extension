# Subtitle OCR Capture - Chrome Extension

A Chrome extension that allows you to capture subtitles from videos using OCR (Optical Character Recognition) technology. Simply pause a video, press the shortcut key, select the subtitle area, and the text will be automatically recognized and added to a transcript.

## Features

- **Easy Capture**: Press `Ctrl+Shift+Y` to start capturing subtitles
- **Visual Selection**: Click and drag to select the subtitle area on screen
- **Real-time OCR**: Uses Tesseract.js for accurate text recognition
- **Transcript Management**: View, download, and clear captured subtitles
- **Modern UI**: Beautiful popup interface with real-time updates
- **Persistent Storage**: Transcripts are saved and persist across browser sessions

## Installation

### Method 1: Load as Unpacked Extension (Development)

1. Download or clone this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right corner
4. Click "Load unpacked" and select the extension folder
5. The extension should now appear in your extensions list

### Method 2: Pack Extension (Production)

1. Go to `chrome://extensions/`
2. Click "Pack extension"
3. Select the extension folder
4. Install the generated `.crx` file

## Usage

1. **Navigate to any webpage** with video content and subtitles
2. **Pause the video** when you want to capture subtitles
3. **Press `Ctrl+Shift+Y`** or click the extension icon and press "Start Capture"
4. **Select the subtitle area** by clicking and dragging over the text
5. **Wait for OCR processing** - the text will be automatically recognized
6. **View captured text** in the extension popup
7. **Download transcript** as a text file when done

## Keyboard Shortcuts

- `Ctrl+Shift+Y`: Start subtitle capture mode
- `Escape`: Cancel capture mode (when selecting area)

## Troubleshooting

### Common Issues

#### 1. "Tesseract.js is still loading" Error
**Problem**: The OCR engine hasn't finished loading yet.
**Solution**: Wait a few seconds and try again. The first load may take 10-30 seconds.

#### 2. "No text detected" Error
**Problem**: OCR couldn't recognize text in the selected area.
**Solutions**:
- Ensure the selected area contains clear, readable text
- Try selecting a larger area around the text
- Make sure the text has good contrast (dark text on light background)
- Avoid selecting areas with complex backgrounds or overlapping elements

#### 3. "Failed to start capture" Error
**Problem**: Extension can't communicate with the webpage.
**Solutions**:
- Refresh the webpage and try again
- Make sure you're on a valid webpage (not chrome:// pages)
- Check if the extension has proper permissions

#### 4. Extension Not Working on Some Sites
**Problem**: Some websites block content scripts or have security restrictions.
**Solutions**:
- Try on different websites
- Check if the site has Content Security Policy restrictions
- Some video platforms may block screen capture for security reasons

#### 5. Poor OCR Accuracy
**Problem**: Text recognition is not accurate.
**Solutions**:
- Select only the text area, avoiding background elements
- Ensure good contrast between text and background
- Try selecting larger areas with more context
- Make sure text is not too small or blurry

### Debug Mode

To enable detailed logging:

1. Open Chrome DevTools (`F12`)
2. Go to the Console tab
3. Look for messages starting with "Tesseract" or "OCR"
4. Check for any error messages

### Performance Tips

- **First Load**: The first OCR operation may take longer as Tesseract.js loads its models
- **Large Selections**: Very large selected areas may take longer to process
- **Multiple Captures**: Subsequent captures should be faster

## Technical Details

### Architecture

- **Manifest V3**: Uses the latest Chrome extension format
- **Content Scripts**: Injected into web pages for UI interaction
- **Background Script**: Service worker for message handling and storage
- **Tesseract.js**: Client-side OCR engine (loaded locally)
- **Chrome APIs**: Uses `chrome.tabs.captureVisibleTab` for screen capture

### File Structure

```
├── manifest.json          # Extension configuration
├── background.js          # Service worker (message handling)
├── content.js            # Content script (OCR capture)
├── popup.html            # Extension popup UI
├── popup.js              # Popup functionality
├── tesseract.min.js      # OCR engine (local copy)
└── README.md             # This file
```

### Permissions

- `activeTab`: Access to current tab for screen capture
- `scripting`: Inject content scripts
- `tabs`: Query and communicate with tabs
- `downloads`: Download transcript files
- `storage`: Save transcript data locally
- `host_permissions`: Access to all websites

## Development

### Building from Source

1. Clone the repository
2. No build process required - the extension runs directly from source
3. Load as unpacked extension in Chrome

### Modifying OCR Settings

To change OCR behavior, edit the `Tesseract.recognize()` call in `content.js`:

```javascript
const { data: { text } } = await Tesseract.recognize(canvas, 'eng', {
  // Add custom options here
  logger: m => { /* logging */ }
});
```

### Adding New Languages

1. Update the language parameter in `content.js`
2. Tesseract.js will automatically download the required language data
3. Supported languages: https://tesseract-ocr.github.io/tessdoc/Data-Files

## License

This project is open source. The Tesseract.js library has its own license terms.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## Support

If you encounter issues:

1. Check the troubleshooting section above
2. Look at the browser console for error messages
3. Try on different websites to isolate the issue
4. Create an issue with detailed information about the problem

## Changelog

### Version 1.0
- Initial release
- Basic OCR capture functionality
- Transcript management
- Modern UI design
- Keyboard shortcuts
- Persistent storage
