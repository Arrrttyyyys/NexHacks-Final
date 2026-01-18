# PolyPilot

A production-ready prediction market intelligence platform built with React, Express, and TypeScript. PolyPilot provides AI-powered market analysis, real-time data visualization, strategy building, and intelligent insights for prediction markets.

## 🚀 Features

### Core Capabilities
- **AI-Powered Chatbot**: Interactive market analysis assistant with conversation history and context management
- **Real-Time Market Data**: Live market prices, orderbooks, and ticker information from Polymarket
- **Strategy Builder**: Visual strategy creation and optimization tools with scenario analysis
- **Market Visualization**: Interactive graphs and network analysis for market relationships
- **News Aggregation**: Automated news fetching, compression, and analysis
- **AI Analysis Generation**: Automated thesis generation and market insights
- **Authentication System**: Secure user authentication with JWT tokens
- **Chat Persistence**: Save and manage conversation threads with token savings tracking

### Technical Features
- **SPA Routing**: React Router 6 with protected routes
- **Type-Safe API**: Shared TypeScript interfaces between client and server
- **Hot Reload**: Full hot reload for both client and server during development
- **Modern UI**: Radix UI components with TailwindCSS styling
- **Database Integration**: PostgreSQL database with connection pooling
- **Production Ready**: Optimized builds with multiple deployment options

## 📋 Prerequisites

- **Node.js**: v18 or higher
- **pnpm**: v10.14.0 or higher (recommended package manager)
- **PostgreSQL**: Database server (local or remote)
- **Environment Variables**: See [Environment Setup](#environment-setup)

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd builderUI
   ```

2. **Install dependencies**
   ```bash
   pnpm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Set up the database**
   - Ensure PostgreSQL is running
   - Create a database for the application
   - Update `DATABASE_URL` in your `.env` file

## ⚙️ Environment Setup

Create a `.env` file in the root directory with the following variables:

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/dbname
DATABASE_SSL_REJECT_UNAUTHORIZED=false  # Set to false for local development

# Authentication
JWT_SECRET=your-secret-key-here

# API Configuration
PING_MESSAGE=ping

# Optional: External API keys
# POLYMARKET_API_KEY=your-key-here
```

## 🏃 Development

### Start Development Server

```bash
pnpm dev
```

This starts both the frontend and backend on a single port (default: `http://localhost:8080`).

- **Frontend**: Served by Vite dev server
- **Backend**: Express API integrated with Vite middleware
- **Hot Reload**: Both client and server code reload automatically on changes

### Available Scripts

```bash
pnpm dev          # Start development server (client + server)
pnpm build        # Production build (client + server)
pnpm start        # Start production server
pnpm test         # Run Vitest tests
pnpm typecheck    # TypeScript validation
pnpm format.fix   # Format code with Prettier
```

## 📁 Project Structure

```
builderUI/
├── client/                 # React SPA frontend
│   ├── pages/             # Route components
│   │   ├── Index.tsx      # Landing page
│   │   ├── ChatbotHome.tsx
│   │   ├── ChatbotThread.tsx
│   │   ├── StrategyMap.tsx
│   │   ├── Login.tsx
│   │   ├── Signup.tsx
│   │   └── Profile.tsx
│   ├── components/        # React components
│   │   ├── ui/           # Pre-built UI component library
│   │   ├── ChatShell.tsx
│   │   ├── ChatSidebar.tsx
│   │   ├── MarketCard.tsx
│   │   ├── OrderbookLadder.tsx
│   │   └── ...
│   ├── hooks/            # Custom React hooks
│   ├── lib/              # Utilities and API clients
│   │   ├── api/          # API client functions
│   │   ├── auth.ts       # Authentication utilities
│   │   └── utils.ts      # Helper functions
│   └── global.css        # TailwindCSS theming
│
├── server/               # Express API backend
│   ├── index.ts          # Main server setup
│   ├── db.ts             # Database connection
│   └── routes/           # API route handlers
│       ├── auth.ts       # Authentication routes
│       ├── chats.ts      # Chat management routes
│       ├── chatbot-search.ts
│       ├── market-news.ts
│       ├── market-prices.ts
│       └── ...
│
├── shared/               # Shared code between client & server
│   ├── api.ts            # Shared TypeScript interfaces
│   └── polypilot-ui.ts   # UI-related shared types
│
└── data/                # Database files (if using SQLite)
```

## 🗺️ Routing

Routes are defined in `client/App.tsx`:

- `/` - Landing page
- `/login` - User login
- `/signup` - User registration
- `/profile` - User profile (protected)
- `/chatbot` - Chatbot home (protected)
- `/chatbot/:chatId` - Individual chat thread (protected)
- `/strategy-map` - Strategy visualization (protected)

Protected routes require authentication via JWT tokens.

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/signup` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update user profile
- `PUT /api/auth/password` - Update password

### Chat Management
- `GET /api/chats` - List all chats
- `POST /api/chats` - Create new chat
- `GET /api/chats/:id` - Get chat details
- `DELETE /api/chats/:id` - Delete chat
- `GET /api/chats/:id/messages` - List messages in chat
- `POST /api/chats/:id/messages` - Create message
- `GET /api/chats/summary` - Get chat summary
- `POST /api/chats/:id/token-savings` - Add token savings

### Market & Analysis
- `POST /api/chatbot-search` - Search chatbot
- `POST /api/fetch-news` - Fetch news articles
- `POST /api/market-news` - Get market news
- `POST /api/market-news-compress` - Compress market news
- `POST /api/market-prices` - Get market prices
- `POST /api/generate-thesis` - Generate market thesis
- `POST /api/generate-ai-analysis` - Generate AI analysis
- `POST /api/insight-graph` - Generate insight graph
- `POST /api/compress` - Compress content

### Utility
- `GET /api/ping` - Health check
- `GET /api/demo` - Demo endpoint

## 🎨 Styling

The project uses **TailwindCSS 3** for styling:

- **Theme Configuration**: `client/global.css` and `tailwind.config.ts`
- **UI Components**: Pre-built component library in `client/components/ui/`
- **Utility Function**: `cn()` combines `clsx` + `tailwind-merge` for conditional classes

```typescript
import { cn } from "@/lib/utils";

className={cn(
  "base-classes",
  { "conditional-class": condition },
  props.className
)}
```

## 🧪 Testing

Run tests with Vitest:

```bash
pnpm test
```

## 🏗️ Building for Production

```bash
pnpm build
```

This creates:
- **Client build**: `dist/spa/` - Static assets for the React app
- **Server build**: `dist/server/` - Compiled Express server

### Running Production Build

```bash
pnpm start
```

## 🚢 Deployment

### Netlify

The project includes Netlify configuration in `netlify/`:

- Serverless functions support
- Automatic builds and deployments

### Vercel

Compatible with Vercel deployment:

- Configure build command: `pnpm build`
- Output directory: `dist/spa`

### Self-Hosted

1. Build the application: `pnpm build`
2. Set environment variables on your server
3. Run: `pnpm start`
4. Serve static files from `dist/spa/` through your web server
5. Proxy API requests to the Express server

## 🛡️ Type Safety

The project uses TypeScript throughout:

- **Client**: Full type safety in React components
- **Server**: Typed Express routes and handlers
- **Shared Types**: Import from `@shared/api` for consistent types

```typescript
import { AuthUser, AuthResponse } from '@shared/api';
```

## 📦 Key Dependencies

### Frontend
- React 18 + React Router 6
- TypeScript
- Vite
- TailwindCSS 3
- Radix UI components
- TanStack Query (React Query)
- Lucide React icons
- Recharts for data visualization
- Three.js for 3D visualizations

### Backend
- Express 5
- PostgreSQL (via `pg`)
- JWT authentication
- bcryptjs for password hashing
- Cheerio for web scraping

### Development
- Vitest for testing
- Prettier for code formatting
- TypeScript for type checking

## 🔐 Security Considerations

- Passwords are hashed using bcryptjs
- JWT tokens for authentication
- Protected routes require valid tokens
- CORS enabled for API access
- Environment variables for sensitive configuration
- SQL injection protection via parameterized queries

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Run tests: `pnpm test`
4. Run type checking: `pnpm typecheck`
5. Format code: `pnpm format.fix`
6. Submit a pull request

## 📝 License

[Add your license here]

## 🙏 Acknowledgments

Built on the Fusion Starter template with modern web technologies and best practices.

