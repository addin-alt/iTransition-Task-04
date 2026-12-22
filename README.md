# rival_arc

A configurable Rock Paper Scissors web game with
cryptographic fairness verification and Gemini AI assistance.

## Features

- Single-player gameplay without authentication.
- Configurable odd number of moves, starting from three.
- Randomly generated move names.
- Custom names and drag-and-drop reordering.
- Dynamic circular game rules.
- Cryptographically secure computer move selection.
- HMAC-SHA256 commitment and browser verification.
- Gemini-powered natural language assistance.
- Minimal responsive monospace interface.

## Technology Stack

| Component | Technology |
|---|---|
| Backend | C# / ASP.NET Core / .NET 10 |
| Frontend | HTML, CSS, JavaScript |
| CSS Framework | Bootstrap 5 |
| Drag and Drop | SortableJS |
| Cryptography | HMAC-SHA256 |
| AI | Gemini 3.5 Flash Lite |
| Deployment | Docker / Render |

## Game Rules

The game supports any odd number of moves starting from three.
Each move defeats half of the other moves and loses against
the remaining half according to their circular ordering.
Identical moves produce a draw.

## Fairness Verification

1. The server selects a random computer move.
2. A cryptographically secure secret key is generated.
3. An HMAC-SHA256 commitment is displayed.
4. The player selects a move.
5. The computer move and secret key are revealed.
6. The browser independently verifies the original commitment.

HMAC verifies commitment consistency, not statistical randomness.

## AI Help Assistant

The Gemini-powered assistant answers natural language
questions using the current game configuration.

- Does Paper beat Rock?
- What moves beat Luna?
- What is the best possible strategy?
- How does HMAC verification work?

API requests are rate-limited.
AI-generated answers may contain errors.
The API key is stored exclusively on the server.

## Local Setup

Requirements: .NET 10 SDK and an internet connection.

    git clone https://github.com/addin-alt/iTransition-Task-04.git
    cd iTransition-Task-04
    dotnet restore
    dotnet run --no-launch-profile -- --urls http://127.0.0.1:5084

Open http://127.0.0.1:5084 in your browser.

Set the GEMINI_API_KEY environment variable before starting
the server to enable AI assistance.

The core game works without an API key.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/start | Start a secure round |
| POST | /api/play | Play and reveal the result |
| POST | /api/help | Ask the AI assistant |

## Project Structure

    Models/
        GameModels.cs
    Services/
        GameService.cs
        FairnessService.cs
        GeminiService.cs
    wwwroot/
        css/style.css
        js/game.js
        index.html
    Program.cs
    Task-04.csproj
    Dockerfile
    README.md

## Author

Addin

Developed for the iTransition training program, Task #4.
