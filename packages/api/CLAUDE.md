# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a **CMDB (Configuration Management Database)** REST API built with TypeScript, Express, and PostgreSQL. It provides a comprehensive framework for managing IT infrastructure configuration items with their relationships and attributes using a flexible Entity-Attribute-Value (EAV) model.

**Key Features:**

- Complete CI lifecycle management with automatic historization
- JWT/OIDC authentication with multi-provider support (Keycloak, Azure AD)
- Environment-based configuration management with validation
- Comprehensive test suite (76 tests) with performance validation
- Production-ready with security, logging, and monitoring

## Common Development Commands

### Development & Testing

- `npm run dev` - Start development server with hot reload (requires PostgreSQL)
- `npm run dev:no-rate-limit` - Start development server without rate-limiting (recommended for load testing)
- `npm run test` - Run Jest tests (76 tests total)
- `npm run test:serial` - Run tests sequentially to avoid DB conflicts
- `npm run test:cleanup` - Clean up test databases
- `npm run build` - Compile TypeScript to JavaScript
- `npm run start` - Start production server (runs config validation first)
- `npm run type-check` - Run TypeScript type checking without compilation
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Auto-fix linting issues
- `npm run format` - Format code with Prettier
- `npm run format:check` - Check code formatting without fixing
- `npm run lint:format` - Format code and fix linting issues (recommended)

### Configuration Management

- `npm run config:setup` - Interactive configuration setup
- `npm run config:setup:dev` - Setup development configuration
- `npm run config:setup:prod` - Setup production configuration
- `npm run config:validate` - Validate current configuration

### Authentication & Tokens (Development)

- `npm run token:admin` - Generate admin token for testing
- `npm run token:user` - Generate user token for testing
- `npm run token:readonly` - Generate readonly token for testing
- `npm run token:all` - Generate all token types
- `npm run token:jwks` - Generate JWKS for local testing

### Keycloak Integration

- `npm run keycloak:setup` - Setup Keycloak configuration
- `npm run keycloak:start` - Start Keycloak container
- `npm run keycloak:stop` - Stop Keycloak container
- `npm run keycloak:token:admin` - Get Keycloak admin token
- `npm run keycloak:token:user` - Get Keycloak user token
- `npm run keycloak:token:readonly` - Get Keycloak readonly token

### Database Management

- `npm run docker:up` - Start PostgreSQL with Docker Compose (includes sample data)
- `npm run docker:down` - Stop Docker services
- `npm run docker:logs` - View PostgreSQL logs
- `./reset-db.sh` - **Reset database completely** (drops and recreates cmdb database)
- `npm run migrate:up` - Apply pending migrations
- `npm run migrate:down` - Rollback last migration
- `npm run migrate:status` - Check migration status (dry-run)
- `npm run migrate:create <name>` - Create new migration

### Development Setup

1. Install dependencies: `npm install`
2. Setup configuration: `npm run config:setup:dev` (or copy `.env.example` to `.env`)
3. Start database: `npm run docker:up` (Docker Compose is typically kept running all day)
4. Start API: `npm run dev` (migrations run automatically)
5. For authentication testing: `npm run token:all` (generates test tokens)
6. To reset database: `./reset-db.sh` (when you need a clean slate)

**Note**: In development, authentication can be bypassed by setting `SKIP_JWT=true` in `.env`

## Architecture Overview

### Application Structure

The API follows a layered architecture:

```
src/
├── server.ts        # Server entry point with lifecycle management
├── app.ts           # Express application configuration
├── config/          # Database, logging, authentication, and migration configuration
│   ├── auth.ts      # JWT/OIDC authentication configuration
│   ├── environment.ts # Environment-based configuration management
│   └── ...
├── types/           # TypeScript type definitions
│   ├── auth.ts      # Authentication types (JWTPayload, UserRole, etc.)
│   ├── history.ts   # Historization system types
│   └── ...
├── models/          # Data access layer (PostgreSQL queries with historization)
├── services/        # Business logic layer
│   ├── HistoryService.ts # Centralized historization service
│   ├── JWTService.ts     # JWT validation and processing
│   └── ...
├── controllers/     # HTTP request/response handling
├── routes/          # Express route definitions
├── middleware/      # Express middlewares
│   ├── auth.ts      # JWT authentication middleware
│   ├── historyContext.ts # History context tracking
│   ├── rateLimit.ts # Rate limiting configuration
│   └── ...
└── utils/           # Shared utilities (EAV, initialization, history)
```

### Database Schema (EAV Model)

- **ci_class** - CI class hierarchy with inheritance
- **ci_attr_def** - Attribute definitions with strong typing
- **ci** - Configuration Item instances
- **ci_attr_val** - Attribute values (typed columns: val_string, val_int, etc.)
- **ci_rel_type** - Relationship type definitions
- **ci_rel** - CI relationships
- **ci_history** - Configuration Item change audit trail
- **ci_rel_history** - CI relationship change audit trail
- **ci_environment** - Environment categorization

### Historization System

The CMDB includes a comprehensive historization system that automatically tracks all changes to Configuration Items and their relationships.

#### Architecture Overview

- **Centralized Service**: `HistoryService` manages all historization operations
- **Transparent Integration**: Automatic history recording in `CIModel` and `RelationModel`
- **Transaction Safety**: Full ACID compliance with rollback support
- **Performance Optimized**: <5ms per operation, handles concurrent access
- **Change Detection**: Intelligent filtering of significant vs. technical changes

#### Key Components

- **History Tables**: `ci_history` and `ci_rel_history` with complete change tracking
- **History Service**: Centralized `HistoryService` with transaction support
- **Utilities**: Change detection, diff computation, and state extraction in `src/utils/history.ts`
- **Types**: Comprehensive TypeScript definitions in `src/types/history.ts`

#### Features

- **Automatic Tracking**: All CRUD operations are automatically historized
- **Rich Context**: Stores old/new values, user information, and timestamps
- **Relationship Preservation**: History is maintained even after entity deletion
- **Query Support**: Pagination, filtering, and search capabilities
- **Cleanup Tools**: Maintenance functions for old history management

### Migration System

- Uses `node-pg-migrate` for database versioning
- Migrations run automatically on server startup via `src/utils/initialization.ts`
- Located in `migrations/` directory with timestamped files
- Three main migrations: schema, classes data, relations data
- Shared initialization logic between server and tests

## Key Technical Details

### TypeScript Configuration

- Strict mode enabled with comprehensive type checking
- Compiled to CommonJS in `dist/` directory
- Use relative imports (avoid path aliases for better build compatibility)

### Request Flow

1. Express middleware (CORS, helmet, timeout, logging, rate limiting)
2. Authentication middleware (JWT validation when enabled)
3. History context middleware (user tracking for audit trail)
4. Route matching (`/api/*`)
5. Validation middleware (Joi schemas)
6. Controller methods
7. Service layer (business logic)
8. Model layer (database queries with automatic historization)
9. Error handling middleware

### EAV Implementation

- Typed attribute values stored in separate columns (val_string, val_int, val_numeric, etc.)
- Multi-value attributes supported via `is_multi` flag
- Strong validation based on `data_type` constraints
- Utility functions in `src/utils/eav.ts` for value handling

### API Endpoints Structure

- **Health & Info**: `/api/health`, `/api/` - API health and information
- **CI Management**: `/api/ci/*` - CRUD operations, search, history, relations
  - `/api/ci/:id/relations` - Direct relations of a CI
  - `/api/ci/:id/relations/transitive?depth=N` - Transitive relations with configurable depth
- **Relations**: `/api/relations/*` - Relationship management with full CRUD
  - `/api/relations/:id/history` - Relation change history
- **Classes**: `/api/classes/*` - Complete CI class management
  - Full CRUD operations, hierarchy view, attribute management
- **Relation Types**: `/api/relation-types/*` - Complete relation type management
  - Full CRUD operations with cardinality and directional constraints
- **Environments**: `/api/environments` - Environment metadata
- **History**: `/api/ci/:id/history`, `/api/relations/:id/history` - Change history (read-only)

### Authentication & Authorization

- **JWT/OIDC Support**: Multi-provider authentication (Keycloak, Azure AD, etc.)
- **Role-Based Access**: Admin, User, ReadOnly roles with appropriate permissions
- **Development Bypass**: `SKIP_JWT=true` for local development
- **Rate Limiting**: Configurable request rate limiting per IP/user
- **Token Validation**: JWKS-based signature verification with caching

### Using the Historization System

#### Automatic Historization

The historization system works transparently - no code changes needed for basic usage:

```typescript
// All of these operations are automatically historized
const ci = await CIModel.create({ class_id: 1, name: 'Server01' });
await CIModel.update(ci.ci_id, { name: 'Server01-Updated' });
await CIModel.delete(ci.ci_id);

const relation = await RelationModel.create({
  rel_type_id: 1,
  src_ci_id: ci1.ci_id,
  dst_ci_id: ci2.ci_id,
});
```

#### Manual History Recording

For custom operations or batch processing:

```typescript
import { HistoryService } from '../services/HistoryService';
import { HistoryOperation, HistoryEntityType } from '../types/history';

const historyService = new HistoryService(pool);

// Record single entry
await historyService.recordCIHistory(
  ciId,
  HistoryOperation.UPDATE,
  { name: 'Old Name' },
  { name: 'New Name' },
  { user_name: 'admin', request_id: 'req-123' },
);

// Record multiple entries in transaction
await historyService.recordMultipleHistory(
  [
    {
      entity_type: HistoryEntityType.CI,
      entity_id: ci1.ci_id,
      operation: HistoryOperation.CREATE,
      new_values: { name: 'CI 1' },
    },
    {
      entity_type: HistoryEntityType.CI,
      entity_id: ci2.ci_id,
      operation: HistoryOperation.CREATE,
      new_values: { name: 'CI 2' },
    },
  ],
  { user_name: 'batch-admin' },
);
```

#### Querying History

```typescript
// Get CI history
const ciHistory = await historyService.getCIHistory(ciId, 50, 0);

// Get relation history
const relHistory = await historyService.getRelationHistory(relId, 50, 0);

// Get combined history with filters
const history = await historyService.getHistory({
  entity_type: HistoryEntityType.CI,
  entity_id: ciId,
  operation: HistoryOperation.UPDATE,
  limit: 20,
  offset: 40,
});
```

#### Maintenance Operations

```typescript
// Cleanup old history (older than 90 days)
const deletedCount = await historyService.cleanupHistory(90);

// Generate transaction ID for correlation
const txId = historyService.generateTransactionId();
```

### Testing Setup

- **Jest Framework**: 76 tests total with ts-jest preset
- **Test Categories**: Unit, integration, performance, API endpoint tests
- **Database Isolation**: Each test uses isolated test database
- **Mock Authentication**: JWT mocking for authentication tests
- **Performance Validation**: Automatic validation of historization performance (<5ms)
- **Cleanup Utilities**: `npm run test:cleanup` for database cleanup
- **Sequential Execution**: `npm run test:serial` to avoid DB conflicts
- **Setup Files**: `src/test/setup.ts`, `src/test/globalSetup.ts`, `src/test/globalTeardown.ts`
- **Test Data**: Structured test data in `src/test/data/` directory

## Development Guidelines

### Database Operations

- All operations use transactions for consistency
- Schema is automatically created via migrations on startup
- Use `cmdb` schema prefix for all queries
- Leverage existing utility functions for EAV operations
- Database connection managed by `src/config/database.ts`

### Adding New Features

1. Define TypeScript interfaces in `src/types/`
2. Implement data access in `src/models/` (historization is automatic)
3. Add business logic in `src/services/`
4. Create controller methods in `src/controllers/`
5. Wire up routes in `src/routes/` with authentication middleware if needed
6. Add validation schemas using Joi
7. Write comprehensive tests including performance validation
8. Update OpenAPI documentation in `open-api.yaml`

### Working with Classes and Relations

The API provides complete CRUD operations for both CI classes and relation types:

```typescript
// Creating a new CI class via API
const newClass = await api.post('/api/classes', {
  name: 'LoadBalancer',
  description: 'Network load balancer',
  is_abstract: false,
  parent_class_id: 3, // Inherits from NetworkDevice
});

// Creating attributes for the class (to be implemented)
await api.post(`/api/classes/${newClass.data.class_id}/attributes`, {
  name: 'algorithm',
  data_type: 'string',
  is_required: true,
  allowed_values: ['round-robin', 'least-connections', 'ip-hash'],
});

// Getting transitive relations with configurable depth
const transitiveRels = await api.get(`/api/ci/1/relations/transitive?depth=3`);
```

### Configuration Management

- **Environment-based**: Use `src/config/environment.ts` for environment-specific settings
- **Validation**: All configuration is validated on startup
- **Scripts**: Use `npm run config:setup` for interactive configuration
- **Security**: Never commit secrets - use environment variables

### Authentication Implementation

- **Middleware**: Use `src/middleware/auth.ts` for route protection
- **Roles**: Define permissions using `UserRole` enum (Admin, User, ReadOnly)
- **Context**: History context automatically captures user information
- **Testing**: Use `npm run token:*` commands for development tokens

### Error Handling

- Global error handler in `src/middleware/errorHandler.ts`
- Consistent error response format
- Proper HTTP status codes
- Comprehensive logging with Winston (logs in `logs/` directory)

### Code Quality

- TypeScript strict mode enforced
- Relative imports used throughout (e.g., `../config`, `./types`)
- Separation of concerns across layers

### Important Files

#### Core Application

- `src/server.ts` - Server entry point with lifecycle management
- `src/app.ts` - Express application configuration (no startup logic)
- `src/utils/initialization.ts` - Shared database initialization logic
- `src/config/migrations.ts` - Migration management system
- `src/middleware/validation.ts` - Request validation middleware

#### Authentication & Security

- `src/config/auth.ts` - JWT/OIDC authentication configuration
- `src/middleware/auth.ts` - Authentication middleware
- `src/services/JWTService.ts` - JWT token validation service
- `src/middleware/rateLimit.ts` - Rate limiting configuration
- `src/middleware/historyContext.ts` - User context tracking for audit

#### Configuration Management

- `src/config/environment.ts` - Environment-based configuration system
- `scripts/setup-config.ts` - Interactive configuration setup
- `scripts/validate-config.ts` - Configuration validation
- `.env.example` - Configuration template with all options

#### Development & Testing Tools

- `scripts/generate-dev-token.ts` - Generate JWT tokens for testing
- `scripts/get-keycloak-token.ts` - Keycloak token management
- `scripts/setup-keycloak.sh` - Keycloak setup automation
- `cleanup-test-dbs.js` - Test database cleanup utility

#### Database Migrations

- `migrations/1753748599680_add-relation-history.js` - CI relation history table creation
- `migrations/1753798324074_fix-relation-history-constraint.js` - History preservation fix

#### Historization System Files

- `src/services/HistoryService.ts` - Centralized history management service
- `src/utils/history.ts` - Change detection and data extraction utilities
- `src/types/history.ts` - TypeScript definitions for history system
- `src/models/CIModel.ts` - CI operations with integrated historization
- `src/models/RelationModel.ts` - Relation operations with integrated historization

#### Test Files (76 tests total)

- `src/test/historyService.test.ts` - HistoryService unit tests (18 tests)
- `src/test/utils/history.test.ts` - History utilities unit tests (25 tests)
- `src/test/models/CIModel.history.test.ts` - CI historization integration tests (7 tests)
- `src/test/models/RelationModel.history.test.ts` - Relation historization integration tests (7 tests)
- `src/test/integration/history-rollback.test.ts` - Transaction rollback tests (8 tests)
- `src/test/performance/history-performance.test.ts` - Performance validation tests (11 tests)
