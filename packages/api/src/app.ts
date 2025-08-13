import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import * as OpenApiValidator from 'express-openapi-validator';
import path from 'path';
import fs from 'fs';
import { config, logger } from './config';
import { authConfig, validateAuthConfig } from './config/auth';
import { JWTService } from './services/JWTService';
import { authenticateJWT } from './middleware/auth';
import { enrichHistoryContext } from './middleware/historyContext';
import { createAuthRateLimit } from './middleware/rateLimit';
import routes from './routes';
import { errorHandler, notFoundHandler, timeoutHandler, validatePaginationParams } from './middleware';

/**
 * Point d'entrée principal de l'application CMDB API
 */
class CMDBApp {
  private app: express.Application;
  private port: number;
  private jwtService?: JWTService;

  constructor() {
    this.app = express();
    this.port = config.port;

    // Valider la configuration d'authentification
    validateAuthConfig();

    // Initialiser le service JWT seulement si l'authentification est activée
    if (!authConfig.jwt.skipValidation) {
      this.jwtService = new JWTService(authConfig.oidc);
    }

    this.initializeMiddlewares();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  /**
   * Initialise les middlewares globaux
   */
  private initializeMiddlewares(): void {
    // Sécurité avec CSP modifiée pour permettre les scripts et styles inline
    this.app.use(
      helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            fontSrc: ["'self'", 'https://fonts.gstatic.com'],
            imgSrc: ["'self'", 'data:', 'https:'],
            connectSrc: ["'self'"],
          },
        },
      }),
    );

    // CORS
    this.app.use(
      cors({
        origin: process.env.CORS_ORIGIN || '*',
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: true,
      }),
    );

    // Parsing du JSON
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Timeout des requêtes
    this.app.use(timeoutHandler(30000)); // 30 secondes

    // Logging des requêtes
    this.app.use((req, res, next) => {
      const start = Date.now();

      res.on('finish', () => {
        const duration = Date.now() - start;
        logger.info(`${req.method} ${req.originalUrl} - ${res.statusCode} - ${duration}ms`);
      });

      next();
    });

    // Validation OpenAPI
    this.app.use(
      OpenApiValidator.middleware({
        apiSpec: path.resolve(process.cwd(), 'open-api.yaml'),
        validateRequests: true,
        validateResponses: false, // Désactivé pour éviter les erreurs de format de réponse
        validateSecurity: false,
        $refParser: {
          mode: 'dereference',
        },
      }),
    );

    // Middleware pour formater les erreurs OpenAPI
    this.app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction): void => {
      if (err.status && err.status >= 400) {
        const response = {
          success: false,
          message: err.status === 400 ? 'Erreur de validation de la requête' : err.message,
          errors: err.errors ? err.errors.map((e: any) => e.message || e.toString()) : [err.message],
        };

        res.status(err.status).json(response);
        return;
      }
      next(err);
    });

    // Rate limiting pour l'authentification
    this.app.use('/api', createAuthRateLimit(authConfig));

    // Authentification JWT (conditionnelle selon l'environnement)
    if (!authConfig.jwt.skipValidation && this.jwtService) {
      logger.info('🔐 Authentification JWT activée');
      this.app.use('/api', authenticateJWT(this.jwtService));
    } else {
      logger.warn('⚠️  Authentification JWT désactivée (mode développement)');
    }

    // Enrichissement du contexte d'historique
    this.app.use('/api', enrichHistoryContext);

    // Validation des paramètres de pagination globale
    this.app.use('/api/*', validatePaginationParams);
  }

  /**
   * Initialise les routes
   */
  private initializeRoutes(): void {
    // Routes API
    this.app.use('/api', routes);

    // Servir les fichiers statiques du web build si le répertoire public existe
    const publicPath = path.join(process.cwd(), 'public');
    if (fs.existsSync(publicPath)) {
      logger.info(`📁 Serving static files from ${publicPath}`);

      // Servir les fichiers statiques
      this.app.use(express.static(publicPath));

      // Pour le SPA React, rediriger toutes les routes non-API vers index.html
      this.app.get('*', (req, res, next) => {
        // Ne pas intercepter les routes API
        if (req.path.startsWith('/api')) {
          return next();
        }

        const indexPath = path.join(publicPath, 'index.html');
        if (fs.existsSync(indexPath)) {
          res.sendFile(indexPath);
        } else {
          next();
        }
      });
    } else {
      // Route de base si pas de fichiers statiques
      this.app.get('/', (req, res) => {
        res.json({
          success: true,
          message: 'API CMDB - Configuration Management Database',
          version: '1.0.0',
          documentation: '/api',
          health: '/api/health',
        });
      });
    }
  }

  /**
   * Initialise la gestion d'erreurs
   */
  private initializeErrorHandling(): void {
    // Gestion des routes non trouvées
    this.app.use('*', notFoundHandler);

    // Gestion globale des erreurs
    this.app.use(errorHandler);
  }

  /**
   * Démarre le serveur (sans initialisation DB - fait par le serveur)
   */
  public async start(): Promise<void> {
    // Démarrer le serveur
    this.app.listen(this.port, '0.0.0.0', () => {
      logger.info(`🚀 Serveur CMDB API démarré sur le port ${this.port}`);
      logger.info(`📝 Documentation API disponible sur http://localhost:${this.port}/api`);
      logger.info(`🔍 Santé de l'API: http://localhost:${this.port}/api/health`);
      logger.info(`🌍 Environnement: ${config.nodeEnv}`);
    });
  }

  /**
   * Retourne l'instance Express pour les tests
   */
  public getApp(): express.Application {
    return this.app;
  }
}

// Exporter la classe pour les tests et l'utilisation externe
export { CMDBApp };
