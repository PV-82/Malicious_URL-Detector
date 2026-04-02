// Options page script for advanced settings and analytics
class OptionsManager {
  constructor() {
    this.settings = {};
    this.stats = {};
    this.initialize();
  }

  async initialize() {
    await this.loadSettings();
    await this.loadStats();
    this.setupEventListeners();
    this.updateUI();
    this.loadWhitelist();
  }

  async loadSettings() {
    const stored = await chrome.storage.sync.get([
      'realtimeProtection',
      'patternAnalysis',
      'localBlacklist',
      'notifications',
      'sensitivity',
      'cacheDuration',
      'apiKey',
      'debugLogging',
      'historyScan',
      'customBlacklist'
    ]);

    this.settings = {
      realtimeProtection: stored.realtimeProtection !== false,
      patternAnalysis: stored.patternAnalysis !== false,
      localBlacklist: stored.localBlacklist !== false,
      notifications: stored.notifications !== false,
      sensitivity: stored.sensitivity || 'medium',
      cacheDuration: stored.cacheDuration || 60,
      apiKey: stored.apiKey || '',
      debugLogging: stored.debugLogging || false,
      historyScan: stored.historyScan || false,
      customBlacklist: stored.customBlacklist || []
    };
  }

  async loadStats() {
    const stored = await chrome.storage.local.get([
      'totalChecked',
      'threatsBlocked',
      'whitelistSize',
      'installDate'
    ]);

    const installDate = stored.installDate || Date.now();
    const daysActive = Math.floor((Date.now() - installDate) / (1000 * 60 * 60 * 24));

    this.stats = {
      totalChecked: stored.totalChecked || 0,
      threatsBlocked: stored.threatsBlocked || 0,
      whitelistSize: stored.whitelistSize || 0,
      daysActive: daysActive
    };
  }

  setupEventListeners() {
    // Settings checkboxes
    document.getElementById('enable-realtime').addEventListener('change', (e) => {
      this.settings.realtimeProtection = e.target.checked;
    });

    document.getElementById('enable-pattern-analysis').addEventListener('change', (e) => {
      this.settings.patternAnalysis = e.target.checked;
    });

    document.getElementById('enable-local-blacklist').addEventListener('change', (e) => {
      this.settings.localBlacklist = e.target.checked;
    });

    document.getElementById('enable-notifications').addEventListener('change', (e) => {
      this.settings.notifications = e.target.checked;
    });

    document.getElementById('enable-logging').addEventListener('change', (e) => {
      this.settings.debugLogging = e.target.checked;
    });

    document.getElementById('enable-history-scan').addEventListener('change', (e) => {
      this.settings.historyScan = e.target.checked;
    });

    // Other inputs
    document.getElementById('sensitivity').addEventListener('change', (e) => {
      this.settings.sensitivity = e.target.value;
    });

    document.getElementById('cache-duration').addEventListener('change', (e) => {
      this.settings.cacheDuration = parseInt(e.target.value);
    });

    document.getElementById('api-key').addEventListener('change', (e) => {
      this.settings.apiKey = e.target.value;
    });
  }

  updateUI() {
    // Update statistics
    document.getElementById('total-checked').textContent = this.stats.totalChecked.toLocaleString();
    document.getElementById('threats-blocked').textContent = this.stats.threatsBlocked.toLocaleString();
    document.getElementById('whitelist-size').textContent = this.stats.whitelistSize.toLocaleString();
    document.getElementById('days-active').textContent = this.stats.daysActive;

    // Update settings
    document.getElementById('enable-realtime').checked = this.settings.realtimeProtection;
    document.getElementById('enable-pattern-analysis').checked = this.settings.patternAnalysis;
    document.getElementById('enable-local-blacklist').checked = this.settings.localBlacklist;
    document.getElementById('enable-notifications').checked = this.settings.notifications;
    document.getElementById('enable-logging').checked = this.settings.debugLogging;
    document.getElementById('enable-history-scan').checked = this.settings.historyScan;

    document.getElementById('sensitivity').value = this.settings.sensitivity;
    document.getElementById('cache-duration').value = this.settings.cacheDuration;
    document.getElementById('api-key').value = this.settings.apiKey;

    // Update custom blacklist
    if (this.settings.customBlacklist.length > 0) {
      document.getElementById('custom-blacklist').value = this.settings.customBlacklist.join('\n');
    }
  }

  async loadWhitelist() {
    const stored = await chrome.storage.local.get(['whitelist']);
    const whitelist = stored.whitelist || [];
    
    const container = document.getElementById('whitelist-list');
    if (whitelist.length === 0) {
      container.innerHTML = '<p style="color: var(--text-secondary);">No whitelisted domains</p>';
      return;
    }

    let html = '<h4 style="margin-bottom: 10px;">Current Whitelist:</h4>';
    whitelist.forEach((domain, index) => {
      html += `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px; background: var(--bg-primary); border-radius: 4px; margin-bottom: 5px;">
          <span>${domain}</span>
          <button class="btn btn-danger" onclick="optionsManager.removeFromWhitelist('${domain}')" style="padding: 5px 10px; font-size: 12px;">Remove</button>
        </div>
      `;
    });
    container.innerHTML = html;
  }

  async saveSettings() {
    try {
      await chrome.storage.sync.set(this.settings);
      this.showAlert('Settings saved successfully!', 'success');
    } catch (error) {
      this.showAlert('Error saving settings: ' + error.message, 'danger');
    }
  }

  async resetSettings() {
    if (confirm('Are you sure you want to reset all settings to defaults?')) {
      await chrome.storage.sync.clear();
      await this.loadSettings();
      this.updateUI();
      this.showAlert('Settings reset to defaults', 'warning');
    }
  }

  async exportSettings() {
    const settings = {
      ...this.settings,
      whitelist: await chrome.storage.local.get(['whitelist'])
    };
    
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'malicious-url-detector-settings.json';
    a.click();
    URL.revokeObjectURL(url);
    
    this.showAlert('Settings exported successfully!', 'success');
  }

  async saveBlacklist() {
    const textarea = document.getElementById('custom-blacklist');
    const domains = textarea.value.split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0);

    this.settings.customBlacklist = domains;
    await this.saveSettings();
    this.showAlert(`Saved ${domains.length} domains to blacklist`, 'success');
  }

  async clearBlacklist() {
    if (confirm('Are you sure you want to clear the custom blacklist?')) {
      this.settings.customBlacklist = [];
      document.getElementById('custom-blacklist').value = '';
      await this.saveSettings();
      this.showAlert('Custom blacklist cleared', 'warning');
    }
  }

  async addToWhitelist() {
    const input = document.getElementById('add-whitelist');
    const domain = input.value.trim();
    
    if (!domain) {
      this.showAlert('Please enter a domain', 'warning');
      return;
    }

    try {
      await chrome.runtime.sendMessage({
        type: 'ADD_TO_WHITELIST',
        url: domain
      });
      
      input.value = '';
      await this.loadWhitelist();
      this.showAlert(`${domain} added to whitelist`, 'success');
    } catch (error) {
      this.showAlert('Error adding to whitelist: ' + error.message, 'danger');
    }
  }

  async removeFromWhitelist(domain) {
    try {
      await chrome.runtime.sendMessage({
        type: 'REMOVE_FROM_WHITELIST',
        url: domain
      });
      
      await this.loadWhitelist();
      this.showAlert(`${domain} removed from whitelist`, 'success');
    } catch (error) {
      this.showAlert('Error removing from whitelist: ' + error.message, 'danger');
    }
  }

  async exportWhitelist() {
    const stored = await chrome.storage.local.get(['whitelist']);
    const whitelist = stored.whitelist || [];
    
    const blob = new Blob([whitelist.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'whitelist.txt';
    a.click();
    URL.revokeObjectURL(url);
    
    this.showAlert('Whitelist exported successfully!', 'success');
  }

  showAlert(message, type) {
    const container = document.getElementById('alert-container');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.textContent = message;
    
    container.appendChild(alert);
    
    setTimeout(() => {
      alert.remove();
    }, 5000);
  }
}

// Theme management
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

// Initialize theme
function initializeTheme() {
  const savedTheme = localStorage.getItem('theme') || 'light';
  document.body.setAttribute('data-theme', savedTheme);
  
  const themeToggle = document.querySelector('.theme-toggle');
  themeToggle.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
}

// Initialize options manager
let optionsManager;

document.addEventListener('DOMContentLoaded', () => {
  initializeTheme();
  optionsManager = new OptionsManager();
});

// Global functions for HTML onclick handlers
window.saveSettings = () => optionsManager.saveSettings();
window.resetSettings = () => optionsManager.resetSettings();
window.exportSettings = () => optionsManager.exportSettings();
window.saveBlacklist = () => optionsManager.saveBlacklist();
window.clearBlacklist = () => optionsManager.clearBlacklist();
window.addToWhitelist = () => optionsManager.addToWhitelist();
window.removeFromWhitelist = (domain) => optionsManager.removeFromWhitelist(domain);
window.exportWhitelist = () => optionsManager.exportWhitelist();
window.toggleTheme = toggleTheme;
