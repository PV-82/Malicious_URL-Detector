// Popup script for the malicious URL detector extension
class PopupController {
  constructor() {
    this.currentUrl = '';
    this.stats = {};
    this.initialize();
  }

  async initialize() {
    // Initialize theme
    this.initializeTheme();
    
    // Get current tab URL
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    this.currentUrl = tab.url;
    
    document.getElementById('current-url').textContent = this.currentUrl;
    
    // Load statistics
    await this.loadStats();
    
    // Setup event listeners
    this.setupEventListeners();
    
    // Check current URL automatically
    this.checkCurrentURL();
  }

  initializeTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.body.setAttribute('data-theme', savedTheme);
    
    const themeToggle = document.querySelector('.theme-toggle');
    themeToggle.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
  }

  async loadStats() {
    const stored = await chrome.storage.local.get([
      'totalChecked',
      'threatsBlocked',
      'whitelistSize'
    ]);

    this.stats = {
      totalChecked: stored.totalChecked || 0,
      threatsBlocked: stored.threatsBlocked || 0,
      whitelistSize: stored.whitelistSize || 0
    };

    // Update UI
    document.getElementById('stat-checked').textContent = this.stats.totalChecked.toLocaleString();
    document.getElementById('stat-blocked').textContent = this.stats.threatsBlocked.toLocaleString();
    document.getElementById('stat-whitelist').textContent = this.stats.whitelistSize.toLocaleString();
  }

  setupEventListeners() {
    document.getElementById('check-current').addEventListener('click', () => {
      this.checkCurrentURL();
    });

    document.getElementById('check-custom').addEventListener('click', () => {
      this.checkCustomURL();
    });

    document.getElementById('whitelist-current').addEventListener('click', () => {
      this.toggleWhitelist();
    });

    document.getElementById('custom-url').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.checkCustomURL();
      }
    });
  }

  async checkCurrentURL() {
    const button = document.getElementById('check-current');
    const originalText = button.textContent;
    
    button.disabled = true;
    button.textContent = 'Checking...';
    
    try {
      const result = await chrome.runtime.sendMessage({
        type: 'CHECK_URL',
        url: this.currentUrl
      });
      
      // Update stats
      this.stats.totalChecked++;
      if (result.malicious) {
        this.stats.threatsBlocked++;
      }
      await this.updateStats();
      
      this.displayResult(this.currentUrl, result);
      this.updateWhitelistButton();
    } catch (error) {
      this.showError('Error checking URL: ' + error.message);
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  }

  async checkCustomURL() {
    const urlInput = document.getElementById('custom-url');
    const url = urlInput.value.trim();
    
    if (!url) {
      this.showError('Please enter a URL to check');
      return;
    }

    if (!this.isValidURL(url)) {
      this.showError('Please enter a valid URL');
      return;
    }

    const button = document.getElementById('check-custom');
    const originalText = button.textContent;
    
    button.disabled = true;
    button.textContent = 'Checking...';
    
    try {
      const result = await chrome.runtime.sendMessage({
        type: 'CHECK_URL',
        url: url
      });
      
      // Update stats
      this.stats.totalChecked++;
      if (result.malicious) {
        this.stats.threatsBlocked++;
      }
      await this.updateStats();
      
      this.displayResult(url, result);
    } catch (error) {
      this.showError('Error checking URL: ' + error.message);
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  }

  async updateStats() {
    await chrome.storage.local.set({
      totalChecked: this.stats.totalChecked,
      threatsBlocked: this.stats.threatsBlocked
    });
    
    // Update UI
    document.getElementById('stat-checked').textContent = this.stats.totalChecked.toLocaleString();
    document.getElementById('stat-blocked').textContent = this.stats.threatsBlocked.toLocaleString();
  }

  async toggleWhitelist() {
    const button = document.getElementById('whitelist-current');
    
    try {
      const whitelist = await chrome.storage.local.get(['whitelist']);
      const isWhitelisted = whitelist.whitelist && whitelist.whitelist.includes(this.currentUrl);
      
      if (isWhitelisted) {
        await chrome.runtime.sendMessage({
          type: 'REMOVE_FROM_WHITELIST',
          url: this.currentUrl
        });
        this.stats.whitelistSize = Math.max(0, this.stats.whitelistSize - 1);
        this.showSuccess('URL removed from whitelist');
      } else {
        await chrome.runtime.sendMessage({
          type: 'ADD_TO_WHITELIST',
          url: this.currentUrl
        });
        this.stats.whitelistSize++;
        this.showSuccess('URL added to whitelist');
      }
      
      await chrome.storage.local.set({ whitelistSize: this.stats.whitelistSize });
      document.getElementById('stat-whitelist').textContent = this.stats.whitelistSize.toLocaleString();
      this.updateWhitelistButton();
    } catch (error) {
      this.showError('Error updating whitelist: ' + error.message);
    }
  }

  async updateWhitelistButton() {
    const button = document.getElementById('whitelist-current');
    
    try {
      const whitelist = await chrome.storage.local.get(['whitelist']);
      const isWhitelisted = whitelist.whitelist && whitelist.whitelist.includes(this.currentUrl);
      
      if (isWhitelisted) {
        button.textContent = 'Remove from Whitelist';
        button.classList.add('remove');
      } else {
        button.textContent = 'Add to Whitelist';
        button.classList.remove('remove');
      }
    } catch (error) {
      console.error('Error updating whitelist button:', error);
    }
  }

  displayResult(url, result) {
    const statusDiv = document.getElementById('status');
    const detailsDiv = document.getElementById('details');
    const detailsContent = document.getElementById('details-content');
    
    if (result.error) {
      statusDiv.className = 'status warning';
      statusDiv.innerHTML = `
        <div>⚠️ Check Failed</div>
        <small>${result.error}</small>
      `;
      detailsDiv.style.display = 'none';
      return;
    }

    if (result.malicious) {
      statusDiv.className = 'status danger';
      statusDiv.innerHTML = `
        <div>🚨 Malicious URL Detected</div>
        <small>This URL may be dangerous</small>
      `;
    } else if (result.source === 'whitelist') {
      statusDiv.className = 'status safe';
      statusDiv.innerHTML = `
        <div>✅ Trusted URL</div>
        <small>This URL is in your whitelist</small>
      `;
    } else {
      statusDiv.className = 'status safe';
      statusDiv.innerHTML = `
        <div>✅ URL Appears Safe</div>
        <small>No threats detected</small>
      `;
    }

    // Show details
    detailsDiv.style.display = 'block';
    detailsContent.innerHTML = `
      <div class="detail-item">
        <span class="detail-label">URL:</span>
        <span class="detail-value">${url}</span>
      </div>
      <div class="detail-item">
        <span class="detail-label">Status:</span>
        <span class="detail-value">${result.malicious ? 'Malicious' : 'Safe'}</span>
      </div>
      ${result.sources ? `
        <div class="detail-item">
          <span class="detail-label">Detection Sources:</span>
          <span class="detail-value">${result.sources.join(', ')}</span>
        </div>
      ` : ''}
      ${result.confidence ? `
        <div class="detail-item">
          <span class="detail-label">Confidence:</span>
          <span class="detail-value">${Math.round(result.confidence * 100)}%</span>
        </div>
      ` : ''}
      ${result.indicators ? `
        <div class="detail-item">
          <span class="detail-label">Suspicious Indicators:</span>
          <span class="detail-value">${result.indicators.join(', ')}</span>
        </div>
      ` : ''}
      <div class="detail-item">
        <span class="detail-label">Last Checked:</span>
        <span class="detail-value">${new Date(result.timestamp || Date.now()).toLocaleString()}</span>
      </div>
    `;
  }

  showError(message) {
    const statusDiv = document.getElementById('status');
    statusDiv.className = 'status warning';
    statusDiv.innerHTML = `
      <div>⚠️ Error</div>
      <small>${message}</small>
    `;
    document.getElementById('details').style.display = 'none';
  }

  showSuccess(message) {
    const statusDiv = document.getElementById('status');
    const currentContent = statusDiv.innerHTML;
    statusDiv.innerHTML += `<br><small style="color: white;">✓ ${message}</small>`;
    
    setTimeout(() => {
      statusDiv.innerHTML = currentContent;
    }, 3000);
  }

  isValidURL(string) {
    try {
      new URL(string);
      return true;
    } catch (_) {
      return false;
    }
  }
}

// Theme toggle function
function toggleTheme() {
  const body = document.body;
  const currentTheme = body.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  
  body.setAttribute('data-theme', newTheme);
  localStorage.setItem('theme', newTheme);
  
  // Update theme toggle button
  const themeToggle = document.querySelector('.theme-toggle');
  themeToggle.textContent = newTheme === 'dark' ? '☀️' : '🌙';
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});

// Make toggleTheme globally available
window.toggleTheme = toggleTheme;
