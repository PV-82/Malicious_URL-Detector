# Malicious URL Detector Browser Extension

A Chrome extension that detects and warns about malicious URLs using multiple security techniques and APIs.

## Features

- **Real-time URL Monitoring**: Checks URLs as you navigate and click links
- **Multiple Detection Methods**:
  - Google Safe Browsing API integration (simulated for demo)
  - Local blacklist of known malicious domains
  - URL pattern analysis for suspicious indicators
  - Custom whitelist for trusted sites
- **Interactive Warnings**: Blocks access to malicious URLs with clear warnings
- **Popup Interface**: Quick URL checking and whitelist management
- **Caching**: Efficient checking with 1-hour cache for results

## Installation

1. Clone or download this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension folder
5. The extension will appear in your browser toolbar

## Usage

### Automatic Protection
- The extension automatically checks URLs as you navigate
- When a malicious URL is detected, you'll see a warning overlay
- You can choose to proceed anyway, add to whitelist, or go back

### Manual URL Checking
1. Click the extension icon in your browser toolbar
2. The popup shows the current page URL and its safety status
3. Enter any URL in the custom URL field to check it manually
4. Add trusted sites to your whitelist for future access

### Whitelist Management
- Click "Add to Whitelist" to trust a specific URL
- Whitelisted URLs bypass all security checks
- Remove URLs from whitelist using the same button

## Detection Methods

### 1. Google Safe Browsing
- Checks against Google's database of unsafe web resources
- Identifies phishing, malware, and deceptive sites
- Note: This demo uses pattern matching instead of the actual API

### 2. Local Blacklist
- Maintains a list of known malicious domains
- Fast and offline checking
- Easily customizable

### 3. URL Pattern Analysis
- Detects suspicious URL characteristics:
  - Long hostnames
  - IP addresses instead of domain names
  - URL encoding anomalies
  - Directory traversal attempts
  - HTTP instead of HTTPS

## File Structure

```
malicious-url-detector/
├── manifest.json          # Extension configuration
├── background.js          # Service worker for URL checking
├── content.js             # Content script for page monitoring
├── popup.html             # Extension popup interface
├── popup.js               # Popup logic and interactions
├── icons/                 # Extension icons (add your own)
└── README.md              # This file
```

## Security Features

- **Real-time Protection**: Monitors navigation, clicks, and form submissions
- **Comprehensive Checking**: Uses multiple detection methods for accuracy
- **User Control**: Whitelist feature for trusted sites
- **Privacy-conscious**: All checking happens locally (except API calls)
- **Performance Optimized**: Caching reduces redundant checks

## Development

### Adding Icons
Add icon files to the `icons/` directory:
- `icon16.png` (16x16 pixels)
- `icon32.png` (32x32 pixels)
- `icon48.png` (48x48 pixels)
- `icon128.png` (128x128 pixels)

### Extending Detection Methods
To add new detection methods, modify the `background.js` file:

```javascript
async checkCustomMethod(url) {
  // Your custom detection logic here
  return {
    malicious: false, // true if malicious
    source: 'custom-method',
    confidence: 0.5
  };
}
```

Then add it to the `checkURL` method's `Promise.all` array.

### Production Deployment
For production use:
1. Replace the simulated Google Safe Browsing with actual API integration
2. Obtain API keys from Google Safe Browsing
3. Consider adding more threat intelligence sources
4. Implement rate limiting for API calls
5. Add analytics for threat detection metrics

## Privacy

This extension:
- Does not collect personal information
- Only checks URLs against security databases
- Stores whitelist data locally in browser storage
- Does not track browsing history beyond security checks

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - feel free to use and modify for your security needs.

## Support

For issues or questions:
1. Check the browser console for error messages
2. Ensure all permissions are granted in `manifest.json`
3. Verify the extension is properly loaded in developer mode

---

**Disclaimer**: This is a demonstration extension. For production use, implement proper API integrations and follow security best practices.
