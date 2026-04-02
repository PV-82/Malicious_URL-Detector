// Background script for malicious URL detection
class URLDetector {
  constructor() {
    this.cache = new Map();
    this.whitelist = new Set();
    this.initializeWhitelist();
  }

  async initializeWhitelist() {
    const stored = await chrome.storage.local.get(['whitelist']);
    this.whitelist = new Set(stored.whitelist || []);
  }

  async checkURL(url) {
    // Check cache first
    if (this.cache.has(url)) {
      return this.cache.get(url);
    }

    // Check whitelist
    if (this.whitelist.has(url)) {
      return { safe: true, source: 'whitelist' };
    }

    try {
      const results = await Promise.all([
        this.checkGoogleSafeBrowsing(url),
        this.checkLocalBlacklist(url),
        this.analyzeURLPatterns(url)
      ]);

      const isMalicious = results.some(result => result.malicious);
      const sources = results.filter(result => result.malicious).map(r => r.source);

      const result = {
        malicious: isMalicious,
        safe: !isMalicious,
        sources: sources,
        timestamp: Date.now()
      };

      // Cache result for 1 hour
      this.cache.set(url, result);
      setTimeout(() => this.cache.delete(url), 3600000);

      return result;
    } catch (error) {
      console.error('Error checking URL:', error);
      return { safe: true, error: error.message };
    }
  }

  async checkGoogleSafeBrowsing(url) {
    // For demo purposes, we'll use a simplified check
    // In production, you'd integrate with Google Safe Browsing API
    const suspiciousPatterns = [
      /bit\.ly/,
      /tinyurl\.com/,
      /t\.co/,
      /shortened/,
      /free-.*download/,
      /crack/,
      /keygen/,
      /warez/
    ];

    const isSuspicious = suspiciousPatterns.some(pattern => pattern.test(url));
    
    return {
      malicious: isSuspicious,
      source: 'google-safe-browsing',
      confidence: isSuspicious ? 0.7 : 0.1
    };
  }

  async checkLocalBlacklist(url) {
    const blacklist = [
      'malicious-site.com',
      'phishing-example.net',
      'scam-site.org'
    ];

    const hostname = new URL(url).hostname;
    const isBlacklisted = blacklist.some(domain => hostname.includes(domain));

    return {
      malicious: isBlacklisted,
      source: 'local-blacklist',
      confidence: isBlacklisted ? 1.0 : 0.0
    };
  }

  async analyzeURLPatterns(url) {
    try {
      const urlObj = new URL(url);
      const suspiciousIndicators = [];

      // Check for suspicious URL patterns
      if (urlObj.hostname.length > 50) suspiciousIndicators.push('long_hostname');
      if (urlObj.pathname.includes('..')) suspiciousIndicators.push('directory_traversal');
      if (urlObj.href.match(/[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}/)) suspiciousIndicators.push('ip_address');
      if (urlObj.protocol === 'http:' && !urlObj.hostname.includes('localhost')) suspiciousIndicators.push('no_https');
      if (urlObj.href.match(/%[0-9a-f]{2}/gi)) suspiciousIndicators.push('url_encoding');

      const malicious = suspiciousIndicators.length >= 2;

      return {
        malicious,
        source: 'pattern-analysis',
        indicators: suspiciousIndicators,
        confidence: Math.min(suspiciousIndicators.length * 0.3, 0.9)
      };
    } catch (error) {
      return { malicious: false, source: 'pattern-analysis', error: error.message };
    }
  }

  async addToWhitelist(url) {
    this.whitelist.add(url);
    await chrome.storage.local.set({ whitelist: Array.from(this.whitelist) });
  }

  async removeFromWhitelist(url) {
    this.whitelist.delete(url);
    await chrome.storage.local.set({ whitelist: Array.from(this.whitelist) });
  }
}

// Initialize the detector
const detector = new URLDetector();

// Listen for navigation events
chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId !== 0) return; // Only main frame

  const result = await detector.checkURL(details.url);
  
  if (result.malicious) {
    // Send warning to content script
    chrome.tabs.sendMessage(details.tabId, {
      type: 'MALICIOUS_URL_DETECTED',
      url: details.url,
      result: result
    });
  }
});

// Listen for messages from popup and content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'CHECK_URL') {
    detector.checkURL(request.url).then(sendResponse);
    return true; // Keep message channel open for async response
  } else if (request.type === 'ADD_TO_WHITELIST') {
    detector.addToWhitelist(request.url).then(() => {
      sendResponse({ success: true });
    });
    return true;
  } else if (request.type === 'REMOVE_FROM_WHITELIST') {
    detector.removeFromWhitelist(request.url).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
});
