const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const { createClient } = require("@supabase/supabase-js");

const app = express();
app.use(cors());
app.use(bodyParser.json());

// 🔐 Supabase credentials
const SERVER_IP = "http://localhost:3000";
const SUPABASE_URL = "https://lfpzmgfyqvtovpgdjipw.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxmcHptZ2Z5cXZ0b3ZwZ2RqaXB3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MTczODIzNSwiZXhwIjoyMDg3MzE0MjM1fQ.mLBId0BjkR2Agqw3fZl-ZfzMUugQ_-ry8h1opQ-aOY4";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const path = require("path");

// Set EJS as view engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.get("/", (req, res) => {
  res.render("dashboard", { serverIP: SERVER_IP });
});

// ====================
// ESP32 registers
// ====================
app.post("/register", async (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: "Missing code" });

  const { error } = await supabase
    .from("devices")
    .upsert({
      code: code,
      command: "NONE",
      online: true,
      updated_at: new Date()
    });

  if (error) {
    console.error("Supabase register error:", error);
    return res.status(500).json({ error: error.message });
  }

  console.log("ESP32 registered:", code);
  res.json({ status: "OK" });
});

// ====================
// Web dashboard sends command
// ====================
app.post("/command", async (req, res) => {
  const { code, command } = req.body;
  console.log("Web code received:", code, "Command:", command);

  if (!code || !command)
    return res.status(400).json({ error: "Missing code or command" });

  const { data, error } = await supabase
    .from("devices")
    .update({ command })
    .eq("code", code)
    .select();   // <-- important: return the updated row(s)

  console.log("Supabase returned:", data, error);

  if (!data || data.length === 0) return res.status(404).json({ error: "Device not found" });

  res.json({ status: "Command sent" });
});

// ====================
// ESP32 polls command
// ====================
app.get("/command/:code", async (req, res) => {
  const code = req.params.code;
  if (!code) return res.json({ command: "NONE" });

  const { data, error } = await supabase
    .from("devices")
    .select("command")
    .eq("code", code)
    .single();

  if (error || !data) return res.json({ command: "NONE" });

  // Clear command after reading
  await supabase
    .from("devices")
    .update({ command: "NONE" })
    .eq("code", code);

  res.json({ command: data.command });
});

// ====================
// Start server
// ====================
const PORT = 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));