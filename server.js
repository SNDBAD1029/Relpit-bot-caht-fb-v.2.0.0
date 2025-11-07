const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs-extra');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const app = express();
const PORT = 5000;

app.use(bodyParser.json({limit: '50mb'}));
app.use(bodyParser.urlencoded({extended: true, limit: '50mb'}));
app.use(express.static('public'));

let botProcess = null;
let botLogs = [];
const MAX_LOG_LINES = 500;

const CONFIG_PATH = path.join(__dirname, 'config.json');
const APPSTATE_PATH = path.join(__dirname, 'appstate.json');
const ADMIN_CREDENTIALS_PATH = path.join(__dirname, 'admin-credentials.json');
const DATABASE_PATH = path.join(__dirname, 'includes', 'data.sqlite');

const activeSessions = new Map();
const SESSION_TIMEOUT = 24 * 60 * 60 * 1000;
const COMMANDS_DIR = path.join(__dirname, 'Script', 'commands');

function hashPassword(password) {
    return crypto.createHash('sha256').update(password).digest('hex');
}

function addBotLog(message) {
    const timestamp = new Date().toLocaleString('ar-EG', { 
        timeZone: 'Africa/Cairo',
        hour12: false 
    });
    const logEntry = `[${timestamp}] ${message}`;
    botLogs.push(logEntry);
    
    if (botLogs.length > MAX_LOG_LINES) {
        botLogs = botLogs.slice(-MAX_LOG_LINES);
    }
}

function clearBotLogs() {
    botLogs = [];
}

function validateCommandFilename(filename) {
    if (!filename || typeof filename !== 'string') {
        return { valid: false, error: 'اسم الملف غير صالح' };
    }
    
    if (!filename.endsWith('.js')) {
        return { valid: false, error: 'يجب أن يكون الملف بصيغة .js' };
    }
    
    if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
        return { valid: false, error: 'اسم الملف يحتوي على أحرف غير مسموح بها' };
    }
    
    const basename = path.basename(filename);
    if (basename !== filename) {
        return { valid: false, error: 'اسم الملف غير صالح' };
    }
    
    const fullPath = path.join(COMMANDS_DIR, filename);
    const resolvedPath = path.resolve(fullPath);
    const resolvedCommandsDir = path.resolve(COMMANDS_DIR);
    
    if (!resolvedPath.startsWith(resolvedCommandsDir + path.sep)) {
        return { valid: false, error: 'محاولة الوصول إلى مسار غير مصرح به' };
    }
    
    return { valid: true, path: fullPath };
}

function initAdminCredentials() {
    if (!fs.existsSync(ADMIN_CREDENTIALS_PATH)) {
        const defaultPassword = 'admin123';
        fs.writeFileSync(ADMIN_CREDENTIALS_PATH, JSON.stringify({
            username: 'admin',
            password: hashPassword(defaultPassword)
        }, null, 2));
    }
}

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ success: false, message: 'غير مصرح - يلزم تسجيل الدخول' });
    }

    const session = activeSessions.get(token);
    
    if (!session) {
        return res.status(401).json({ success: false, message: 'جلسة غير صالحة - يرجى تسجيل الدخول مرة أخرى' });
    }

    if (Date.now() > session.expiresAt) {
        activeSessions.delete(token);
        return res.status(401).json({ success: false, message: 'انتهت صلاحية الجلسة - يرجى تسجيل الدخول مرة أخرى' });
    }

    session.expiresAt = Date.now() + SESSION_TIMEOUT;
    req.user = session.user;
    next();
}

initAdminCredentials();

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    
    try {
        const credentials = JSON.parse(fs.readFileSync(ADMIN_CREDENTIALS_PATH, 'utf8'));
        const hashedPassword = hashPassword(password);
        
        if (username === credentials.username && hashedPassword === credentials.password) {
            const token = crypto.randomBytes(32).toString('hex');
            
            activeSessions.set(token, {
                user: username,
                createdAt: Date.now(),
                expiresAt: Date.now() + SESSION_TIMEOUT
            });
            
            res.json({ success: true, token });
        } else {
            res.status(401).json({ success: false, message: 'بيانات الدخول غير صحيحة' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.post('/api/logout', authenticateToken, (req, res) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (token) {
        activeSessions.delete(token);
    }
    
    res.json({ success: true, message: 'تم تسجيل الخروج بنجاح' });
});

app.post('/api/change-password', authenticateToken, (req, res) => {
    const { oldPassword, newPassword } = req.body;
    
    try {
        const credentials = JSON.parse(fs.readFileSync(ADMIN_CREDENTIALS_PATH, 'utf8'));
        const hashedOldPassword = hashPassword(oldPassword);
        
        if (hashedOldPassword === credentials.password) {
            credentials.password = hashPassword(newPassword);
            fs.writeFileSync(ADMIN_CREDENTIALS_PATH, JSON.stringify(credentials, null, 2));
            res.json({ success: true, message: 'تم تغيير كلمة المرور بنجاح' });
        } else {
            res.status(401).json({ success: false, message: 'كلمة المرور القديمة غير صحيحة' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/config', authenticateToken, (req, res) => {
    try {
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
        res.json({ success: true, config });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.post('/api/config', authenticateToken, (req, res) => {
    try {
        const newConfig = req.body.config;
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(newConfig, null, 4));
        res.json({ success: true, message: 'تم حفظ الإعدادات بنجاح' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/appstate', authenticateToken, (req, res) => {
    try {
        if (fs.existsSync(APPSTATE_PATH)) {
            const appstate = JSON.parse(fs.readFileSync(APPSTATE_PATH, 'utf8'));
            res.json({ success: true, hasAppstate: true, cookiesCount: appstate.length });
        } else {
            res.json({ success: true, hasAppstate: false });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.post('/api/appstate', authenticateToken, (req, res) => {
    try {
        const { appstate } = req.body;
        const parsedAppstate = typeof appstate === 'string' ? JSON.parse(appstate) : appstate;
        fs.writeFileSync(APPSTATE_PATH, JSON.stringify(parsedAppstate, null, 4));
        res.json({ success: true, message: 'تم حفظ Appstate بنجاح' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.post('/api/facebook-login', authenticateToken, async (req, res) => {
    try {
        const { email, password, otpKey } = req.body;
        
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
        config.EMAIL = email || '';
        config.PASSWORD = password || '';
        config.OTPKEY = otpKey || '';
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 4));
        
        res.json({ 
            success: true, 
            message: 'تم حفظ بيانات تسجيل الدخول. سيتم استخدامها عند إعادة تشغيل البوت'
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/bot-status', authenticateToken, (req, res) => {
    try {
        const isRunning = botProcess !== null && !botProcess.killed;
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
        const hasAppstate = fs.existsSync(APPSTATE_PATH);
        
        res.json({ 
            success: true,
            status: {
                running: isRunning,
                botName: config.BOTNAME,
                prefix: config.PREFIX,
                hasAppstate,
                hasCredentials: !!(config.EMAIL && config.PASSWORD)
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/bot-logs', authenticateToken, (req, res) => {
    try {
        const lastLogIndex = parseInt(req.query.lastIndex) || 0;
        const newLogs = botLogs.slice(lastLogIndex);
        
        res.json({ 
            success: true,
            logs: newLogs,
            totalLogs: botLogs.length
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.post('/api/bot-logs/clear', authenticateToken, (req, res) => {
    try {
        clearBotLogs();
        res.json({ success: true, message: 'تم مسح السجلات' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.post('/api/bot-control', authenticateToken, (req, res) => {
    const { action } = req.body;
    
    try {
        if (action === 'start') {
            if (botProcess && !botProcess.killed) {
                res.json({ success: false, message: 'البوت يعمل بالفعل' });
                return;
            }
            
            clearBotLogs();
            addBotLog('🚀 بدء تشغيل البوت...');
            
            botProcess = spawn('node', ['--trace-warnings', '--async-stack-traces', 'Cyber.js'], {
                cwd: __dirname,
                shell: true
            });
            
            botProcess.stdout.on('data', (data) => {
                const message = data.toString().trim();
                if (message) {
                    addBotLog(message);
                    console.log(message);
                }
            });
            
            botProcess.stderr.on('data', (data) => {
                const message = data.toString().trim();
                if (message) {
                    addBotLog(`⚠️ ${message}`);
                    console.error(message);
                }
            });
            
            botProcess.on('close', (code) => {
                const message = `Bot process exited with code ${code}`;
                addBotLog(`❌ ${message}`);
                console.log(message);
                botProcess = null;
            });
            
            botProcess.on('error', (error) => {
                addBotLog(`❌ خطأ: ${error.message}`);
                console.error('Bot process error:', error);
            });
            
            res.json({ success: true, message: 'تم تشغيل البوت' });
            
        } else if (action === 'stop') {
            if (!botProcess || botProcess.killed) {
                res.json({ success: false, message: 'البوت متوقف بالفعل' });
                return;
            }
            
            addBotLog('⏹️ إيقاف البوت...');
            botProcess.kill();
            botProcess = null;
            res.json({ success: true, message: 'تم إيقاف البوت' });
            
        } else if (action === 'restart') {
            addBotLog('🔄 إعادة تشغيل البوت...');
            
            if (botProcess && !botProcess.killed) {
                botProcess.kill();
            }
            
            setTimeout(() => {
                clearBotLogs();
                addBotLog('🚀 بدء تشغيل البوت...');
                
                botProcess = spawn('node', ['--trace-warnings', '--async-stack-traces', 'Cyber.js'], {
                    cwd: __dirname,
                    shell: true
                });
                
                botProcess.stdout.on('data', (data) => {
                    const message = data.toString().trim();
                    if (message) {
                        addBotLog(message);
                        console.log(message);
                    }
                });
                
                botProcess.stderr.on('data', (data) => {
                    const message = data.toString().trim();
                    if (message) {
                        addBotLog(`⚠️ ${message}`);
                        console.error(message);
                    }
                });
                
                botProcess.on('close', (code) => {
                    const message = `Bot process exited with code ${code}`;
                    addBotLog(`❌ ${message}`);
                    console.log(message);
                    botProcess = null;
                });
                
                botProcess.on('error', (error) => {
                    addBotLog(`❌ خطأ: ${error.message}`);
                    console.error('Bot process error:', error);
                });
            }, 1000);
            
            res.json({ success: true, message: 'تم إعادة تشغيل البوت' });
        } else {
            res.status(400).json({ success: false, message: 'إجراء غير صالح' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/statistics', authenticateToken, async (req, res) => {
    try {
        const stats = {
            totalCommands: 0,
            totalEvents: 0,
            enabledCommands: 0,
            disabledCommands: 0,
            totalUsers: 0,
            totalThreads: 0
        };
        
        const commandsDir = path.join(__dirname, 'Script', 'commands');
        const eventsDir = path.join(__dirname, 'Script', 'events');
        
        if (fs.existsSync(commandsDir)) {
            const commands = fs.readdirSync(commandsDir).filter(file => file.endsWith('.js'));
            stats.totalCommands = commands.length;
        }
        
        if (fs.existsSync(eventsDir)) {
            const events = fs.readdirSync(eventsDir).filter(file => file.endsWith('.js'));
            stats.totalEvents = events.length;
        }
        
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
        stats.disabledCommands = (config.commandDisabled || []).length;
        stats.enabledCommands = stats.totalCommands - stats.disabledCommands;
        
        if (fs.existsSync(DATABASE_PATH)) {
            const sqlite3 = require('sqlite3').verbose();
            const db = new sqlite3.Database(DATABASE_PATH);
            
            await new Promise((resolve) => {
                db.get('SELECT COUNT(*) as count FROM Users', (err, row) => {
                    if (!err && row) stats.totalUsers = row.count;
                    resolve();
                });
            });
            
            await new Promise((resolve) => {
                db.get('SELECT COUNT(*) as count FROM Threads', (err, row) => {
                    if (!err && row) stats.totalThreads = row.count;
                    resolve();
                });
            });
            
            db.close();
        }
        
        res.json({ success: true, statistics: stats });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/commands', authenticateToken, (req, res) => {
    try {
        const commandsDir = path.join(__dirname, 'Script', 'commands');
        const commands = [];
        
        if (fs.existsSync(commandsDir)) {
            const files = fs.readdirSync(commandsDir).filter(file => file.endsWith('.js'));
            const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
            const disabledCommands = config.commandDisabled || [];
            
            files.forEach(file => {
                const filePath = path.join(commandsDir, file);
                const stats = fs.statSync(filePath);
                
                let commandInfo = {
                    name: 'غير متوفر',
                    description: 'لا يوجد وصف',
                    usages: 'لا يوجد',
                    category: 'عام',
                    cooldowns: 5
                };
                
                try {
                    const content = fs.readFileSync(filePath, 'utf8');
                    const configMatch = content.match(/module\.exports\.config\s*=\s*{([^}]+)}/s);
                    
                    if (configMatch) {
                        const configStr = configMatch[1];
                        
                        const nameMatch = configStr.match(/name\s*:\s*["']([^"']+)["']/);
                        if (nameMatch) commandInfo.name = nameMatch[1];
                        
                        const descMatch = configStr.match(/description\s*:\s*["']([^"']+)["']/);
                        if (descMatch) commandInfo.description = descMatch[1];
                        
                        const usagesMatch = configStr.match(/usages\s*:\s*["']([^"']+)["']/);
                        if (usagesMatch) commandInfo.usages = usagesMatch[1];
                        
                        const categoryMatch = configStr.match(/commandCategory\s*:\s*["']([^"']+)["']/);
                        if (categoryMatch) commandInfo.category = categoryMatch[1];
                        
                        const cooldownMatch = configStr.match(/cooldowns\s*:\s*(\d+)/);
                        if (cooldownMatch) commandInfo.cooldowns = parseInt(cooldownMatch[1]);
                    }
                } catch (parseError) {
                    console.error(`Error parsing command ${file}:`, parseError.message);
                }
                
                commands.push({
                    filename: file,
                    name: commandInfo.name,
                    description: commandInfo.description,
                    usages: commandInfo.usages,
                    category: commandInfo.category,
                    cooldowns: commandInfo.cooldowns,
                    enabled: !disabledCommands.includes(file),
                    size: stats.size,
                    modified: stats.mtime
                });
            });
        }
        
        res.json({ success: true, commands });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/command/:filename', authenticateToken, (req, res) => {
    try {
        const validation = validateCommandFilename(req.params.filename);
        if (!validation.valid) {
            return res.status(400).json({ success: false, message: validation.error });
        }
        
        if (!fs.existsSync(validation.path)) {
            return res.status(404).json({ success: false, message: 'الأمر غير موجود' });
        }
        
        const content = fs.readFileSync(validation.path, 'utf8');
        res.json({ success: true, content, filename: req.params.filename });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.post('/api/command', authenticateToken, (req, res) => {
    try {
        const { filename, content } = req.body;
        
        if (!content) {
            return res.status(400).json({ success: false, message: 'المحتوى مطلوب' });
        }
        
        const validation = validateCommandFilename(filename);
        if (!validation.valid) {
            return res.status(400).json({ success: false, message: validation.error });
        }
        
        if (fs.existsSync(validation.path)) {
            return res.status(400).json({ success: false, message: 'الأمر موجود بالفعل - استخدم التعديل بدلاً من ذلك' });
        }
        
        fs.writeFileSync(validation.path, content, 'utf8');
        res.json({ success: true, message: 'تم إضافة الأمر بنجاح' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.put('/api/command/:filename', authenticateToken, (req, res) => {
    try {
        const { content } = req.body;
        
        if (!content) {
            return res.status(400).json({ success: false, message: 'المحتوى مطلوب' });
        }
        
        const validation = validateCommandFilename(req.params.filename);
        if (!validation.valid) {
            return res.status(400).json({ success: false, message: validation.error });
        }
        
        if (!fs.existsSync(validation.path)) {
            return res.status(404).json({ success: false, message: 'الأمر غير موجود' });
        }
        
        fs.writeFileSync(validation.path, content, 'utf8');
        res.json({ success: true, message: 'تم تعديل الأمر بنجاح' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.delete('/api/command/:filename', authenticateToken, (req, res) => {
    try {
        const validation = validateCommandFilename(req.params.filename);
        if (!validation.valid) {
            return res.status(400).json({ success: false, message: validation.error });
        }
        
        if (!fs.existsSync(validation.path)) {
            return res.status(404).json({ success: false, message: 'الأمر غير موجود' });
        }
        
        fs.unlinkSync(validation.path);
        res.json({ success: true, message: 'تم حذف الأمر بنجاح' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.post('/api/command/:filename/toggle', authenticateToken, (req, res) => {
    try {
        const validation = validateCommandFilename(req.params.filename);
        if (!validation.valid) {
            return res.status(400).json({ success: false, message: validation.error });
        }
        
        if (!fs.existsSync(validation.path)) {
            return res.status(404).json({ success: false, message: 'الأمر غير موجود' });
        }
        
        const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
        if (!config.commandDisabled) {
            config.commandDisabled = [];
        }
        
        const filename = req.params.filename;
        const index = config.commandDisabled.indexOf(filename);
        
        if (index > -1) {
            config.commandDisabled.splice(index, 1);
            fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 4));
            res.json({ success: true, message: 'تم تفعيل الأمر', enabled: true });
        } else {
            config.commandDisabled.push(filename);
            fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 4));
            res.json({ success: true, message: 'تم تعطيل الأمر', enabled: false });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

setInterval(() => {
    const now = Date.now();
    for (const [token, session] of activeSessions.entries()) {
        if (now > session.expiresAt) {
            activeSessions.delete(token);
        }
    }
}, 60 * 60 * 1000);

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dashboard server running on port ${PORT}`);
    console.log(`Access at: http://0.0.0.0:${PORT}`);
});

process.on('SIGTERM', () => {
    if (botProcess && !botProcess.killed) {
        botProcess.kill();
    }
    process.exit(0);
});
