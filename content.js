// Content script for real-time URL monitoring and warnings
class ContentMonitor {
  constructor() {
    this.warningOverlay = null;
    this.initialize();
  }

  initialize() {
    // Monitor all link clicks
    document.addEventListener('click', this.handleLinkClick.bind(this), true);
    
    // Monitor form submissions
    document.addEventListener('submit', this.handleFormSubmit.bind(this), true);
    
    // Listen for messages from background script
    chrome.runtime.onMessage.addListener(this.handleBackgroundMessage.bind(this));
    
    // Monitor dynamic URL changes
    this.monitorNavigation();
  }

  async handleLinkClick(event) {
    const link = event.target.closest('a');
    if (!link || !link.href) return;

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'CHECK_URL',
        url: link.href
      });

      if (response.malicious) {
        event.preventDefault();
        this.showWarning(link.href, response);
      }
    } catch (error) {
      console.error('Error checking link:', error);
    }
  }

  async handleFormSubmit(event) {
    const form = event.target;
    const action = form.action;

    if (!action) return;

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'CHECK_URL',
        url: action
      });

      if (response.malicious) {
        event.preventDefault();
        this.showWarning(action, response);
      }
    } catch (error) {
      console.error('Error checking form action:', error);
    }
  }

  handleBackgroundMessage(request, sender, sendResponse) {
    if (request.type === 'MALICIOUS_URL_DETECTED') {
      this.showWarning(request.url, request.result);
    }
  }

  showWarning(url, result) {
    // Remove existing warning if any
    this.removeWarning();

    // Create warning overlay
    this.warningOverlay = document.createElement('div');
    this.warningOverlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.8);
      z-index: 999999;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    const warningBox = document.createElement('div');
    warningBox.style.cssText = `
      background: white;
      padding: 30px;
      border-radius: 8px;
      max-width: 500px;
      text-align: center;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
    `;

    warningBox.innerHTML = `
      <div style="color: #d32f2f; font-size: 24px; margin-bottom: 15px;">
        ⚠️ Security Warning
      </div>
      <h3 style="color: #333; margin-bottom: 15px;">Malicious URL Detected</h3>
      <p style="color: #666; margin-bottom: 10px; word-break: break-all;">
        <strong>URL:</strong> ${url}
      </p>
      <p style="color: #666; margin-bottom: 20px;">
        <strong>Detection sources:</strong> ${result.sources.join(', ')}
      </p>
      <div style="display: flex; gap: 10px; justify-content: center;">
        <button id="proceed-anyway" style="
          background: #f44336;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 14px;
        ">Proceed Anyway</button>
        <button id="add-whitelist" style="
          background: #4CAF50;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 14px;
        ">Trust This Site</button>
        <button id="go-back" style="
          background: #9E9E9E;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 14px;
        ">Go Back</button>
      </div>
    `;

    this.warningOverlay.appendChild(warningBox);
    document.body.appendChild(this.warningOverlay);

    // Add event listeners
    document.getElementById('proceed-anyway').addEventListener('click', () => {
      this.removeWarning();
      window.location.href = url;
    });

    document.getElementById('add-whitelist').addEventListener('click', async () => {
      await chrome.runtime.sendMessage({
        type: 'ADD_TO_WHITELIST',
        url: url
      });
      this.removeWarning();
      window.location.href = url;
    });

    document.getElementById('go-back').addEventListener('click', () => {
      this.removeWarning();
      window.history.back();
    });

    // Close on escape key
    const escapeHandler = (e) => {
      if (e.key === 'Escape') {
        this.removeWarning();
        document.removeEventListener('keydown', escapeHandler);
      }
    };
    document.addEventListener('keydown', escapeHandler);
  }

  removeWarning() {
    if (this.warningOverlay) {
      this.warningOverlay.remove();
      this.warningOverlay = null;
    }
  }

  monitorNavigation() {
    // Monitor URL changes in single-page applications
    let currentUrl = window.location.href;
    
    const checkUrlChange = () => {
      if (window.location.href !== currentUrl) {
        currentUrl = window.location.href;
        chrome.runtime.sendMessage({
          type: 'CHECK_URL',
          url: currentUrl
        }).then(response => {
          if (response.malicious) {
            this.showWarning(currentUrl, response);
          }
        });
      }
    };

    // Use MutationObserver to detect URL changes
    const observer = new MutationObserver(() => {
      setTimeout(checkUrlChange, 100);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    // Also check periodically
    setInterval(checkUrlChange, 2000);
  }
}

// Initialize the content monitor
const monitor = new ContentMonitor();
