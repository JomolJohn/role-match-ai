# Role Match AI

**Role Match AI** is an AI-powered platform designed to analyze resumes and job descriptions, evaluate candidate-to-role compatibility, and provide actionable insights to improve job matching.

## Key Features
* **Smart Role Matching:** Compares candidate skills and experience against job requirements.
* **AI-Driven Insights:** Highlights skill gaps, keyword alignment, and tailored recommendations.
* **Modern Full-Stack Architecture:** Built for scalability with decoupled frontend, backend, and database services.

## Tech Stack
* **Frontend:** Next.js (React, TypeScript, Tailwind CSS)
* **Backend:** Python, FastAPI, SQLModel
* **Database:** PostgreSQL
* **Infrastructure:** Docker, Docker Compose, NGINX (Reverse Proxy)

## Prerequisites
* [Docker Desktop](https://docker.com) installed and running (no local Node.js, Python, or PostgreSQL installation required).

## Architecture Overview
All traffic enters through a single **NGINX** reverse proxy on port `80` (`http://localhost`), mirroring production routing:
* **`/`** -> Next.js Frontend (`frontend:3000`)
* **`/api/`** -> Python FastAPI Backend (`backend:8000`)

## Getting Started

1. **Clone the repository:**
   ```bash
   git clone <your-repo-url>
   cd role-match-ai
   ```

2. **Create your local environment file:**
   ```bash
   cp .env.example .env
   ```
   Open `.env` and set `POSTGRES_DB=role_match_ai` and `SECRET_KEY` (you can generate a random key with `openssl rand -hex 32`).

3. **Build and start all containers:**
   ```bash
   docker compose up --build
   ```
   If port `80` is already in use, choose another host port:
   ```bash
   NGINX_PORT=8081 docker compose up --build
   ```
   The application will be available at `http://localhost`, or at `http://localhost:8081` if you selected port `8081`.

## Local Services & URLs

| Service | URL | Notes |
| :--- | :--- | :--- |
| **Role Match AI (Frontend)** | http://localhost | Main Next.js web application |
| **Backend API (FastAPI)** | http://localhost/api/v1 | REST API endpoints |
| **API Docs (Swagger UI)** | http://localhost/api/docs | Interactive API testing |
| **Database UI (Adminer)** | http://localhost:8082 | System: `PostgreSQL`, Server: `db`, DB: `role_match_ai` |

## Project Structure

```text
role-match-ai/
├── nginx/                 # Reverse proxy configuration
├── frontend/              # Next.js application
├── backend/               # Python FastAPI application
├── docker-compose.yml     # Multi-container orchestration
├── .env.example           # Environment variable template
└── README.md              # Project documentation
```

## Common Commands
* **Start containers in background:** `docker compose up -d`
* **Stop all containers:** `docker compose down`
* **Reset database volume (wipes local data):** `docker compose down -v`
* **Install a frontend package:** `docker compose exec frontend npm install <package>`
