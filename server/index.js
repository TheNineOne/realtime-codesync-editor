import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

import fs from 'fs';
import path from 'path';
import { GoogleGenerativeAI } from "@google/generative-ai";

const app = express();
app.use(cors());
app.use(express.json()); // Enable JSON body parsing

// Load API Key from .env manually (Robust without 'dotenv' package)
let GEMINI_API_KEY = process.env.VITE_GEMINI_API_KEY;
if (!GEMINI_API_KEY) {
    try {
        const envPath = path.resolve(process.cwd(), '.env');
        if (fs.existsSync(envPath)) {
            const envContent = fs.readFileSync(envPath, 'utf8');
            const match = envContent.match(/VITE_GEMINI_API_KEY=(.*)/);
            if (match) {
                let key = match[1].trim();
                // Remove quotes if present
                if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
                    key = key.slice(1, -1);
                }
                GEMINI_API_KEY = key;
            }
        }
    } catch (err) {
        console.warn('Failed to load .env file:', err);
    }
}

console.log('Gemini API Key Loaded:', GEMINI_API_KEY ? 'Yes (' + GEMINI_API_KEY.length + ' chars)' : 'No');

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST'],
    },
});

const userMap = {};
const roomCodeMap = {}; // Store code for each room

// AI Chat Endpoint
// AI Chat Endpoint with Google SDK
// AI Chat Endpoint (Manual Fetch)
// AI Chat Endpoint (Robust Fallback)
app.post('/api/chat', async (req, res) => {
    const { prompt } = req.body;
    if (!GEMINI_API_KEY) {
        return res.status(500).json({ error: { message: 'System Error: API Key not found in server .env' } });
    }

    const tryModel = async (model, version) => {
        const url = `https://generativelanguage.googleapis.com/${version}/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
        console.log(`Trying AI Model: ${model} (${version})...`);
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
            });
            const data = await response.json();
            if (data.error) throw new Error(data.error.message || 'API Error');
            return data;
        } catch (e) {
            console.warn(`Failed ${model}:`, e.message);
            return null;
        }
    };

    try {
        // 1. Try gemini-1.5-flash (Fast & New)
        let data = await tryModel('gemini-1.5-flash', 'v1beta');

        // 2. Fallback to gemini-pro (Stable) if flash fails
        if (!data) {
            console.log('Falling back to gemini-pro...');
            data = await tryModel('gemini-pro', 'v1');
        }

        if (!data) {
            throw new Error('All AI models failed. Please check your API Key and Region.');
        }

        // Success
        res.json(data);

    } catch (error) {
        console.error('Final Gemini Error:', error);
        res.status(500).json({ error: { message: error.toString() } });
    }
});

// Proxy endpoint for Piston API execution
app.post('/execute', async (req, res) => {
    try {
        const response = await fetch('https://emkc.org/api/v2/piston/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(req.body)
        });
        const data = await response.json();
        res.json(data);
    } catch (error) {
        console.error('Piston Execution Error:', error);
        res.status(500).json({ message: 'Execution failed', error: error.toString() });
    }
});

function getAllConnectedClients(roomId) {
    return Array.from(io.sockets.adapter.rooms.get(roomId) || []).map(
        (socketId) => {
            return {
                socketId,
                username: userMap[socketId],
            };
        }
    );
}

io.on('connection', (socket) => {
    console.log('socket connected', socket.id);

    socket.on('join-room', ({ roomId, username }) => {
        userMap[socket.id] = username;
        socket.join(roomId);

        const clients = getAllConnectedClients(roomId);

        // Send existing code if any
        const existingCode = roomCodeMap[roomId];
        if (existingCode) {
            io.to(socket.id).emit('code-update', { code: existingCode });
        }

        clients.forEach(({ socketId }) => {
            io.to(socketId).emit('joined', {
                clients,
                username,
                socketId: socket.id,
            });
        });
    });

    socket.on('code-change', ({ roomId, code }) => {
        roomCodeMap[roomId] = code;
        socket.in(roomId).emit('code-update', { code });
    });

    socket.on('send-message', ({ roomId, message, username }) => {
        const msgData = { username, message, timestamp: new Date().toISOString() };
        // Broadcast to others
        socket.to(roomId).emit('receive-message', msgData);
    });

    socket.on('disconnecting', () => {
        const rooms = [...socket.rooms];
        rooms.forEach((roomId) => {
            socket.in(roomId).emit('disconnected', {
                socketId: socket.id,
                username: userMap[socket.id],
            });
            // Optimization: Clean up room code if this was the last user
            const roomSize = io.sockets.adapter.rooms.get(roomId)?.size || 0;
            if (roomSize <= 1) {
                delete roomCodeMap[roomId];
            }
        });
        delete userMap[socket.id];
        socket.leave();
    });
});

// ES Module fix for __dirname
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Serve Static Frontend (Production)
const distPath = path.resolve(__dirname, '../dist');
if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    // SPA Fallback
    app.get('*', (req, res) => {
        if (!req.path.startsWith('/api') && !req.path.startsWith('/socket.io')) {
            res.sendFile(path.join(distPath, 'index.html'));
        }
    });
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
