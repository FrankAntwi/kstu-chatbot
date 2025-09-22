# KSTU Chatbot System Architecture

## Overview

This document outlines a simplified high-level architecture for the KSTU Student Academic Inquiry Chatbot, based on the PRD but optimized for simplicity and effectiveness. It uses a monolithic backend approach to reduce complexity while maintaining core functionality.

## Simplified Technology Stack

- **Frontend**: React.js with TypeScript for the chat widget and mobile interface (PWA for QR access)
- **Backend**: Node.js with Express.js (single service handling chat, knowledge, user, and analytics logic)
- **Database**: MongoDB (for knowledge base, conversations, sessions, and analytics)
- **AI**: Direct integration with OpenAI GPT-4 API; fallback to basic rule-based responses if needed
- **Real-time**: Socket.io for live chat features
- **Scraping**: Cheerio or Axios for simple web scraping with scheduled jobs (using node-cron)
- **Infrastructure**: Docker for containerization, GitHub Actions for CI/CD, hosting on Vercel or Heroku for easy deployment

This stack minimizes languages (mostly JavaScript), uses one database, and avoids microservices for easier maintenance.

## Data Flow Diagram

```mermaid
graph TD
    A[User Input] --> B[Platform: Website Widget / QR Mobile]
    B --> C[Backend Service (Express)]
    C --> D[MongoDB: All Data Storage]
    C --> E[OpenAI API: NLP & Generation]
    C --> F[External Sources: Scraping]
    C --> G[Analytics Logging]
    C --> H[Response Formatting]
    H --> A[User Output]
```

This simplified diagram shows:

1. User interacts via platform.
2. Single backend service handles all logic, querying database and AI as needed.
3. Responses are generated and returned.
4. Scraping updates knowledge periodically.

## Key Components

- **Backend Service**: Central hub for all logic, including chat handling, knowledge retrieval, AI integration, and user management.
- **Frontend**: Unified React app deployable as widget or PWA.
- **Knowledge Management**: Stored in MongoDB with scheduled scraping scripts.
- **Personalization**: Basic session management via MongoDB.

## Next Steps

Refer to the todo list for implementation. Once approved, switch to Code mode to set up the project.
