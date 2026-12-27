# 🌿 Twiggy Genie — AI-Powered Food Ordering Assistant

### Conversational AI for smarter, personalized, and safer food ordering.

**Twiggy Genie** is an AI-powered food ordering assistant that allows users to discover restaurants, explore menus, receive personalized food recommendations, manage their shopping carts, and place orders through natural language conversations.

Built using **Next.js, TypeScript, Node.js, Google Gemini, PostgreSQL, Prisma, and the Model Context Protocol (MCP)**, Twiggy Genie demonstrates how AI agents can interact with structured backend tools to solve real-world problems.

> **Competition:** India AI Open Round 2  
> **Role:** AI Engineer  
> **Project:** Twiggy Genie

---

## 📸 Application Showcase

The following screenshots demonstrate the application running locally at `http://localhost:3000`.

### 1. Application Interface

The main dashboard provides a conversational interface where users can interact with Twiggy Genie, explore food options, and manage their cart.

![Twiggy Genie Application Interface](docs/screenshots/Screenshot%202026-12-27%20065737.png)

### 2. Intelligent Restaurant Discovery

Users can search for restaurants using natural language. The assistant retrieves restaurant information, including cuisine, ratings, price ranges, and availability.

**Example request:**

"Find the best vegetarian restaurants in Bengaluru. Show me restaurants with good ratings and affordable food options."

![Twiggy Genie Restaurant Discovery](docs/screenshots/Screenshot%202026-12-27%20065822.png)

### 3. Personalized and Allergy-Aware Recommendations

Twiggy Genie considers user preferences and food restrictions while recommending dishes.

**Example request:**

"I am vegetarian and allergic to peanuts. Recommend something spicy under ₹300 that can be prepared within 30 minutes."

**Recommendation demonstrated:**
- Dish: Medu Vada
- Restaurant: Chaat Hub 1
- Price: ₹286
- Spice level: Spicy
- Preparation time: 20 minutes
- Allergy information: Peanut-free according to the available menu data.

![Personalized Food Recommendation](docs/screenshots/Screenshot%202026-12-27%20065910.png)

### 4. Cart Management and Order Summary

Users can add dishes, manage quantities, and review the complete order summary before proceeding.

![Twiggy Genie Cart and Order Summary](docs/screenshots/Screenshot%202026-12-27%20070002.png)

### 5. Explicit Order Confirmation

Twiggy Genie displays the final order details and asks the user for explicit confirmation before placing the order.

This confirmation-based workflow helps prevent unintended purchases.

![Twiggy Genie Order Confirmation](docs/screenshots/Screenshot%202026-12-27%20070040.png)

---

## 🎯 Problem Statement

Traditional food-ordering applications often require users to navigate multiple pages, apply filters manually, and search through large restaurant menus.

This becomes especially inconvenient for users with:

- Specific dietary preferences.
- Food allergies and ingredient restrictions.
- Budget limitations.
- Preparation-time requirements.
- Difficulty finding suitable meals quickly.

**The challenge:** How can conversational AI make food discovery and ordering more intuitive, personalized, and user-controlled?

## 💡 Our Solution

Twiggy Genie introduces a conversational AI interface that allows users to describe their food requirements in natural language.

Instead of manually navigating multiple filters, users can simply ask:

- "Find vegetarian restaurants near me in Bengaluru."
- "Suggest something spicy under ₹300."
- "I am allergic to peanuts. Recommend suitable food."
- "Show me dishes that can be prepared within 30 minutes."
- "Add this dish to my cart."
- "Show my final order and ask for confirmation."

The AI assistant understands the request, identifies the required operations, interacts with structured backend tools, and returns relevant results.

---

## ✨ Key Features

### 1. Conversational Restaurant Discovery
- Natural-language restaurant search.
- City-based restaurant discovery.
- Restaurant details, cuisine, ratings, and price ranges.
- Context-aware food discovery.

### 2. Personalized Food Recommendations
- Vegetarian and non-vegetarian preferences.
- Budget-based recommendations.
- Spice-level preferences.
- Preparation-time constraints.
- Personalized recommendations based on user profiles.

### 3. Allergy-Aware Food Filtering
- Consider user allergy information.
- Filter dishes using available ingredient and allergen data.
- Validate dish eligibility before adding it to the cart.
- Prevent known allergen conflicts from entering the ordering workflow.

*Allergy filtering depends on the accuracy and completeness of the available menu and ingredient data. It is not a substitute for independent verification with a restaurant.*

### 4. Intelligent Shopping Cart
- Add food items to the cart.
- Manage item quantities.
- Retrieve cart information.
- Calculate order totals.
- Generate order previews.

### 5. Confirmation-Based Order Placement
- Display the final order summary.
- Require explicit user confirmation.
- Keep recommendations, cart operations, and order placement as separate operations.
- Avoid placing orders without user approval.

### 6. Order Management
- View order history.
- Retrieve individual order details.
- Cancel eligible orders.

### 7. MCP-Based Tool Integration
- Integrate application capabilities through the Model Context Protocol.
- Use structured tools for backend operations.
- Connect AI reasoning with application functionality.
- Separate conversational interaction from business logic.

---

## 🏗️ System Architecture

Twiggy Genie follows a modular architecture that separates the frontend, backend API, AI agent, MCP integration, and database.

```text
                       USER
                         |
                         v
                NEXT.JS FRONTEND
                 React + TypeScript
                         |
                         v
                  EXPRESS API
                         |
                +--------+--------+
                |                 |
                v                 v
             AI AGENT        API ROUTES
                |                 |
                v                 v
           GEMINI API       BUSINESS LOGIC
           TOOL CALLING           |
                |                 |
                +--------+--------+
                         |
                         v
                   MCP SERVER
                         |
                         v
                 STRUCTURED TOOLS
                         |
                         v
                   PRISMA ORM
                         |
                         v
                  POSTGRESQL
                    (NEON)
```

### Architecture Components

| Component | Responsibility |
|---|---|
| Next.js | User interface and frontend application |
| Express.js | Backend API and application logic |
| Google Gemini | Natural-language understanding and tool calling |
| MCP | Standardized integration with application tools |
| Prisma | Database access and ORM |
| PostgreSQL | Persistent application data |
| Zod | Schema and input validation |

---

## 🧠 AI Engineering Approach

Twiggy Genie is designed around the idea that an AI assistant should do more than generate text.

It should understand user intent and interact with real application functionality.

### Natural Language Understanding

The Gemini-powered agent interprets requests involving:

- Restaurant discovery.
- Food recommendations.
- Dietary restrictions.
- Allergy constraints.
- Cart operations.
- Order management.

### Tool-Based Execution

Based on the user's request, the assistant uses relevant structured application tools to perform operations.

For example:

```text
User Request
     |
     v
Intent Understanding
     |
     v
Constraint Extraction
     |
     v
Relevant Tool Selection
     |
     v
Backend Execution
     |
     v
Structured Result
     |
     v
Conversational Response
```

### Safe Ordering Workflow

Order placement follows a controlled workflow:

1. Understand the ordering request.
2. Retrieve suitable restaurants and menu items.
3. Validate the selected dish against available dietary and allergy information.
4. Add the selected dish to the cart.
5. Retrieve cart details and calculate the total.
6. Generate an order preview.
7. Request explicit confirmation.
8. Place the order only after confirmation.

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React.js, TypeScript |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| AI Model | Google Gemini API |
| AI Integration | Gemini Tool Calling |
| Agent Communication | Model Context Protocol (MCP) |
| Database | PostgreSQL, Neon |
| ORM | Prisma |
| Validation | Zod |
| Testing | Vitest, Supertest, Playwright |
| Version Control | Git, GitHub |

---

## 📂 Project Structure

```text
twiggy-genie/
│
├── apps/
│   ├── web/                  # Next.js frontend
│   │
│   ├── api/                  # Express backend API
│   │   └── src/
│   │       └── modules/      # Application modules
│   │
│   └── mcp-server/           # MCP server
│       └── src/
│
├── packages/                 # Shared workspace packages
│
├── prisma/
│   ├── migrations/
│   └── schema.prisma         # Database schema
│
├── dataset/                  # Restaurant and dish datasets
│
├── evals/                    # AI evaluation framework
│
├── docs/
│   └── screenshots/          # Application screenshots
│
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## ⚙️ Local Installation and Setup

Follow these steps to run Twiggy Genie on your local machine.

### Prerequisites

- Node.js 22.x
- npm
- Git
- PostgreSQL database or Neon PostgreSQL
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/amritamishra01/twiggy-genie.git

cd twiggy-genie
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root using `.env.example` as a reference.

```env
DATABASE_URL=your_postgresql_connection_string

JWT_SECRET=your_jwt_secret

GEMINI_API_KEY=your_gemini_api_key

API_BASE_URL=http://localhost:5000

MCP_SERVER_URL=http://localhost:5001/mcp

FRONTEND_URL=http://localhost:3000

NODE_ENV=development
```

Create `apps/web/.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:5000
```

**Security:** Never commit `.env` or `.env.local` files. Keep API keys, database credentials, and authentication secrets private.

### 4. Generate Prisma Client

```bash
npx prisma generate
```

### 5. Apply Database Migrations

```bash
npx prisma migrate deploy
```

Make sure the database connection is configured and accessible.

### 6. Start the Backend API

Open a terminal:

```bash
npm run dev --workspace=api
```

API URL:

`http://localhost:5000`

### 7. Start the MCP Server

Open another terminal:

```bash
npm run dev --workspace=mcp-server
```

MCP server:

`http://localhost:5001`

### 8. Start the Frontend

Open another terminal:

```bash
npm run dev:web
```

Open your browser:

`http://localhost:3000`

Twiggy Genie is now ready to use locally.

---

## 🧪 Testing and Evaluation

The project includes automated testing and an evaluation framework to assess application functionality and AI behaviour.

### Testing Technologies

- **Vitest:** Unit testing.
- **Supertest:** API testing.
- **Playwright:** Browser-based testing.
- **Custom evaluation runner:** Conversational intent evaluation.

### Tested Application Workflows

- User signup and login.
- Restaurant discovery.
- Menu retrieval.
- Cart management.
- Order preview and confirmation.
- Order history and order details.
- Order cancellation.
- Dietary preference handling.
- Allergy-aware food filtering.

The evaluation framework also contains structured conversational scenarios to assess how the assistant responds to different user intents.

---

## 🚀 Future Scope

Twiggy Genie can be extended with:

- Production deployment of the frontend, API, and MCP server.
- Real-time order tracking.
- Payment gateway integration.
- More restaurant and menu data sources.
- Improved recommendation quality through user feedback.
- More comprehensive ingredient and allergen verification.
- Expanded automated AI evaluation.
- Production monitoring, logging, and observability.

---

## 🎯 Project Vision

Twiggy Genie demonstrates how conversational AI, tool calling, structured backend operations, and MCP integration can work together to create a practical AI-powered application.

The objective is to move beyond a chatbot that simply recommends food and build an assistant that can understand user requirements, execute application operations, and preserve user control over important actions.

**Discover food. Personalize choices. Order with confidence.**

---

## 👩‍💻 Author

**Amrita Mishra**

GitHub: [@amritamishra01](https://github.com/amritamishra01)

Project Repository: [github.com/amritamishra01/twiggy-genie](https://github.com/amritamishra01/twiggy-genie)

---

*Built with ❤️ using TypeScript, Gemini AI, MCP, and modern web technologies.*
