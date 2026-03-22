const express = require("express");
const { SerialPort } = require("serialport");
const { ReadlineParser } = require("@serialport/parser-readline");
const cors = require("cors");

const app = express();
app.use(cors());

let latestData = { message: "No data yet" };
let lastUpdate = null;
let serialConnected = false;
let serialError = null;

function buildSensorResponse() {
  const stale = !lastUpdate || Date.now() - Date.parse(lastUpdate) > 60000;

  return {
    data: latestData,
    meta: {
      serialConnected,
      serialError,
      lastUpdate,
      stale,
    },
  };
}

// 🔌 Setup Serial Port (CHANGE COM PORT)
const port = new SerialPort({
  path: "COM9",   // 👉 change this
  baudRate: 9600,
  autoOpen: false,
});

port.open((err) => {
  if (err) {
    serialConnected = false;
    serialError = err.message;
    console.log("❌ Failed to open serial port:", err.message);
    return;
  }

  serialConnected = true;
  serialError = null;
  console.log("✅ Serial port opened");
});

const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

console.log("Listening to Arduino...");

port.on("open", () => {
  serialConnected = true;
  serialError = null;
  console.log("✅ Serial connection is active");
});

port.on("error", (err) => {
  serialConnected = false;
  serialError = err.message;
  console.log("❌ Serial error:", err.message);
});

port.on("close", () => {
  serialConnected = false;
  console.log("⚠️ Serial port closed");
});

// 📡 Read data from Arduino
parser.on("data", (data) => {
  try {
    const parsed = JSON.parse(data);
    latestData = parsed;
    lastUpdate = new Date().toISOString();

    console.log("📥 Received from Arduino:", parsed);
  } catch (err) {
    console.log("❌ Invalid JSON:", data);
  }
});

// 🌐 API endpoint
app.get("/sensor", (req, res) => {
  const response = buildSensorResponse();
  console.log("🌐 API HIT → Sending data:", response);

  res.type("application/json");
  res.json(response);
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    serialConnected,
    serialError,
    lastUpdate,
  });
});

// 🚀 Start server
app.listen(3000, () => {
  console.log("Server running at http://localhost:3000");
});