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
npm run dev                       # Start API and Web concurrently (WITHOUT auth)
npm run dev:auth                  # Start API and Web with Keycloak authentication
npm run dev:api                   # Start API only (without auth)
npm run dev:api:auth              # Start API only (with Keycloak auth)
npm run dev:web                   # Start Web only (without auth)
npm run dev:web:auth              # Start Web only (with Keycloak auth)
npm run build                     # Build all packages
npm run test                      # Run all tests
npm run docker:up                 # Start PostgreSQL + Keycloak
npm run docker:down               # Stop Docker services
npm run keycloak:setup            # Setup Keycloak realm and users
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

### Docker Build et Déploiement
```bash
# Build de l'image Docker unique (API + Web)
./docker/build-docker.sh                  # Build simple
./docker/build-docker.sh --tag v1.0.0     # Avec tag personnalisé
./docker/test-docker-local.sh             # Test local de l'image

# Docker Compose profiles
docker-compose up -d                      # PostgreSQL only
docker-compose --profile dev up -d        # PostgreSQL + pgAdmin
docker-compose --profile auth up -d       # PostgreSQL + Keycloak
docker-compose --profile full up -d       # All services including API/Web containers
```

### Docker Build (Single Image Deployment)

The project supports building a single Docker image containing both API and Web:

```bash
# Build with defaults
./build-docker.sh

# Build with custom tag
./build-docker.sh --name cmdb-prod --tag v1.2.3

# Build with custom base href (for subdirectory deployment)
./build-docker.sh --base-href /cmdb/

# Test the image locally
./test-docker-local.sh

# Production deployment
docker-compose -f docker-compose.prod.yml up -d
```

**Docker Architecture:**
- Multi-stage build optimizes image size (~150MB)
- Web app is built and served by Express from `/public`
- Supports dynamic BASE_HREF configuration via environment variable
- Automatic SPA routing (non-API routes → index.html)

**Key Docker Files:**
- `Dockerfile` - Multi-stage build configuration
- `docker-compose.prod.yml` - Production deployment stack
- `build-docker.sh` - Build script with options
- `test-docker-local.sh` - Local testing script
- `.dockerignore` - Optimized build context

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

### Development Modes

**Without Authentication** (`npm run dev`):
- API: Uses `NODE_ENV=development.noauth` to bypass JWT validation
- Web: No authentication required
- Fastest for local development and testing

**With Keycloak Authentication** (`npm run dev:auth`):
- API: JWT validation enabled, requires valid tokens from Keycloak
- Web: `VITE_AUTH_MODE=keycloak` for full OAuth2/OIDC flow
- Requires Keycloak to be running (`npm run docker:up`)

### Development Users (Keycloak)

Authentication uses **email address**, not username:

| Email | Password | Username | Keycloak Role | Access Level |
|-------|----------|----------|---------------|--------------|
| `admin@cmdb.local` | `admin123` | admin.test | `cmdb-admin` | Full access (CRUD + delete + admin) |
| `user@cmdb.local` | `user123` | user.test | `cmdb-user` | Standard access (CRUD) |
| `readonly@cmdb.local` | `readonly123` | readonly.test | `cmdb-readonly` | Read-only access |

### Keycloak Roles and Groups Configuration

**Roles** (automatically assigned to users):
- `cmdb-admin`: Full administrative privileges
- `cmdb-user`: Standard user with CRUD operations
- `cmdb-readonly`: Read-only access to all resources

**Groups** (created but not assigned by default):
- `CMDB-Administrators`: Admin group (can be used for LDAP/AD integration)
- `CMDB-Users`: Standard users group
- `CMDB-Readers`: Read-only users group

### Permission Mapping

The application maps Keycloak roles to internal permissions in `/packages/web/src/services/auth.service.ts`:

```typescript
'cmdb-admin' → ['ci:create', 'ci:read', 'ci:update', 'ci:delete', 'ci:admin', 
                'class:manage', 'relation:manage', 'relation:create', 
                'relation:read', 'relation:update', 'relation:delete', 'admin:read']
'cmdb-user' → ['ci:admin', 'ci:create', 'ci:read', 'ci:update', 
               'relation:create', 'relation:read', 'relation:update']
'cmdb-readonly' → ['ci:read', 'relation:read']
```

**Important**: After running `npm run keycloak:setup`, roles are automatically assigned to test users. For production, configure role mappings through Keycloak admin console or integrate with your organization's identity provider.

### API Authentication
- **Development without auth**: `NODE_ENV=development.noauth`
- **Development with auth**: Standard development mode with JWT validation
- **Production**: JWT/OIDC with multiple providers (Keycloak, Azure AD)
- **Testing**: Use `npm run token:all` to generate test tokens

### Web Authentication Modes
- `VITE_AUTH_MODE=disabled` - No authentication (default for `npm run dev`)
- `VITE_AUTH_MODE=mock` - Simulated authentication (testing)
- `VITE_AUTH_MODE=keycloak` - Full Keycloak authentication (used by `npm run dev:auth`)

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
- `/docker-compose.prod.yml` - Production deployment with single image
- `/Dockerfile` - Multi-stage build for API + Web
- `/packages/api/.env` - API configuration (create from .env.example)
- `/packages/api/src/config/environment.ts` - Environment validation
- `/packages/web/.env` - Web configuration

### Database Scripts
- `/packages/api/reset-db.sh` - Database reset script
- `/packages/api/scripts/init-db.sql` - Initial database setup
- `/packages/api/migrations/` - Database migration files

### API Key Files
- `src/server.ts` - Server entry point
- `src/app.ts` - Express configuration with static file serving
- `src/utils/initialization.ts` - Shared initialization logic
- `src/services/HistoryService.ts` - Centralized historization
- `src/middleware/auth.ts` - JWT authentication

### Web Key Files
- `src/main.tsx` - Application entry point
- `src/App.tsx` - Root component with routing
- `src/services/` - API service contracts
- `src/stores/authStore.ts` - Authentication state
- `vite.config.ts` - Vite configuration with BASE_HREF support

## Development Workflow

1. **Initial Setup**: 
   - Run `npm install` at root
   - Start Docker services: `npm run docker:up`
   - Configure API: `cd packages/api && npm run config:setup:dev`

2. **Daily Development**:
   - Start services: `npm run dev` (without auth) or `npm run dev:auth` (with Keycloak)
   - API runs on http://localhost:3000
   - Web runs on http://localhost:5173
   - pgAdmin available on http://localhost:8082
   - Keycloak available on http://localhost:8080 (when using auth mode)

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
- `BASE_HREF` - Base path for web deployment (Docker only)

### Critical Web Variables
- `VITE_API_BASE_URL` - API endpoint
- `VITE_AUTH_MODE` - Authentication mode
- `VITE_KEYCLOAK_URL` - Keycloak server URL
- `VITE_KEYCLOAK_REALM` - Keycloak realm
- `VITE_KEYCLOAK_CLIENT_ID` - Keycloak client ID