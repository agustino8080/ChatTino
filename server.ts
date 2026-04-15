import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  const PORT = 3000;

  // Socket.io logic for signaling
  const rooms = new Map<string, Set<string>>();

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join-room", (roomId: string) => {
      const room = rooms.get(roomId) || new Set();
      
      if (room.size >= 4) { // Increased limit to 4 for Mesh
        socket.emit("room-full");
        return;
      }

      // Get existing users before adding the new one
      const existingUsers = Array.from(room);
      
      room.add(socket.id);
      rooms.set(roomId, room);
      socket.join(roomId);
      
      console.log(`User ${socket.id} joined room ${roomId}`);
      
      // Notify the new user about existing users
      socket.emit("all-users", existingUsers);
      
      // Notify existing users about the new user
      socket.to(roomId).emit("user-joined", socket.id);
    });

    socket.on("offer", ({ offer, targetId, roomId }) => {
      io.to(targetId).emit("offer", { offer, senderId: socket.id });
    });

    socket.on("answer", ({ answer, targetId, roomId }) => {
      io.to(targetId).emit("answer", { answer, senderId: socket.id });
    });

    socket.on("ice-candidate", ({ candidate, targetId, roomId }) => {
      io.to(targetId).emit("ice-candidate", { candidate, senderId: socket.id });
    });

    socket.on("chat-message", ({ message, roomId }) => {
      socket.to(roomId).emit("chat-message", {
        message,
        senderId: socket.id,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on("disconnecting", () => {
      for (const roomId of socket.rooms) {
        if (roomId !== socket.id) {
          const room = rooms.get(roomId);
          if (room) {
            room.delete(socket.id);
            if (room.size === 0) {
              rooms.delete(roomId);
            } else {
              socket.to(roomId).emit("user-left", socket.id);
            }
          }
        }
      }
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
