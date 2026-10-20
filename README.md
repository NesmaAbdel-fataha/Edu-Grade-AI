# Production-Ready Node.js Backend Architecture

This project is the initial backend foundation for a production-ready MERN application. It is built using Node.js, Express, ES Modules, and follows **Clean Architecture** and **SOLID** principles.

## Features

- **ES Modules**: Fully configured using standard `"type": "module"`.
- **Clean Architecture & SOLID**: Separates config, core interface/error abstractions, concrete infrastructure (logging, DB), and presentation layers.
- **Fail-Fast Configuration**: Utilizes `zod` at startup to validate environment variables.
- **Security Middlewares**:
  - `helmet` for secure HTTP headers.
  - `cors` with granular, environment-aware options.
  - `express-rate-limit` to prevent brute-force/abuse.
- **Middlewares**:
  - `compression` for Gzip HTTP response compression.
  - `morgan` HTTP request logger integrated directly with our Winston stream.
- **Robust Error Handling**:
  - Centralized global error handling middleware.
  - Custom `AppError` class differentiating operational errors from programmer bugs.
- **Structured Logging**: `winston` setup colorized for development and JSON format for production.
- **Graceful Shutdown**: Catches `SIGINT`/`SIGTERM` to close database connections and active sockets before exiting.

---

## Directory Structure

```
g:/EduGrade-AI/
├── .env                  # Local environment configurations (ignored in git)
├── .env.example          # Template for environment variables
├── package.json          # Dependency and script manager
├── README.md             # Project documentation
└── src/
    ├── app.js            # Express application orchestrator
    ├── server.js         # Entry point and bootstrap manager
    ├── config/
    │   ├── environment.js  # Zod environment variable parsing/validation
    │   └── security.js     # CORS & Helmet security setup
    ├── core/
    │   ├── errors/
    │   │   ├── AppError.js   # Base operational error and custom error classes
    │   │   └── errorTypes.js # Standard error codes and HTTP mapping
    │   └── interfaces/
    │       └── LoggerInterface.js # Logger interface contract (DIP)
    ├── infrastructure/
    │   ├── database/
    │   │   └── MongoConnector.js # MongoDB connection lifecycle management
    │   └── logging/
    │       └── WinstonLogger.js  # Winston implementation of LoggerInterface
    └── interfaces/
        └── http/
            ├── middlewares/
            │   ├── errorHandler.js # Centralized global error parser
            │   └── rateLimiter.js  # Express rate limiting handler
            └── routes/
                └── index.js        # Root router containing health-check
```

---

## Setup & Execution

### Prerequisites

- Node.js (version 20 or higher recommended, tested on v24.15.0)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and fill in the values:

```bash
cp .env.example .env
```

### 3. Run the Server

**Development Mode** (with file watching):

```bash
npm run dev
```

**Production Mode**:

```bash
npm start
```

---

## API Endpoints

- **Health Check**:
  - `GET http://localhost:5000/health` or `GET http://localhost:5000/api/v1/health`
  - Returns current uptime, timestamp, active environment, and database state.
- **Assessment exam-paper OCR** (authenticated):
  - Upload the source document with `POST /api/v1/assessments/:id/exam-papers` as multipart field `file`.
  - Read the latest OCR draft with `GET /api/v1/assessments/:id/exam-papers/latest`.
  - Run or retry OCR with `POST /api/v1/assessments/:id/exam-papers/:examPaperId/ocr`.
  - Edit draft questions with `PUT /api/v1/assessments/:id/exam-papers/:examPaperId/questions` and explicitly create grading questions with `POST /api/v1/assessments/:id/exam-papers/:examPaperId/confirm`.
  - Exam papers are private files under `storage/assessment-exams/`. PDFs are limited to 20 MB; JPEG, PNG, and WEBP files are limited to 5 MB. OCR questions remain drafts until confirmed and require teacher-entered marks, expected answers, and mapped learning outcomes.
