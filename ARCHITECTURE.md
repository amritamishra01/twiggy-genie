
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
