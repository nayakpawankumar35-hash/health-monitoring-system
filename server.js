const http = require("http");
const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const { errors } = require("celebrate");
require("dotenv").config();

const connectDB = require("./config/db");
const User = require("./models/User");
const authRoutes = require("./routes/auth");
const healthRoutes = require("./routes/health");
const userRoutes = require("./routes/users");

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;


app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(helmet());

const allowedOrigins = (process.env.FRONTEND_ORIGIN || "*")
  .split(",")
  .map((o) => o.trim());
const normalizedOrigins =
  allowedOrigins.length === 1 && allowedOrigins[0] === "*" ? "*" : allowedOrigins;
const corsOptions = {
  origin: normalizedOrigins,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
};
app.use(cors(corsOptions));

const io = new Server(server, {
  cors: {
    origin: normalizedOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

app.set("io", io);


connectDB();


app.use("/auth", authRoutes);
app.use("/api", healthRoutes);
app.use("/api", userRoutes);


const frontendPath = path.join(__dirname, "frontend");
app.use(express.static(frontendPath));


app.get("/status", (req, res) => {
  res.send("Elder Health Monitoring API is running");
});


app.get(/.*/, (req, res) => {
  if (req.path.startsWith("/api") || req.path.startsWith("/auth")) {
    return res.status(404).json({ message: "Route not found" });
  }
  res.sendFile(path.join(frontendPath, "index.html"));
});


app.use(errors());


app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON payload" });
  }
  console.error(err);
  return res.status(500).json({ message: "Server error" });
});

io.on("connection", async (socket) => {
  try {
    const token = socket.handshake.auth ? socket.handshake.auth.token : null;
    let role = "guest";

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id)
        .select("-password")
        .populate("assignedChild");

      if (user) {
        role = user.role;
        socket.join(`user:${user._id}`);
        socket.join(`role:${user.role}`);

        if (user.role === "Child" && user.childId) {
          socket.join(`child:${user.childId}`);
        }

        if (user.role === "Parent" && user.assignedChild && user.assignedChild.childId) {
          socket.join(`child:${user.assignedChild.childId}`);
        }
      }
    }

    socket.emit("connection:ready", {
      message: "Connected to the real-time monitoring channel",
      role,
      connectedAt: new Date().toISOString(),
    });
  } catch (err) {
    socket.emit("connection:ready", {
      message: "Connected with limited access",
      role: "guest",
      connectedAt: new Date().toISOString(),
    });
  }
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
