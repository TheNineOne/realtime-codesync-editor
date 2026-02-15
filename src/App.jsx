import React, { useState, useEffect, useRef } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { io } from 'socket.io-client';
import { Helmet, HelmetProvider } from 'react-helmet-async';
import CodeEditor from './components/Editor';
import './styles.css';

// Socket Connection (Deploy Ready)
// In PROD (Heroku), use empty string for relative path (same origin)
// In DEV, use localhost:3001
const API_BASE = import.meta.env.PROD ? '' : 'http://localhost:3001';
const socket = io(API_BASE);

const LANGUAGES = {
    javascript: { name: 'JavaScript', snippet: `// minimalism.js\nfunction initiate(system) {\n  console.log("System Ready: " + system);\n}\n\ninitiate("CodeSync");\n` },
    python: { name: 'Python', snippet: `# minimalism.py\ndef initiate(system):\n    print(f"System Ready: {system}")\n\ninitiate("CodeSync")\n` },
    java: { name: 'Java', snippet: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("System Ready: CodeSync");\n    }\n}\n` },
    cpp: { name: 'C++', snippet: `#include <iostream>\n\nint main() {\n    std::cout << "System Ready: CodeSync" << std::endl;\n    return 0;\n}\n` }
};

function App() {
    // Global Mouse
    useEffect(() => {
        const handleMouseMove = (e) => {
            const x = e.clientX;
            const y = e.clientY;
            document.body.style.setProperty('--mouse-x', x + 'px');
            document.body.style.setProperty('--mouse-y', y + 'px');
        };
        window.addEventListener('mousemove', handleMouseMove);
        return () => window.removeEventListener('mousemove', handleMouseMove);
    }, []);

    return (
        <HelmetProvider>
            <MainApp />
        </HelmetProvider>
    );
}

function MainApp() {
    const [roomId, setRoomId] = useState('');
    const [username, setUsername] = useState('');
    const [isJoined, setIsJoined] = useState(false);

    // Animation Toggle
    const [wipeActive, setWipeActive] = useState(false);

    useEffect(() => {
        if (isJoined) return;
        const interval = setInterval(() => {
            setWipeActive(prev => !prev);
        }, 6000);
        return () => clearInterval(interval);
    }, [isJoined]);

    if (!isJoined) {
        return (
            <div style={{ position: 'relative', overflow: 'hidden', height: '100vh', width: '100vw' }}>
                <Helmet><title>CodeSync - Login</title></Helmet>

                {/* 1. Base Layer (Black Theme) */}
                <div className="theme-black" style={{ width: '100%', height: '100%' }}>
                    <LandingPageContent
                        theme="black" roomId={roomId} setRoomId={setRoomId}
                        username={username} setUsername={setUsername} joinRoom={() => { if (roomId && username) { socket.emit('join-room', { roomId, username }); setIsJoined(true); } else toast.error('Required!'); }}
                    />
                </div>

                {/* 2. Overlay Layer (Brown Theme) - Controlled by Wipe Mask */}
                <div className={`wipe-mask ${wipeActive ? 'wipe-active' : ''}`}>
                    <div className="theme-brown" style={{ width: '100%', height: '100%' }}>
                        <LandingPageContent
                            theme="brown" roomId={roomId} setRoomId={setRoomId}
                            username={username} setUsername={setUsername} joinRoom={() => { if (roomId && username) { socket.emit('join-room', { roomId, username }); setIsJoined(true); } else toast.error('Required!'); }}
                        />
                    </div>
                </div>

                <div style={{ position: 'absolute', bottom: 20, width: '100%', textAlign: 'center', fontSize: '10px', color: '#555', zIndex: 2000 }}>
                    <Toaster position="bottom-right" toastOptions={{ style: { background: '#111', color: '#fff', border: '1px solid #333' } }} />
                </div>
            </div>
        );
    }

    return <WorkspaceUI
        roomId={roomId} username={username} socket={socket}
        onLeave={() => window.location.reload()}
    />;
}

// Reusable Landing Content
function LandingPageContent({ theme, roomId, setRoomId, username, setUsername, joinRoom }) {
    return (
        <div className="joinWrapper">
            <div className={`joinCard ${theme === 'brown' ? 'floating-card' : ''}`}>
                <div className="brand-title">CodeSync</div>
                <div className="brand-subtitle blink-text">Real-time collaborative coding platform</div>

                <input className="join-input" placeholder="Room ID" value={roomId} onChange={e => setRoomId(e.target.value)} />
                <input className="join-input" placeholder="Display Name" value={username} onChange={e => setUsername(e.target.value)} onKeyUp={e => e.key === 'Enter' && joinRoom()} />

                <button className="join-btn" onClick={joinRoom}>JOIN SESSION</button>

                <div className="features-row blink-text">
                    <span>Build</span> • <span>Debug</span> • <span>Sync</span> • <span>Instantly</span>
                </div>
            </div>

            <div className="footer-links">
                <span>Privacy Policy</span> • <span>Terms of Service</span> • <span>GitHub</span>
            </div>
        </div>
    );
}

// Separated Workspace Component for Cleanliness
function WorkspaceUI({ roomId, username, socket, onLeave }) {
    const [clientList, setClientList] = useState([]);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [code, setCode] = useState(LANGUAGES.javascript.snippet);
    const [language, setLanguage] = useState('javascript');
    const [output, setOutput] = useState('');
    const [isRunning, setIsRunning] = useState(false);
    const chatEndRef = useRef(null);
    const timeoutRef = useRef(null);

    useEffect(() => {
        const handleJoined = ({ clients, username: user, socketId }) => {
            if (socketId !== socket.id) toast.success(`${user} joined.`);
            setClientList(clients);
        };
        const handleDisconnect = ({ username: user, socketId }) => {
            toast(`${user} left.`);
            setClientList((prev) => prev.filter((c) => c.socketId !== socketId));
        };
        const handleCodeUpdate = ({ code }) => setCode(code);
        const handleMessage = (msg) => setMessages((prev) => [...prev, msg]);

        socket.on('joined', handleJoined);
        socket.on('disconnected', handleDisconnect);
        socket.on('code-update', handleCodeUpdate);
        socket.on('receive-message', handleMessage);

        return () => {
            socket.off('joined');
            socket.off('disconnected');
            socket.off('code-update');
            socket.off('receive-message');
        };
    }, []);

    useEffect(() => {
        if (isChatOpen) chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isChatOpen]);

    // Load Pyodide Script
    useEffect(() => {
        if (language === 'python' && !window.loadPyodide) {
            const script = document.createElement('script');
            script.src = "https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js";
            script.async = true;
            document.body.appendChild(script);
        }
    }, [language]);

    const sendMessage = async () => {
        if (!newMessage.trim()) return;
        const timestamp = new Date().toISOString();

        if (newMessage.startsWith('/ai ')) {
            const prompt = newMessage.replace('/ai ', '');
            setMessages(prev => [...prev, { username: 'You', message: newMessage, type: 'mine', timestamp }]);
            setNewMessage('');
            try {
                setMessages(prev => [...prev, { username: 'AI', message: 'Thinking...', type: 'ai-loading' }]);
                // Use API_BASE constant
                const res = await fetch(`${API_BASE}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt }) });
                const data = await res.json();
                const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text || data.error?.message || 'Error occurred.';
                setMessages(prev => prev.filter(m => m.type !== 'ai-loading').concat({ username: 'AI', message: aiText, type: 'ai', timestamp: new Date().toISOString() }));
            } catch (e) {
                setMessages(prev => prev.filter(m => m.type !== 'ai-loading').concat({ username: 'System', message: 'Error: ' + e.message, type: 'system' }));
            }
            return;
        }

        const msgData = { username, message: newMessage, timestamp, type: 'others' };
        setMessages((prev) => [...prev, { ...msgData, type: 'mine' }]);
        socket.emit('send-message', { roomId, message: newMessage, username });
        setNewMessage('');
    };

    const handleCodeChange = (newCode) => { setCode(newCode); if (timeoutRef.current) clearTimeout(timeoutRef.current); timeoutRef.current = setTimeout(() => { socket.emit('code-change', { roomId, code: newCode }); }, 300); };

    // NEW EXECUTION LOGIC (Browser-Side JS/Python)
    const runCode = async () => {
        setIsRunning(true);
        setOutput('Starting Execution Environment...');

        // 1. JavaScript Execution (Browser-Side)
        if (language === 'javascript') {
            setTimeout(() => {
                const logs = [];
                const originalLog = console.log;
                console.log = (...args) => {
                    const safeArgs = args.map(a => {
                        if (typeof a === 'object') {
                            try {
                                return JSON.stringify(a);
                            } catch (e) {
                                return '[Circular/Complex Object]';
                            }
                        }
                        return String(a);
                    });
                    logs.push(safeArgs.join(' '));
                    originalLog(...args);
                };

                try {
                    // Execute code safely-ish
                    // eslint-disable-next-line no-new-func
                    new Function(code)();
                } catch (err) {
                    logs.push(`Runtime Error: ${err.message}`);
                }

                console.log = originalLog;
                setOutput(logs.length > 0 ? logs.join('\n') : 'No output (Did you console.log?)');
                setIsRunning(false);
            }, 100);
            return;
        }

        // 2. Python Execution (Pyodide)
        if (language === 'python') {
            try {
                if (!window.loadPyodide) {
                    setOutput('Error: Python Runtime loading... please wait a few seconds and try again.');
                    setIsRunning(false);
                    return;
                }

                if (!window.pyodide) {
                    setOutput('Initializing Python Runtime (First run takes ~5s)...');
                    window.pyodide = await window.loadPyodide();
                }

                // Capture stdout
                window.pyodide.setStdout({ batched: (msg) => { /* ignore, we capture via sys */ } });

                // Run Python code capturing stdout
                await window.pyodide.runPythonAsync(`
import sys
import io
sys.stdout = io.StringIO()
sys.stderr = sys.stdout
`);

                await window.pyodide.runPythonAsync(code);

                const stdout = await window.pyodide.runPythonAsync("sys.stdout.getvalue()");
                setOutput(stdout || 'No output.');

            } catch (err) {
                setOutput('Python Error: ' + err.message);
            }
            setIsRunning(false);
            return;
        }

        setOutput(`Sorry, ${LANGUAGES[language].name} execution requires a backend compiler which is currently restricted completely. Please use JavaScript or Python for browser-based execution.`);
        setIsRunning(false);
    };

    return (
        <div id="root">
            <Helmet>
                <title>CodeSync: {roomId}</title>
                {/* Load Pyodide for Python support */}
                <script src="https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js" async></script>
            </Helmet>

            <div className="app-header">
                <div className="header-left">
                    <span className="logo-text">CodeSync</span>
                    <span className="status-badge" style={{ marginLeft: '16px' }}><div className="status-dot"></div> Connected</span>
                </div>
                <div className="header-right">
                    <span style={{ fontSize: '12px', color: '#555', marginRight: '16px' }}>Room: {roomId}</span>
                    <button className="btn-leave" onClick={onLeave}>LEAVE</button>
                </div>
            </div>

            <div className="main-layout">
                <div className="sidebar-left">
                    <div className="sidebar-header" style={{ padding: '16px' }}>Connected Users</div>
                    <div style={{ flex: 1, padding: '10px' }}>
                        {clientList.map(c => {
                            // Generate color from username hash
                            const hash = c.username.split('').reduce((acc, char) => char.charCodeAt(0) + ((acc << 5) - acc), 0);
                            const hue = Math.abs(hash % 360);
                            const color = `hsl(${hue}, 60%, 50%)`;

                            return (
                                <div key={c.socketId} className="user-item" style={{ alignItems: 'center' }}>
                                    <div className="user-avatar" style={{
                                        width: '32px', height: '32px', borderRadius: '50%', background: color,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontWeight: '700', fontSize: '11px', color: '#fff', marginRight: '12px', flexShrink: 0
                                    }}>
                                        {c.username.substring(0, 2).toUpperCase()}
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                                        <div style={{ color: '#E2E2E2', fontWeight: '500', fontSize: '13px' }}>{c.username}</div>
                                        <div style={{ color: '#10B981', fontSize: '10px' }}>Online</div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="center-panel">
                    <div className="editor-toolbar" style={{ background: '#0B0B0F', borderBottom: '1px solid #232328' }}>
                        <select value={language} onChange={e => { setLanguage(e.target.value); setCode(LANGUAGES[e.target.value].snippet); }} style={{ background: '#111', color: '#ccc', border: '1px solid #333', padding: '4px' }}>{Object.keys(LANGUAGES).map(l => <option key={l} value={l}>{LANGUAGES[l].name}</option>)}</select>
                        <div style={{ flex: 1 }}></div>
                        <button className="btn-run" onClick={runCode}>{isRunning ? '...' : 'RUN'}</button>
                    </div>
                    <div className="editor-wrapper"><CodeEditor code={code} onCodeChange={handleCodeChange} language={language} theme="vs-dark" /></div>
                    <div className="terminal-section"><div className="terminal-header" style={{ padding: '8px 16px', fontSize: '11px' }}>TERMINAL</div><div className="terminal-logs">{output || '>_ System Ready...'}</div></div>
                </div>
            </div>

            <div className={`floating-chat-btn ${isChatOpen ? 'active' : ''}`} onClick={() => setIsChatOpen(!isChatOpen)} title="Chat & AI">{isChatOpen ? '✕' : '💬'}</div>

            {isChatOpen && (
                <div className="floating-chat-window">
                    <div className="chat-header"><span>Team Chat & AI</span><span style={{ fontSize: '10px', color: '#888' }}>/ai for bot</span></div>
                    <div className="chat-messages">{messages.map((m, i) => <div key={i} className={`msg-bubble ${m.username === username || m.type === 'mine' ? 'mine' : (m.username === 'AI' ? 'ai' : 'others')}`}><div style={{ fontSize: '10px', marginBottom: '4px', opacity: 0.5 }}>{m.username}</div>{m.message}</div>)}<div ref={chatEndRef}></div></div>
                    <div className="chat-input-area"><input autoFocus className="chat-input" placeholder="Message..." value={newMessage} onChange={e => setNewMessage(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendMessage()} /></div>
                </div>
            )}
            <Toaster position="bottom-right" toastOptions={{ style: { background: '#111', color: '#fff', border: '1px solid #333' } }} />
        </div>
    );
}

export default App;
