const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const movies = require("./movies.json");

// Akun hasil registrasi disimpan di berkas JSON. Lokasi bisa diganti lewat USERS_FILE.
// Catatan: di container, berkas ini hilang saat redeploy kecuali memakai volume.
const USERS_FILE = process.env.USERS_FILE || path.join(__dirname, "data", "users.json");

const readUsers = () => {
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE, "utf8"));
  } catch {
    return [];
  }
};

const writeUsers = (users) => {
  fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true });
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
};

// Password tidak pernah disimpan apa adanya: scrypt + salt acak per akun.
const hashPassword = (password, salt = crypto.randomBytes(16).toString("hex")) => ({
  salt,
  hash: crypto.scryptSync(password, salt, 64).toString("hex"),
});

const checkPassword = (password, user) => {
  const { hash } = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(user.hash, "hex"));
};

const publicUser = (user) => ({ username: user.username, name: user.name, email: user.email });

const app = express();
const PORT = process.env.PORT || 3000;

// Izinkan semua origin: aplikasi Capacitor Android memanggil dari http://localhost,
// browser saat `ionic serve` dari http://localhost:5173.
app.use(cors());
app.use(express.json());

// Akun tunggal untuk login. Ganti lewat environment variable saat deploy.
const LOGIN_USERNAME = process.env.LOGIN_USERNAME || "admin";
const LOGIN_PASSWORD = process.env.LOGIN_PASSWORD || "movielist123";

app.get("/", (req, res) => {
  res.json({
    message: "API MovieList berjalan",
    endpoints: ["/register", "/login", "/movies", "/movies/:id"],
  });
});

app.post("/register", (req, res) => {
  const { name, email, username, password } = req.body || {};
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanUsername = String(username || "").trim().toLowerCase();

  if (!cleanName || !cleanEmail || !cleanUsername || !password) {
    return res.status(400).json({ message: "Nama, email, username, dan password wajib diisi" });
  }
  if (!/^[a-z0-9_.]{3,20}$/.test(cleanUsername)) {
    return res.status(400).json({ message: "Username 3-20 karakter: huruf kecil, angka, titik, atau garis bawah" });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ message: "Format email tidak valid" });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ message: "Password minimal 6 karakter" });
  }

  const users = readUsers();
  if (cleanUsername === LOGIN_USERNAME.toLowerCase() || users.some((u) => u.username === cleanUsername)) {
    return res.status(409).json({ message: "Username sudah dipakai" });
  }
  if (users.some((u) => u.email === cleanEmail)) {
    return res.status(409).json({ message: "Email sudah terdaftar" });
  }

  const user = {
    id: Date.now(),
    name: cleanName,
    email: cleanEmail,
    username: cleanUsername,
    ...hashPassword(String(password)),
    createdAt: new Date().toISOString(),
  };
  writeUsers([...users, user]);

  res.status(201).json({ message: "Registrasi berhasil", user: publicUser(user) });
});

app.post("/login", (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ message: "Username dan password wajib diisi" });
  }

  // Akun admin dari environment variable
  if (username === LOGIN_USERNAME && password === LOGIN_PASSWORD) {
    return res.status(200).json({ message: "Login berhasil", user: { username: LOGIN_USERNAME, name: "Administrator", email: "" } });
  }

  // Akun hasil registrasi
  const user = readUsers().find((u) => u.username === String(username).trim().toLowerCase());
  if (!user || !checkPassword(String(password), user)) {
    return res.status(401).json({ message: "Username atau password salah" });
  }

  res.status(200).json({ message: "Login berhasil", user: publicUser(user) });
});

app.get("/movies", (req, res) => {
  res.json(movies);
});

app.get("/movies/:id", (req, res) => {
  const movie = movies.find((item) => String(item.id) === req.params.id);

  if (!movie) {
    return res.status(404).json({ message: "Film tidak ditemukan" });
  }

  res.json(movie);
});

// Cek kesehatan untuk platform deploy (Deplexo)
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Route tidak dikenal
app.use((req, res) => {
  res.status(404).json({ message: "Endpoint tidak ditemukan" });
});

// Error umum, misalnya body JSON tidak valid
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.status === 400 ? "Format data tidak valid" : "Terjadi kesalahan pada server" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`API MovieList berjalan di port ${PORT}`);
});
