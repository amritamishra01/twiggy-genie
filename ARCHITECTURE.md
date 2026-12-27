
# Twiggy Genie — System Architecture

## 1. Project Overview

Twiggy Genie is an AI-powered food discovery and ordering assistant.

It allows users to discover restaurants, explore menus, filter dishes using dietary preferences and allergies, manage their cart, preview orders, and place or cancel orders through a conversational interface.

The system uses a Next.js frontend, an Express-based Commerce API, a dedicated Model Context Protocol (MCP) server, Google's Gemini API, and a PostgreSQL database hosted on Neon.

## 2. System Components

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS | User interface, chat, cart and order history |
| Commerce API | Node.js, Express, TypeScript | Authentication, user profiles, restaurants, menus, carts and orders |
| AI Agent | Gemini API | Understands user requests and selects appropriate tools |
| MCP Server | TypeScript, MCP SDK | Exposes structured tools to the AI agent |
| Database | PostgreSQL, Neon | Stores users, restaurants, menus, carts and orders |
| ORM | Prisma | Database access, queries and schema management |
| Hosting | Vercel and Render | Hosts the frontend, API and MCP server |

## 3. High-Level Architecture

The following diagram shows the major components of Twiggy Genie and their interactions.

```mermaid
flowchart TD
    U["User"] -->|Uses| FE["Next.js Frontend<br/>Vercel"]

    FE -->|HTTPS API requests| API["Commerce API<br/>Express + TypeScript<br/>Render"]

    API -->|Authentication and data access| DB[("Neon PostgreSQL<br/>Prisma ORM")]

    API -->|AI request| AGENT["AI Agent<br/>Gemini API"]

    AGENT -->|Tool calls| MCP["MCP Server<br/>TypeScript + MCP SDK<br/>Render"]

    MCP -->|Authenticated API requests| API

    API -->|Tool results| MCP
    MCP -->|Tool responses| AGENT
    AGENT -->|Generated response| API
    API -->|JSON response| FE
    FE -->|Displays response| U
```

### Component communication

1. The user interacts with Twiggy Genie through the Next.js frontend.
2. The frontend sends authenticated requests to the Commerce API.
3. The Commerce API handles authentication, business logic and database operations.
4. For AI-powered requests, the API communicates with the Gemini-powered agent.
5. The agent uses structured tools exposed by the MCP server.
6. The MCP server communicates with the Commerce API to execute supported operations.
7. Results return to the agent, API and frontend, where the user sees the response.
