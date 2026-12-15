const express = require("express");
const cors = require("cors");
const movies = require("./movies.json");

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
    endpoints: ["/login", "/movies", "/movies/:id"],
  });
});

app.post("/login", (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ message: "Username dan password wajib diisi" });
  }

  if (username !== LOGIN_USERNAME || password !== LOGIN_PASSWORD) {
    return res.status(401).json({ message: "Username atau password salah" });
  }

  res.status(200).json({ message: "Login berhasil", user: { username: LOGIN_USERNAME } });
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
