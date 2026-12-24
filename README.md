# InkWell — Blog Platform with Comments

A full-stack blogging application built for the internship task **“Blog Platform with Comments”**.

## Features
- User registration, login and JWT-based authentication
- Secure password hashing with bcrypt
- Create, read, edit and delete blog posts
- Comment section for user interaction
- Users can edit/delete only their own posts and comments
- RESTful API built with Express
- SQLite database with users, posts and comments tables
- Search posts by title or content
- Responsive user interface

## Tech stack
- Frontend: HTML, CSS, JavaScript
- Backend: Node.js, Express.js
- Database: SQLite (`better-sqlite3`)
- Authentication: JSON Web Tokens (JWT), bcryptjs

## Requirements
Install Node.js (LTS) on your computer.

## Run locally
1. Extract this project ZIP.
2. Open the extracted `blog-platform-with-comments` folder in VS Code.
3. Open Terminal → New Terminal.
4. Install dependencies:
   ```bash
   npm install
   ```
5. (Optional) Copy `.env.example` to `.env` and set a long random `JWT_SECRET`.
6. Start the app:
   ```bash
   npm start
   ```
7. Open **http://localhost:3000** in your browser.
8. Register an account, publish a story and add comments.

The SQLite database file `blog_platform.db` is created automatically when the server starts.

## REST API overview

| Method | Endpoint | Purpose | Authentication |
|---|---|---|---|
| POST | `/api/auth/register` | Register a user | No |
| POST | `/api/auth/login` | Log in | No |
| GET | `/api/auth/me` | Current user | Yes |
| GET | `/api/posts` | List/search posts | No |
| GET | `/api/posts/:id` | Get post and comments | No |
| POST | `/api/posts` | Create post | Yes |
| PUT | `/api/posts/:id` | Update own post | Yes |
| DELETE | `/api/posts/:id` | Delete own post | Yes |
| POST | `/api/posts/:id/comments` | Add comment | Yes |
| DELETE | `/api/comments/:id` | Delete own comment | Yes |
| GET | `/api/health` | API health check | No |

Protected endpoints require:
`Authorization: Bearer YOUR_JWT_TOKEN`

## Database structure
- **users**: id, username, email, password_hash, created_at
- **posts**: id, user_id, title, content, created_at, updated_at
- **comments**: id, post_id, user_id, content, created_at

Foreign keys connect posts to users and comments to posts/users. Deleting a post also deletes its comments.

## GitHub upload
Create a repository named `blog-platform-with-comments`, then upload the contents of this folder. Do not upload `node_modules`, `.env`, or the generated `.db` file.

## Notes
This is an educational internship project. Before public production deployment, configure a strong secret, add rate limiting, CSRF/security headers, input sanitization, logging and deployment environment settings.
