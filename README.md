# Browser Storage Explorer

A powerful, sleek, and feature-rich Manifest V3 browser extension that allows developers and power users to explore, search, and manage all client-side storage (`localStorage`, `sessionStorage`, and `cookies`) of any website. 

Built with premium glassmorphic UI aesthetics, full CRUD capabilities, real-time JSON validation, and advanced sorting/searching functionality.

---

## Key Features

- **📊 Comprehensive Stats Dashboard**: View item counts and total sizes in bytes/KB/MB for Local Storage, Session Storage, and Cookies instantly.
- **📁 Organized Tabbed View**: Cleanly navigate between consolidated storage lists or filter by specific storage types.
- **🔍 Real-Time Search & Highlight**: Search keys and values instantly with dynamic, case-insensitive keyword highlighting.
- **⚡ Advanced Sorting**: Sort by Key (A-Z/Z-A), Size (Largest/Smallest), or Group by Storage Type.
- **✏️ Complete CRUD Operations**:
  - **Add Entries**: Input new keys and values. Full cookie control (Domain, Path, Secure, HttpOnly, SameSite, and custom expiration dates).
  - **Edit Entries**: Change existing storage values instantly.
  - **Delete Entries**: Easily remove individual records.
  - **Clear Storage**: Wipe target storage databases with secure confirmation prompts.
- **💎 Interactive Detail Panels**:
  - **JSON Prettifier & Validator**: Prettify and format valid JSON entries with syntax indentation. Form inputs validate JSON structures in real-time.
  - **Direct Copy**: Single-button clipboard copy action.
  - **Cookie Inspector**: View detailed cookie attributes (Domain, Path, Expiry, Security).
- **🌙 Theme Caching**: Seamless dark/light theme switching with preferences persisted via `chrome.storage.local`.
- **🛡️ Secure Context Checks**: Gracefully handles browser restriction settings on secure system pages (e.g. `chrome://` settings).

---

## File Structure

```
Browser Storage Explorer/
├── manifest.json              # Extension configurations & permissions
├── .gitignore                 # Excluded directories and file guidelines
├── README.md                  # Project overview and usage guidelines
├── src/
│   ├── background/
│   │   └── background.js      # Service worker initialization logger
│   ├── icons/
│   │   ├── icon16.png         # Extension icons generated at various dimensions
│   │   ├── icon48.png
│   │   └── icon128.png
│   └── popup/
│       ├── popup.html         # semantic UI structure & modal layout templates
│       ├── popup.css          # Glassmorphic style theme configurations
│       └── popup.js           # Core script logic, storage queries, and CRUD executions
└── scripts/
    └── generate_icons.py      # Automation script using Pillow to generate PNG assets
```

---

## Installation & Setup

To load this extension locally in Google Chrome:

1. Clone or download this repository.
2. Open **Google Chrome** and navigate to `chrome://extensions/`.
3. In the top-right corner of the page, toggle the **"Developer mode"** switch to **ON**.
4. In the top-left corner, click the **"Load unpacked"** button.
5. Choose the directory: `/Users/shubhverma/vscode/Browser Storage Explorer`.
6. Pin the **Storage Explorer** icon to your browser toolbar.
7. Open any website (e.g. [Google](https://google.com) or [GitHub](https://github.com)) and click the extension icon to begin inspecting browser storage!

---

## Technologies Used

- **HTML5 & Vanilla JavaScript**: Core logic structure, active scripting, and Chrome APIs.
- **CSS3 custom properties**: Clean layouts, HSL dark/light modes, animations, and transitions.
- **Chrome APIs**: 
  - `chrome.scripting` - Inserts context readers for target site local/session databases.
  - `chrome.cookies` - Manages browser cookies.
  - `chrome.storage` - Caches user extension preferences locally.
- **Python (Pillow)**: For custom extension icon graphics generation.
