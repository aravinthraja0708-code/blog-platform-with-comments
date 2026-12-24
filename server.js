require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("./database");

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || "development_secret_change_me";

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function createToken(user) {
  return jwt.sign({ id: user.id, username: user.username }, SECRET, { expiresIn: "7d" });
}
function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  try {
    if (!token) throw new Error("Missing token");
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Please log in to continue." });
  }
}
function validText(value, max = 5000) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

app.post("/api/auth/register", (req, res) => {
  const { username, email, password } = req.body;
  if (!validText(username, 30) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "") ||
      typeof password !== "string" || password.length < 6) {
    return res.status(400).json({ error: "Enter a username (max 30 chars), valid email and password (at least 6 characters)." });
  }
  try {
    const hash = bcrypt.hashSync(password, 10);
    const result = db.prepare("INSERT INTO users (username,email,password_hash) VALUES (?,?,?)")
      .run(username.trim(), email.trim().toLowerCase(), hash);
    const user = { id: result.lastInsertRowid, username: username.trim(), email: email.trim().toLowerCase() };
    res.status(201).json({ token: createToken(user), user });
  } catch (e) {
    res.status(409).json({ error: "That username or email is already registered." });
  }
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get((email || "").trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password || "", user.password_hash)) {
    return res.status(401).json({ error: "Incorrect email or password." });
  }
  const safeUser = { id: user.id, username: user.username, email: user.email };
  res.json({ token: createToken(safeUser), user: safeUser });
});

app.get("/api/auth/me", auth, (req, res) => {
  const user = db.prepare("SELECT id,username,email,created_at FROM users WHERE id=?").get(req.user.id);
  if (!user) return res.status(404).json({ error: "User not found." });
  res.json({ user });
});

app.get("/api/posts", (req, res) => {
  const q = (req.query.search || "").trim();
  const posts = db.prepare(`
    SELECT p.id,p.title,p.content,p.created_at,p.updated_at,u.username,
      (SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id) AS comment_count
    FROM posts p JOIN users u ON u.id=p.user_id
    WHERE (?='' OR p.title LIKE ? OR p.content LIKE ?)
    ORDER BY p.created_at DESC
  `).all(q, `%${q}%`, `%${q}%`);
  res.json({ posts });
});

app.get("/api/posts/:id", (req, res) => {
  const post = db.prepare(`
    SELECT p.id,p.title,p.content,p.created_at,p.updated_at,p.user_id,u.username
    FROM posts p JOIN users u ON u.id=p.user_id WHERE p.id=?
  `).get(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found." });
  const comments = db.prepare(`
    SELECT c.id,c.content,c.created_at,c.user_id,u.username
    FROM comments c JOIN users u ON u.id=c.user_id
    WHERE c.post_id=? ORDER BY c.created_at ASC
  `).all(req.params.id);
  res.json({ post, comments });
});

app.post("/api/posts", auth, (req, res) => {
  const { title, content } = req.body;
  if (!validText(title, 120) || !validText(content, 20000))
    return res.status(400).json({ error: "Title (max 120 chars) and content are required." });
  const result = db.prepare("INSERT INTO posts (user_id,title,content) VALUES (?,?,?)")
    .run(req.user.id, title.trim(), content.trim());
  res.status(201).json({ post: db.prepare("SELECT * FROM posts WHERE id=?").get(result.lastInsertRowid) });
});

app.put("/api/posts/:id", auth, (req, res) => {
  const post = db.prepare("SELECT * FROM posts WHERE id=?").get(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found." });
  if (post.user_id !== req.user.id) return res.status(403).json({ error: "You can edit only your own posts." });
  const { title, content } = req.body;
  if (!validText(title, 120) || !validText(content, 20000))
    return res.status(400).json({ error: "Title and content are required." });
  db.prepare("UPDATE posts SET title=?,content=?,updated_at=CURRENT_TIMESTAMP WHERE id=?")
    .run(title.trim(), content.trim(), req.params.id);
  res.json({ message: "Post updated." });
});

app.delete("/api/posts/:id", auth, (req, res) => {
  const post = db.prepare("SELECT * FROM posts WHERE id=?").get(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found." });
  if (post.user_id !== req.user.id) return res.status(403).json({ error: "You can delete only your own posts." });
  db.prepare("DELETE FROM posts WHERE id=?").run(req.params.id);
  res.json({ message: "Post deleted." });
});

app.post("/api/posts/:id/comments", auth, (req, res) => {
  const post = db.prepare("SELECT id FROM posts WHERE id=?").get(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found." });
  if (!validText(req.body.content, 2000)) return res.status(400).json({ error: "Comment cannot be empty (max 2000 chars)." });
  const result = db.prepare("INSERT INTO comments (post_id,user_id,content) VALUES (?,?,?)")
    .run(req.params.id, req.user.id, req.body.content.trim());
  const comment = db.prepare(`SELECT c.id,c.content,c.created_at,c.user_id,u.username FROM comments c
    JOIN users u ON u.id=c.user_id WHERE c.id=?`).get(result.lastInsertRowid);
  res.status(201).json({ comment });
});

app.delete("/api/comments/:id", auth, (req, res) => {
  const comment = db.prepare("SELECT * FROM comments WHERE id=?").get(req.params.id);
  if (!comment) return res.status(404).json({ error: "Comment not found." });
  if (comment.user_id !== req.user.id) return res.status(403).json({ error: "You can delete only your own comments." });
  db.prepare("DELETE FROM comments WHERE id=?").run(req.params.id);
  res.json({ message: "Comment deleted." });
});

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "Blog Platform API" }));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => console.log(`Blog Platform running at http://localhost:${PORT}`));
