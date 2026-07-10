// Browser Storage Explorer Popup Logic

// Local State
const state = {
  activeTabId: null,
  activeTabUrl: "",
  activeTabDomain: "",
  items: [], // Array of { key, value, type, size, details }
  filters: {
    tab: "all", // 'all', 'local', 'session', 'cookies'
    query: "",
    sortBy: "size-desc"
  },
  theme: "dark"
};

// Formatting helpers
function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function getByteSize(str) {
  try {
    return new TextEncoder().encode(str || "").length;
  } catch (e) {
    return (str || "").length;
  }
}

// Check if a URL is restricted (system pages)
function isRestrictedUrl(url) {
  if (!url) return true;
  const restrictedProtocols = [
    "chrome:",
    "chrome-extension:",
    "chrome-search:",
    "devtools:",
    "edge:",
    "about:",
    "view-source:"
  ];
  const isRestrictedProtocol = restrictedProtocols.some(proto => url.startsWith(proto));
  const isWebStore = url.includes("chromewebstore.google.com") || url.includes("chrome.google.com/webstore");
  return isRestrictedProtocol || isWebStore;
}

// Document Ready
document.addEventListener("DOMContentLoaded", async () => {
  initTheme();
  initEventListeners();
  await loadSavedSettings();
  await refreshData();
});

// Theme Setup
function initTheme() {
  const body = document.body;
  const sunIcon = document.getElementById("theme-icon-sun");
  const moonIcon = document.getElementById("theme-icon-moon");
  
  chrome.storage.local.get(["theme"], (result) => {
    if (result.theme) {
      state.theme = result.theme;
    } else {
      // Default to user's system preference
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      state.theme = prefersDark ? "dark" : "light";
    }
    
    body.className = state.theme === "dark" ? "dark-theme" : "light-theme";
    if (state.theme === "dark") {
      sunIcon.classList.add("hidden");
      moonIcon.classList.remove("hidden");
    } else {
      sunIcon.classList.remove("hidden");
      moonIcon.classList.add("hidden");
    }
  });
}

function toggleTheme() {
  const body = document.body;
  const sunIcon = document.getElementById("theme-icon-sun");
  const moonIcon = document.getElementById("theme-icon-moon");
  
  state.theme = state.theme === "dark" ? "light" : "dark";
  body.className = state.theme === "dark" ? "dark-theme" : "light-theme";
  
  if (state.theme === "dark") {
    sunIcon.classList.add("hidden");
    moonIcon.classList.remove("hidden");
  } else {
    sunIcon.classList.remove("hidden");
    moonIcon.classList.add("hidden");
  }
  
  chrome.storage.local.set({ theme: state.theme });
}

// Load Settings from chrome.storage
async function loadSavedSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get(["sortBy", "activeTab"], (result) => {
      if (result.sortBy) {
        state.filters.sortBy = result.sortBy;
        document.getElementById("sort-select").value = result.sortBy;
      }
      if (result.activeTab) {
        state.filters.tab = result.activeTab;
        updateActiveTabUI(result.activeTab);
      }
      resolve();
    });
  });
}

// Event Listeners initialization
function initEventListeners() {
  // Theme Toggle
  document.getElementById("btn-theme").addEventListener("click", toggleTheme);
  
  // Refresh Button
  document.getElementById("btn-refresh").addEventListener("click", () => {
    showBanner("Refreshing storage data...", false);
    refreshData();
  });
  
  // Search Input
  const searchInput = document.getElementById("search-input");
  const searchClear = document.getElementById("search-clear");
  
  searchInput.addEventListener("input", (e) => {
    state.filters.query = e.target.value.trim().toLowerCase();
    if (state.filters.query) {
      searchClear.classList.remove("hidden");
    } else {
      searchClear.classList.add("hidden");
    }
    renderList();
  });
  
  searchClear.addEventListener("click", () => {
    searchInput.value = "";
    state.filters.query = "";
    searchClear.classList.add("hidden");
    renderList();
  });
  
  // Sort Dropdown
  document.getElementById("sort-select").addEventListener("change", (e) => {
    state.filters.sortBy = e.target.value;
    chrome.storage.local.set({ sortBy: e.target.value });
    renderList();
  });
  
  // Tabs Navigation
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const selectedTab = e.currentTarget.getAttribute("data-tab");
      state.filters.tab = selectedTab;
      chrome.storage.local.set({ activeTab: selectedTab });
      updateActiveTabUI(selectedTab);
      renderList();
    });
  });
  
  // Dashboard Cards
  document.querySelectorAll(".dashboard-card").forEach(card => {
    card.addEventListener("click", (e) => {
      const selectedTab = e.currentTarget.getAttribute("data-tab");
      state.filters.tab = selectedTab;
      chrome.storage.local.set({ activeTab: selectedTab });
      updateActiveTabUI(selectedTab);
      renderList();
    });
  });
  
  // Add Entry Modal Dialog
  const modalUpsert = document.getElementById("modal-upsert");
  document.getElementById("btn-add").addEventListener("click", () => {
    showUpsertModal();
  });
  
  document.getElementById("btn-close-upsert-modal").addEventListener("click", () => {
    modalUpsert.classList.add("hidden");
  });
  document.getElementById("btn-cancel-upsert").addEventListener("click", () => {
    modalUpsert.classList.add("hidden");
  });
  
  // Add Entry Form Storage Type toggle (shows cookie details)
  document.getElementById("input-type").addEventListener("change", (e) => {
    const cookieOptions = document.getElementById("cookie-options");
    if (e.target.value === "cookies") {
      cookieOptions.classList.remove("hidden");
    } else {
      cookieOptions.classList.add("hidden");
    }
  });
  
  // Cookie Session Checkbox (disables expiration input)
  document.getElementById("cookie-session").addEventListener("change", (e) => {
    const expiryInput = document.getElementById("cookie-expiry");
    expiryInput.disabled = e.target.checked;
  });
  
  // Form JSON Validation hint
  document.getElementById("input-value").addEventListener("input", (e) => {
    const hint = document.getElementById("json-lint-hint");
    const val = e.target.value.trim();
    if (!val) {
      hint.textContent = "";
      hint.className = "value-hint";
      return;
    }
    
    try {
      JSON.parse(val);
      hint.textContent = "✓ Valid JSON format";
      hint.className = "value-hint valid";
    } catch (err) {
      if ((val.startsWith("{") && val.endsWith("}")) || (val.startsWith("[") && val.endsWith("]"))) {
        hint.textContent = "✗ Invalid JSON format (will save as plain string)";
        hint.className = "value-hint invalid";
      } else {
        hint.textContent = "Plain text string";
        hint.className = "value-hint";
      }
    }
  });
  
  // Form submission
  document.getElementById("upsert-form").addEventListener("submit", handleUpsertSubmit);
  
  // Clear Modal Dialog
  const modalClear = document.getElementById("modal-clear");
  document.getElementById("btn-clear").addEventListener("click", () => {
    showClearConfirmationModal();
  });
  document.getElementById("btn-close-clear-modal").addEventListener("click", () => {
    modalClear.classList.add("hidden");
  });
  document.getElementById("btn-cancel-clear").addEventListener("click", () => {
    modalClear.classList.add("hidden");
  });
  document.getElementById("btn-confirm-clear").addEventListener("click", handleClearStorage);
  
  // Notification Banner dismiss
  document.getElementById("btn-close-notification").addEventListener("click", () => {
    document.getElementById("notification-banner").classList.add("hidden");
  });
}

// Update Active Tab styles
function updateActiveTabUI(activeTab) {
  document.querySelectorAll(".tab-btn").forEach(btn => {
    if (btn.getAttribute("data-tab") === activeTab) {
      btn.classList.add("active");
    } else {
      btn.classList.remove("active");
    }
  });
  
  document.querySelectorAll(".dashboard-card").forEach(card => {
    if (card.getAttribute("data-tab") === activeTab) {
      card.classList.add("selected-card");
    } else {
      card.classList.remove("selected-card");
    }
  });
}

// Banner Toast Notification Helper
function showBanner(message, isError = false, duration = 3000) {
  const banner = document.getElementById("notification-banner");
  const text = document.getElementById("notification-text");
  
  text.textContent = message;
  banner.className = isError ? "banner error" : "banner";
  banner.classList.remove("hidden");
  
  if (duration > 0) {
    setTimeout(() => {
      banner.classList.add("hidden");
    }, duration);
  }
}

// Main Refresh Function
async function refreshData() {
  const domainEl = document.getElementById("site-domain");
  const faviconEl = document.getElementById("site-favicon");
  
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    
    if (!tab) {
      setRestrictedState("No active tab found.");
      return;
    }
    
    state.activeTabId = tab.id;
    state.activeTabUrl = tab.url;
    
    // Set domain
    if (isRestrictedUrl(tab.url)) {
      domainEl.textContent = "Restricted System Page";
      faviconEl.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3C/svg%3E";
      setRestrictedState("Extension cannot access standard browser configuration or local extension files.");
      return;
    }
    
    const parsedUrl = new URL(tab.url);
    state.activeTabDomain = parsedUrl.hostname;
    domainEl.textContent = parsedUrl.hostname;
    
    // Set favicon
    if (tab.favIconUrl) {
      faviconEl.src = tab.favIconUrl;
    } else {
      faviconEl.src = `https://www.google.com/s2/favicons?domain=${parsedUrl.hostname}&sz=32`;
    }
    
    hideRestrictedState();
    
    // Perform extraction
    const localStorageData = await getLocalStorageData(tab.id);
    const sessionStorageData = await getSessionStorageData(tab.id);
    const cookiesData = await getCookiesData(tab.url);
    
    // Merge results
    state.items = [
      ...localStorageData.map(item => ({ ...item, type: "local" })),
      ...sessionStorageData.map(item => ({ ...item, type: "session" })),
      ...cookiesData.map(item => ({ ...item, type: "cookies" }))
    ];
    
    // Update Stats and Render
    updateDashboardStats();
    renderList();
    
  } catch (error) {
    console.error("Error refreshing data:", error);
    setRestrictedState("An error occurred while inspecting browser storage. Scripting permissions might be restricted.");
  }
}

function setRestrictedState(message) {
  document.getElementById("active-tab-info").style.display = "none";
  document.getElementById("btn-add").disabled = true;
  document.getElementById("btn-clear").disabled = true;
  
  document.querySelector(".filters-section").classList.add("hidden");
  document.querySelector(".dashboard-section").classList.add("hidden");
  document.querySelector(".tabs-nav").classList.add("hidden");
  document.getElementById("storage-list").classList.add("hidden");
  document.getElementById("empty-state").classList.add("hidden");
  
  const restrictedState = document.getElementById("restricted-state");
  document.getElementById("restricted-message").textContent = message;
  restrictedState.classList.remove("hidden");
  
  updateBadges({ all: 0, local: 0, session: 0, cookies: 0 });
}

function hideRestrictedState() {
  document.getElementById("active-tab-info").style.display = "flex";
  document.getElementById("btn-add").disabled = false;
  document.getElementById("btn-clear").disabled = false;
  
  document.querySelector(".filters-section").classList.remove("hidden");
  document.querySelector(".dashboard-section").classList.remove("hidden");
  document.querySelector(".tabs-nav").classList.remove("hidden");
  document.getElementById("storage-list").classList.remove("hidden");
  document.getElementById("restricted-state").classList.add("hidden");
}

// Content script script execution helpers
async function getLocalStorageData(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: () => {
        const items = [];
        try {
          for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            const value = window.localStorage.getItem(key);
            items.push({ key, value });
          }
        } catch (e) {
          console.error("LocalStorage read failed", e);
        }
        return items;
      }
    });
    
    if (results && results[0]) {
      return results[0].result.map(item => ({
        ...item,
        size: getByteSize(item.key) + getByteSize(item.value)
      }));
    }
  } catch (e) {
    console.error("Script execution failed for local storage", e);
  }
  return [];
}

async function getSessionStorageData(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: () => {
        const items = [];
        try {
          for (let i = 0; i < window.sessionStorage.length; i++) {
            const key = window.sessionStorage.key(i);
            const value = window.sessionStorage.getItem(key);
            items.push({ key, value });
          }
        } catch (e) {
          console.error("SessionStorage read failed", e);
        }
        return items;
      }
    });
    
    if (results && results[0]) {
      return results[0].result.map(item => ({
        ...item,
        size: getByteSize(item.key) + getByteSize(item.value)
      }));
    }
  } catch (e) {
    console.error("Script execution failed for session storage", e);
  }
  return [];
}

async function getCookiesData(url) {
  try {
    const cookies = await chrome.cookies.getAll({ url: url });
    return cookies.map(cookie => ({
      key: cookie.name,
      value: cookie.value,
      size: cookie.name.length + cookie.value.length,
      properties: {
        domain: cookie.domain,
        path: cookie.path,
        secure: cookie.secure,
        httpOnly: cookie.httpOnly,
        session: cookie.session,
        expirationDate: cookie.expirationDate,
        sameSite: cookie.sameSite,
        storeId: cookie.storeId
      }
    }));
  } catch (e) {
    console.error("Cookies fetch failed", e);
    return [];
  }
}

// Stats Calculation & Display
function updateDashboardStats() {
  const stats = {
    local: { count: 0, size: 0 },
    session: { count: 0, size: 0 },
    cookies: { count: 0, size: 0 }
  };
  
  state.items.forEach(item => {
    if (stats[item.type]) {
      stats[item.type].count++;
      stats[item.type].size += item.size;
    }
  });
  
  // DOM updates
  document.getElementById("stat-local-count").textContent = `${stats.local.count} items`;
  document.getElementById("stat-local-size").textContent = formatBytes(stats.local.size);
  
  document.getElementById("stat-session-count").textContent = `${stats.session.count} items`;
  document.getElementById("stat-session-size").textContent = formatBytes(stats.session.size);
  
  document.getElementById("stat-cookies-count").textContent = `${stats.cookies.count} items`;
  document.getElementById("stat-cookies-size").textContent = formatBytes(stats.cookies.size);
  
  // Badge counts
  const total = stats.local.count + stats.session.count + stats.cookies.count;
  updateBadges({
    all: total,
    local: stats.local.count,
    session: stats.session.count,
    cookies: stats.cookies.count
  });
  
  // Total overall size
  const totalSize = stats.local.size + stats.session.size + stats.cookies.size;
  document.getElementById("total-overall-size").textContent = formatBytes(totalSize);
}

function updateBadges(counts) {
  document.getElementById("badge-all").textContent = counts.all;
  document.getElementById("badge-local").textContent = counts.local;
  document.getElementById("badge-session").textContent = counts.session;
  document.getElementById("badge-cookies").textContent = counts.cookies;
}

// Render dynamic table list
function renderList() {
  const container = document.getElementById("storage-list");
  const emptyState = document.getElementById("empty-state");
  
  container.innerHTML = "";
  
  // 1. Filter items by storage type
  let filtered = state.items;
  if (state.filters.tab !== "all") {
    filtered = filtered.filter(item => item.type === state.filters.tab);
  }
  
  // 2. Filter items by search query
  if (state.filters.query) {
    const q = state.filters.query;
    filtered = filtered.filter(item => 
      item.key.toLowerCase().includes(q) || 
      item.value.toLowerCase().includes(q)
    );
  }
  
  // 3. Sort items
  const sort = state.filters.sortBy;
  filtered.sort((a, b) => {
    if (sort === "key-asc") {
      return a.key.localeCompare(b.key);
    } else if (sort === "key-desc") {
      return b.key.localeCompare(a.key);
    } else if (sort === "size-desc") {
      return b.size - a.size;
    } else if (sort === "size-asc") {
      return a.size - b.size;
    } else if (sort === "type") {
      // Sort: Local -> Session -> Cookies, then key alphabetically
      if (a.type !== b.type) {
        const order = { local: 1, session: 2, cookies: 3 };
        return order[a.type] - order[b.type];
      }
      return a.key.localeCompare(b.key);
    }
    return 0;
  });
  
  // Toggle empty states
  if (filtered.length === 0) {
    emptyState.classList.remove("hidden");
    container.classList.add("hidden");
    return;
  }
  
  emptyState.classList.add("hidden");
  container.classList.remove("hidden");
  
  // Render each item
  filtered.forEach(item => {
    const itemEl = createStorageItemDOM(item);
    container.appendChild(itemEl);
  });
}

// Highlight text helper
function highlightText(text, query) {
  if (!query) return text;
  const escapedQuery = query.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
  const regex = new RegExp(`(${escapedQuery})`, "gi");
  return text.replace(regex, '<mark class="highlight">$1</mark>');
}

// Create DOM elements for list row
function createStorageItemDOM(item) {
  const itemDiv = document.createElement("div");
  itemDiv.className = "storage-item";
  
  // Header section
  const summaryDiv = document.createElement("div");
  summaryDiv.className = "storage-item-summary";
  
  const typeText = item.type === "local" ? "Local" : item.type === "session" ? "Session" : "Cookie";
  const highlightedKey = highlightText(item.key, state.filters.query);
  const highlightedPreview = highlightText(
    item.value.length > 60 ? item.value.substring(0, 60) + "..." : item.value,
    state.filters.query
  );
  
  summaryDiv.innerHTML = `
    <span class="badge-type ${item.type}">${typeText}</span>
    <div class="item-key-wrapper">
      <span class="item-key">${highlightedKey}</span>
      <span class="item-value-preview">${highlightedPreview}</span>
    </div>
    <span class="item-size">${formatBytes(item.size)}</span>
    <div class="chevron-icon">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="6 9 12 15 18 9"></polyline>
      </svg>
    </div>
  `;
  
  // Details Section (Expanded pane)
  const detailsDiv = document.createElement("div");
  detailsDiv.className = "storage-item-details";
  
  // Determine if it is valid JSON for formatting
  let displayValue = item.value;
  let isJson = false;
  try {
    const parsed = JSON.parse(item.value);
    displayValue = JSON.stringify(parsed, null, 2);
    isJson = true;
  } catch(e) {}
  
  // Details contents structure
  let detailsContentHtml = `
    <div class="detail-label-row">
      <span class="detail-label">${isJson ? 'Formatted JSON Value' : 'Value (Raw String)'}</span>
      <div class="item-details-actions">
        <button class="item-action-btn copy-btn" title="Copy Value">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
        </button>
        <button class="item-action-btn edit-btn" title="Edit Entry">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
            <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
          </svg>
        </button>
        <button class="item-action-btn delete-btn" title="Delete Entry">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
    </div>
    <div class="value-viewer-container">
      <pre class="value-viewer">${escapeHtml(displayValue)}</pre>
    </div>
  `;
  
  // Cookie detailed grid
  if (item.type === "cookies" && item.properties) {
    const props = item.properties;
    const sameSiteText = props.sameSite ? props.sameSite.replace("_", "") : "lax";
    
    let expiryText = "Session";
    if (!props.session && props.expirationDate) {
      expiryText = new Date(props.expirationDate * 1000).toLocaleString();
    }
    
    detailsContentHtml += `
      <div class="cookie-properties-grid">
        <div class="cookie-prop">
          <span class="cookie-prop-name">Domain</span>
          <span class="cookie-prop-value" title="${props.domain}">${props.domain}</span>
        </div>
        <div class="cookie-prop">
          <span class="cookie-prop-name">Path</span>
          <span class="cookie-prop-value" title="${props.path}">${props.path}</span>
        </div>
        <div class="cookie-prop">
          <span class="cookie-prop-name">Expires</span>
          <span class="cookie-prop-value" title="${expiryText}">${expiryText}</span>
        </div>
        <div class="cookie-prop">
          <span class="cookie-prop-name">Attributes</span>
          <span class="cookie-prop-value" style="font-size: 9px;">
            ${props.secure ? '🔒 Secure' : '🔓 Non-Secure'} | 
            ${props.httpOnly ? '⚙️ HttpOnly' : '🌐 JS Accessible'} | 
            SameSite: ${sameSiteText}
          </span>
        </div>
      </div>
    `;
  }
  
  detailsDiv.innerHTML = detailsContentHtml;
  
  itemDiv.appendChild(summaryDiv);
  itemDiv.appendChild(detailsDiv);
  
  // Click Summary toggles expansion
  summaryDiv.addEventListener("click", () => {
    const isExpanded = itemDiv.classList.contains("expanded");
    // Collapse any other expanded rows first for clean visual experience
    document.querySelectorAll(".storage-item.expanded").forEach(row => {
      if (row !== itemDiv) row.classList.remove("expanded");
    });
    
    itemDiv.classList.toggle("expanded", !isExpanded);
  });
  
  // Action: Copy button
  detailsDiv.querySelector(".copy-btn").addEventListener("click", async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(item.value);
      showBanner("Copied value to clipboard!", false);
    } catch (err) {
      showBanner("Failed to copy value.", true);
    }
  });
  
  // Action: Edit button
  detailsDiv.querySelector(".edit-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    showUpsertModal(item);
  });
  
  // Action: Delete button
  detailsDiv.querySelector(".delete-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    handleDelete(item);
  });
  
  return itemDiv;
}

// Modal dialog: Add/Edit
function showUpsertModal(item = null) {
  const modal = document.getElementById("modal-upsert");
  const title = document.getElementById("modal-title");
  
  const editKeyInput = document.getElementById("edit-original-key");
  const editTypeInput = document.getElementById("edit-original-type");
  
  const inputType = document.getElementById("input-type");
  const inputKey = document.getElementById("input-key");
  const inputValue = document.getElementById("input-value");
  
  const cookieOptions = document.getElementById("cookie-options");
  const cookieDomain = document.getElementById("cookie-domain");
  const cookiePath = document.getElementById("cookie-path");
  const cookieExpiry = document.getElementById("cookie-expiry");
  const cookieSession = document.getElementById("cookie-session");
  const cookieSecure = document.getElementById("cookie-secure");
  const cookieHttpOnly = document.getElementById("cookie-httponly");
  const cookieSameSite = document.getElementById("cookie-samesite");
  
  const groupStorageType = document.getElementById("group-storage-type");
  const jsonHint = document.getElementById("json-lint-hint");
  
  jsonHint.textContent = "";
  jsonHint.className = "value-hint";
  
  if (item) {
    // EDIT MODE
    title.textContent = "Edit Storage Entry";
    editKeyInput.value = item.key;
    editTypeInput.value = item.type;
    
    groupStorageType.style.display = "none"; // Hide type selection on edit
    inputType.value = item.type;
    inputKey.value = item.key;
    inputKey.disabled = true; // Key cannot be edited (to change key, recreate it)
    inputValue.value = item.value;
    
    // Set cookie fields
    if (item.type === "cookies" && item.properties) {
      cookieOptions.classList.remove("hidden");
      const props = item.properties;
      cookieDomain.value = props.domain || "";
      cookieDomain.disabled = true; // Cannot edit domain of existing cookie directly
      cookiePath.value = props.path || "/";
      cookiePath.disabled = true; // Cannot edit path of existing cookie directly
      
      cookieSession.checked = props.session;
      cookieExpiry.disabled = props.session;
      if (!props.session && props.expirationDate) {
        // Convert Unix timestamp to local datetime-local format
        const expDate = new Date(props.expirationDate * 1000);
        // Offset time calculation for datetime-local value
        const tzoffset = expDate.getTimezoneOffset() * 60000;
        const localISOTime = (new Date(expDate - tzoffset)).toISOString().slice(0, 16);
        cookieExpiry.value = localISOTime;
      } else {
        cookieExpiry.value = "";
      }
      
      cookieSecure.checked = props.secure;
      cookieHttpOnly.checked = props.httpOnly;
      cookieSameSite.value = props.sameSite || "lax";
    } else {
      cookieOptions.classList.add("hidden");
    }
  } else {
    // ADD MODE
    title.textContent = "Add Storage Entry";
    editKeyInput.value = "";
    editTypeInput.value = "";
    
    groupStorageType.style.display = "flex";
    inputType.value = state.filters.tab !== "all" ? state.filters.tab : "local";
    inputKey.value = "";
    inputKey.disabled = false;
    inputValue.value = "";
    
    // Reset cookie fields
    cookieOptions.classList.add("hidden");
    if (inputType.value === "cookies") {
      cookieOptions.classList.remove("hidden");
    }
    
    cookieDomain.value = "";
    cookieDomain.disabled = false;
    cookiePath.value = "/";
    cookiePath.disabled = false;
    cookieSession.checked = true;
    cookieExpiry.disabled = true;
    cookieExpiry.value = "";
    cookieSecure.checked = state.activeTabUrl.startsWith("https");
    cookieHttpOnly.checked = false;
    cookieSameSite.value = "lax";
  }
  
  // Trigger text input lint check if editing
  if (item) {
    inputValue.dispatchEvent(new Event("input"));
  }
  
  modal.classList.remove("hidden");
}

// Add/Edit Submit Handler
async function handleUpsertSubmit(e) {
  e.preventDefault();
  
  const modal = document.getElementById("modal-upsert");
  const editOriginalKey = document.getElementById("edit-original-key").value;
  const editOriginalType = document.getElementById("edit-original-type").value;
  
  const type = document.getElementById("input-type").value;
  const key = document.getElementById("input-key").value.trim();
  const value = document.getElementById("input-value").value;
  
  if (!key) {
    showBanner("Key/Name is required.", true);
    return;
  }
  
  const isEdit = !!editOriginalKey;
  
  try {
    if (type === "local" || type === "session") {
      const storageName = type === "local" ? "localStorage" : "sessionStorage";
      
      // Inject script to set item
      await chrome.scripting.executeScript({
        target: { tabId: state.activeTabId },
        args: [storageName, key, value],
        func: (storageName, key, value) => {
          window[storageName].setItem(key, value);
        }
      });
      
    } else if (type === "cookies") {
      const session = document.getElementById("cookie-session").checked;
      const expiryVal = document.getElementById("cookie-expiry").value;
      const domainVal = document.getElementById("cookie-domain").value.trim();
      const pathVal = document.getElementById("cookie-path").value.trim() || "/";
      const secureVal = document.getElementById("cookie-secure").checked;
      const httpOnlyVal = document.getElementById("cookie-httponly").checked;
      const sameSiteVal = document.getElementById("cookie-samesite").value;
      
      const cookieDetails = {
        url: state.activeTabUrl,
        name: key,
        value: value,
        path: pathVal,
        secure: secureVal,
        httpOnly: httpOnlyVal
      };
      
      // Set expiration only if not session cookie
      if (!session && expiryVal) {
        cookieDetails.expirationDate = Math.floor(new Date(expiryVal).getTime() / 1000);
      }
      
      // Domain (optional)
      if (domainVal) {
        cookieDetails.domain = domainVal;
      }
      
      // SameSite parameter
      if (sameSiteVal !== "no_restriction") {
        cookieDetails.sameSite = sameSiteVal;
      }
      
      await chrome.cookies.set(cookieDetails);
    }
    
    modal.classList.add("hidden");
    showBanner(isEdit ? "Entry updated successfully" : "Entry added successfully", false);
    await refreshData();
    
  } catch (error) {
    console.error("Save failed:", error);
    showBanner(`Save failed: ${error.message}`, true);
  }
}

// Single Item Deletion
async function handleDelete(item) {
  try {
    if (item.type === "local" || item.type === "session") {
      const storageName = item.type === "local" ? "localStorage" : "sessionStorage";
      
      await chrome.scripting.executeScript({
        target: { tabId: state.activeTabId },
        args: [storageName, item.key],
        func: (storageName, key) => {
          window[storageName].removeItem(key);
        }
      });
    } else if (item.type === "cookies") {
      await chrome.cookies.remove({
        url: state.activeTabUrl,
        name: item.key,
        storeId: item.properties.storeId
      });
    }
    
    showBanner(`Deleted ${item.key}`, false);
    await refreshData();
  } catch (error) {
    console.error("Delete failed:", error);
    showBanner(`Delete failed: ${error.message}`, true);
  }
}

// Clear Storage Modal display
function showClearConfirmationModal() {
  const modal = document.getElementById("modal-clear");
  const targetLabel = document.getElementById("clear-target-name");
  
  const typeMap = {
    all: "ALL storage types (local storage, session storage, and cookies)",
    local: "local storage",
    session: "session storage",
    cookies: "cookies"
  };
  
  targetLabel.textContent = typeMap[state.filters.tab];
  modal.classList.remove("hidden");
}

// Clear Storage Execution
async function handleClearStorage() {
  const modal = document.getElementById("modal-clear");
  const tab = state.filters.tab;
  
  modal.classList.add("hidden");
  
  try {
    if (tab === "all" || tab === "local") {
      await chrome.scripting.executeScript({
        target: { tabId: state.activeTabId },
        func: () => { window.localStorage.clear(); }
      });
    }
    
    if (tab === "all" || tab === "session") {
      await chrome.scripting.executeScript({
        target: { tabId: state.activeTabId },
        func: () => { window.sessionStorage.clear(); }
      });
    }
    
    if (tab === "all" || tab === "cookies") {
      // Find all cookies for current page and delete them
      const cookies = await chrome.cookies.getAll({ url: state.activeTabUrl });
      const deletions = cookies.map(c => 
        chrome.cookies.remove({
          url: state.activeTabUrl,
          name: c.name,
          storeId: c.storeId
        })
      );
      await Promise.all(deletions);
    }
    
    const clearedNames = tab === "all" ? "All storage" : `${tab === "local" ? "Local storage" : tab === "session" ? "Session storage" : "Cookies"} data`;
    showBanner(`${clearedNames} cleared successfully!`, false);
    await refreshData();
    
  } catch (error) {
    console.error("Clear storage failed:", error);
    showBanner(`Clear storage failed: ${error.message}`, true);
  }
}

// Helper: Escape HTML to prevent injection
function escapeHtml(unsafe) {
  return (unsafe || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
