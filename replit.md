# CYBER BOT - Facebook Messenger Bot

## Overview
This is an Islamic-themed Facebook Messenger bot built with Node.js. It's a feature-rich chatbot with 269 command modules and 10 event modules, designed to interact with Facebook Messenger users.

**Bot Name**: 𝐂𝐘𝐁𝐄𝐑 ☢️_𖣘 -𝐁𝐎𝐓 ⚠️  
**Version**: 5.0.0  
**Dashboard**: Web-based control panel at port 5000  
**Main Entry**: server.js (Dashboard & API Server)

## Project Structure
```
.
├── server.js              # Dashboard & API server (port 5000)
├── Ullash.js              # Original bot launcher
├── Cyber.js               # Core bot logic (obfuscated)
├── config.json            # Bot configuration & settings
├── appstate.json          # Facebook session authentication
├── admin-credentials.json # Dashboard login credentials
├── package.json           # Node.js dependencies
├── public/
│   └── dashboard.html     # Web-based control panel
├── Script/
│   ├── commands/          # 269+ command modules
│   └── events/            # 10 event modules (join, leave, etc.)
├── includes/
│   ├── controllers/       # Business logic controllers
│   ├── database/          # SQLite database models
│   └── handle/            # Command & event handlers
├── languages/             # Language files (bn, en, vi)
└── utils/                 # Utility functions & logging
```

## Technology Stack
- **Runtime**: Node.js (v20.18.1+)
- **Framework**: Express.js (web server on port 8080)
- **Facebook API**: cyber-fca, unofficial-fb-chat-api
- **Database**: SQLite (Sequelize ORM)
- **Canvas**: For image generation/manipulation
- **Other**: axios, cheerio, moment-timezone, etc.

## How It Works
1. **server.js** starts the Dashboard web server on port 5000
2. The dashboard provides a secure web interface to control and monitor the bot
3. You can start/stop/restart **Cyber.js** (the bot) through the dashboard
4. **Cyber.js** loads all command and event modules from the `Script/` directory
5. The bot authenticates to Facebook using credentials from `appstate.json` or email/password
6. It listens for messages and events, responding based on installed modules

## 🌐 Web Dashboard
Access the control panel at port 5000. Features include:
- **📊 Real-time Statistics**: View bot status, user count, thread count
- **🎮 Bot Control**: Start, stop, and restart the bot
  - **📟 Live Console**: Real-time bot logs display showing:
    - Startup messages and initialization
    - Appstate status and authentication requests
    - OTP/2FA code prompts
    - Error messages and warnings
    - All bot output in real-time (updates every second)
- **⚙️ Settings Management**: Edit config.json through the web interface
- **👤 Facebook Login**: Configure Facebook credentials (email/password or appstate)
- **🔑 API Keys Management**: View and manage all API keys securely
- **📝 Command Management**: Full CRUD operations for bot commands
  - List all commands with detailed information:
    - Command name and description
    - Usage instructions and examples
    - Category and cooldown period
    - File size and last modified date
  - Create new commands with code editor
  - Edit existing commands in real-time
  - Delete commands safely
  - Enable/disable commands (persists to config.json)
  - Search and filter commands
- **🔒 Security**: 
  - Password-protected dashboard with changeable credentials
  - JWT-based authentication with 24-hour token expiration
  - Path traversal protection for all file operations
  - Strict filename validation

### Default Login
- Username: `admin`
- Password: `admin123`
- **⚠️ Change this immediately after first login!**

## Configuration
### config.json
- `language`: Bot language (en, bn, vi)
- `PREFIX`: Command prefix (default: `/`)
- `BOTNAME`: Display name
- `ADMINBOT`: Array of admin Facebook user IDs
- `EMAIL`, `PASSWORD`, `OTPKEY`: Facebook login credentials (can use appstate instead)
- `APPSTATEPATH`: Path to Facebook session file
- Module-specific configurations (API keys, cooldowns, etc.)

## Commands & Modules
The bot has 269 command modules covering:
- Islamic content (namaz, salam, sura, etc.)
- Media (music, video, sing, youtube)
- Social (chat, match, pair)
- Fun (games, memes, random images)
- Admin (ban, kick, settings)
- Utility (translate, weather, search)

## Events
10 event modules handle:
- User join/leave notifications
- Auto-messages
- Anti-spam/anti-join/anti-out protection
- Auto name setting
- Admin updates

## Current Status (October 25, 2025)
✅ Successfully imported from GitHub  
✅ Dependencies installed (867 packages)  
✅ Bot running and operational  
✅ 269 command modules loaded  
✅ 10 event modules loaded  
✅ Express server running on port 8080  
✅ Facebook authentication active (using appstate.json)

## Known Issues
- Some modules don't support English language (showing warnings)
- Some canvas-dependent modules failed to install (phub, rip, student, etc.) due to missing system dependencies
- Security vulnerabilities in dependencies (46 total: 7 low, 11 moderate, 24 high, 4 critical)

## Running the Bot
The bot runs automatically via the workflow:
```bash
node Ullash.js
```

This starts:
1. Express web server on port 8080
2. Bot child process (Cyber.js)
3. Automatic module loading
4. Facebook Messenger connection

## Database
- **Type**: SQLite
- **File**: includes/data.sqlite
- **Tables**: currencies, threads, users
- **Auto-create**: Enabled in config.json

## Authentication
The bot uses `appstate.json` for Facebook authentication. This file contains Facebook session cookies and should be kept secure.

## Recent Changes
- **2025-11-07 (Update 2)**: Live Console & Enhanced Command Information
  - **🆕 Live Console Feature**:
    - Real-time bot logs display in dashboard
    - Shows stdout/stderr from bot process
    - Highlights important messages (appstate, OTP, errors)
    - Auto-scrolls to latest logs
    - Updates every second while bot is running
    - Clear logs functionality
  - **🆕 Enhanced Command Display**:
    - Shows command description (what it does)
    - Displays usage instructions (how to use)
    - Shows command category and cooldown period
    - Better visual organization with color-coded information
    - Wider cards for better readability

- **2025-11-07 (Update 1)**: Enhanced Dashboard with Command Management
  - Added full command management system (Create, Read, Update, Delete, Toggle)
  - Implemented secure file validation to prevent path traversal attacks
  - Added enable/disable command functionality with config.json persistence
  - Integrated code editor for command creation and editing
  - Added Arabic RTL support throughout the dashboard
  - Implemented JWT-based authentication for all API endpoints
  
- **2025-10-25**: Initial setup in Replit environment
  - Installed all Node.js dependencies
  - Configured workflow to run bot automatically
  - Bot successfully connected and loaded all modules

## Notes
- This is a console application (no frontend UI)
- The Express server serves a simple HTML page at the root URL
- Bot operates entirely through Facebook Messenger
- Language is set to English but many modules show language support warnings
