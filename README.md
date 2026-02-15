# Real-Time Code Editor

A real-time collaborative code editor built with React, Vite, Socket.io, and Monaco Editor.

## Features

- **Real-time Collaboration**: Code changes are synchronized instantly across all connected clients in the same room.
- **Room Management**: Create or join specific rooms using a unique Room ID.
- **Live User List**: See who is currently connected to the room.
- **Premium Dark UI**: A sleek, modern interface designed for developers.
- **Monaco Editor Integration**: Uses the same powerful editor engine as VS Code.

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm

### Installation

1. Navigate to the project directory:
   ```bash
   cd real-time-code-editor
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

### Running the Application

To start both the backend server and the frontend client concurrently:

```bash
npm start
```

Alternatively, you can run them separately in two terminals:

**Backend Server (Port 3001):**
```bash
npm run server
```

**Frontend Client (Port 5173):**
```bash
npm run dev
```

## Usage

1. Open your browser and go to `http://localhost:5173`.
2. Enter a **Room ID** (e.g., `room1`) and your **Username**.
3. Click **Join Room**.
4. Share the Room ID with others so they can join and edit code with you in real-time!
