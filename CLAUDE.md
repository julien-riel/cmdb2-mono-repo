# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

CMDB2 is a Configuration Management Database monorepo with:
- **API**: TypeScript/Express REST API with PostgreSQL (EAV model)
- **Web**: React 18 SPA with Ant Design UI components
- **Architecture**: NPM workspaces monorepo with Docker compose infrastructure

## Common Development Commands

### Quick Start
```bash
# 1. Start infrastructure (PostgreSQL, Keycloak, pgAdmin)
npm run docker:up                 # or: docker-compose --profile dev --profile auth up -d

# 2. Setup API configuration (first time only)
cd packages/api
npm run config:setup:dev          # or copy .env.example to .env

# 3. Start development servers
npm run dev                       # Starts both API (port 3000) and Web (port 5173)
```

### Root-Level Commands
```bash
npm run dev                       # Start API and Web concurrently
npm run dev:api                   # Start API only
npm run dev:web                   # Start Web only
npm run build                     # Build all packages
npm run test                      # Run all tests
npm run docker:up                 # Start PostgreSQL + Keycloak
npm run docker:down               # Stop Docker services
```

### API Development (packages/api)
```bash
npm run dev                       # Development server with hot reload
npm run dev:no-rate-limit         # Development without rate limiting
npm run test                      # Run 76 Jest tests
npm run test:serial               # Sequential test execution (avoids DB conflicts)
npm run test:cleanup              # Clean up test databases
npm run build                     # Compile TypeScript
npm run lint:format               # Format and lint code
npm run token:all                 # Generate test JWT tokens
npm run keycloak:setup            # Setup Keycloak configuration
./reset-db.sh                     # Reset database completely (drops and recreates)
npm run migrate:up                # Apply database migrations
npm run data:populate             # Populate sample data
```

### Web Development (packages/web)
```bash
npm run dev                       # Vite dev server (port 5173)
npm run build                     # Production build
npm test                          # Vitest unit tests
npm run test:watch                # Vitest watch mode
npm run test:e2e                  # Playwright E2E tests
npm run lint                      # ESLint
npm run format                    # Prettier formatting
npm run typecheck                 # TypeScript type checking
npm run generate:types            # Generate types from OpenAPI spec
```

### Docker Profiles
```bash
docker-compose up -d                      # PostgreSQL only
docker-compose --profile dev up -d        # PostgreSQL + pgAdmin
docker-compose --profile auth up -d       # PostgreSQL + Keycloak
docker-compose --profile full up -d       # All services including API/Web containers
```

## High-Level Architecture

### API Architecture (packages/api/)

**Layered Architecture:**
```
Controllers → Services → Models → Database
     ↓            ↓         ↓
  Validation  Business   History
  Middleware    Logic    Tracking
```

**Key Components:**
- **Models**: Data access layer with automatic historization
- **Services**: Business logic (HistoryService, JWTService, CIService)
- **Controllers**: HTTP request/response handling
- **Middleware**: Authentication, validation, rate limiting, history context
- **Database**: PostgreSQL with EAV model, automatic migrations on startup

**Important Patterns:**
- All CI and relation operations are automatically historized
- EAV model for flexible attribute management
- Transitive relationship queries with configurable depth
- Role-based access control (Admin, User, ReadOnly)
- Environment-based configuration with validation

### Web Architecture (packages/web/)

**Component Structure:**
```
Pages → Components → Services → API
  ↓         ↓           ↓
Router   Zustand    TanStack
         Store       Query
```

**Key Patterns:**
- **Data Fetching**: TanStack Query for caching and synchronization
- **State Management**: Zustand for auth state
- **UI Components**: Ant Design components with custom wrappers
- **API Integration**: Generated types from OpenAPI spec
- **Testing**: Vitest for unit tests, Playwright for E2E

## Database & Migration System

- **Schema**: `cmdb` schema with EAV model
- **Migrations**: Automatic on server startup via `node-pg-migrate`
- **Tables**: ci, ci_class, ci_attr_def, ci_attr_val, ci_rel, ci_rel_type, ci_history, ci_rel_history
- **Historization**: Automatic change tracking for all CRUD operations
- **Test Databases**: Isolated databases for testing (auto-cleanup available)

## Authentication Configuration

### API Authentication
- **Development**: Set `SKIP_JWT=true` in .env to bypass
- **Production**: JWT/OIDC with multiple providers (Keycloak, Azure AD)
- **Testing**: Use `npm run token:all` to generate test tokens

### Web Authentication Modes
- `VITE_AUTH_MODE=disabled` - No authentication (development)
- `VITE_AUTH_MODE=mock` - Simulated authentication (testing)
- `VITE_AUTH_MODE=keycloak` - Production authentication

## Testing Strategy

### API Testing
- **Unit Tests**: Services and utilities
- **Integration Tests**: Database operations with historization
- **Performance Tests**: Automatic validation (<5ms for history operations)
- **Test Command**: `npm run test` (76 tests)
- **Serial Execution**: `npm run test:serial` to avoid DB conflicts

### Web Testing
- **Unit Tests**: Components and hooks with Vitest
- **E2E Tests**: Critical workflows with Playwright
- **Coverage**: `npm run test:coverage`
- **Test Files**: `*.test.ts`, `*.test.tsx` in `__tests__` directories

## Code Quality Standards

### TypeScript Configuration
- Strict mode enabled in both packages
- Relative imports (avoid path aliases)
- Compile target: ES2020 (API), ESNext (Web)

### Formatting (Prettier)
- **API**: 2 spaces, single quotes, 120 char width, trailing commas
- **Web**: 2 spaces, single quotes, 100 char width, no semicolons

### Linting
- ESLint configured for TypeScript
- React-specific rules for Web package
- Run `npm run lint:fix` to auto-fix issues

## Important Files & Locations

### Configuration Files
- `/docker-compose.yml` - Infrastructure services
- `/packages/api/.env` - API configuration (create from .env.example)
- `/packages/api/src/config/environment.ts` - Environment validation
- `/packages/web/.env` - Web configuration

### Database Scripts
- `/packages/api/reset-db.sh` - Database reset script
- `/packages/api/scripts/init-db.sql` - Initial database setup
- `/packages/api/migrations/` - Database migration files

### API Key Files
- `src/server.ts` - Server entry point
- `src/utils/initialization.ts` - Shared initialization logic
- `src/services/HistoryService.ts` - Centralized historization
- `src/middleware/auth.ts` - JWT authentication

### Web Key Files
- `src/main.tsx` - Application entry point
- `src/App.tsx` - Root component with routing
- `src/services/` - API service contracts
- `src/stores/authStore.ts` - Authentication state

## Development Workflow

1. **Initial Setup**: 
   - Run `npm install` at root
   - Start Docker services: `npm run docker:up`
   - Configure API: `cd packages/api && npm run config:setup:dev`

2. **Daily Development**:
   - Start services: `npm run dev` (from root)
   - API runs on http://localhost:3000
   - Web runs on http://localhost:5173
   - pgAdmin available on http://localhost:8082

3. **Before Committing**:
   - Run tests: `npm test`
   - Check linting: `npm run lint`
   - Format code: `npm run format`

4. **Database Changes**:
   - Create migration: `npm run migrate:create <name>`
   - Apply migrations: `npm run migrate:up`
   - Reset if needed: `./reset-db.sh`

## API Endpoints Structure

- `/api/health` - Health check
- `/api/ci/*` - Configuration Items CRUD
- `/api/ci/:id/relations` - Direct relations
- `/api/ci/:id/relations/transitive?depth=N` - Transitive relations
- `/api/ci/:id/history` - CI change history
- `/api/classes/*` - CI class management
- `/api/relation-types/*` - Relation type management
- `/api/relations/*` - Relationship CRUD
- `/api/environments` - Environment metadata

## Environment Variables

### Critical API Variables
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - JWT signing secret
- `SKIP_JWT` - Bypass authentication (dev only)
- `NODE_ENV` - Environment (development/production)

### Critical Web Variables
- `VITE_API_BASE_URL` - API endpoint
- `VITE_AUTH_MODE` - Authentication mode
- `VITE_KEYCLOAK_URL` - Keycloak server URL
- `VITE_KEYCLOAK_REALM` - Keycloak realm
- `VITE_KEYCLOAK_CLIENT_ID` - Keycloak client ID