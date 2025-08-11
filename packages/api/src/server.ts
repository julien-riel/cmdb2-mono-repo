import { CMDBApp } from './app';
import { logger } from './config';
import { initializeDatabase, closeDatabase } from './utils/initialization';

/**
 * Point d'entrée du serveur CMDB API
 * Gère le démarrage et l'arrêt gracieux du serveur
 */
class Server {
  private cmdbApp: CMDBApp;

  constructor() {
    this.cmdbApp = new CMDBApp();
  }

  /**
   * Démarre le serveur
   */
  public async start(): Promise<void> {
    try {
      // Initialiser la base de données et exécuter les migrations
      await initializeDatabase();

      // Démarrer l'application
      await this.cmdbApp.start();
      this.setupGracefulShutdown();
    } catch (error) {
      logger.error('Erreur lors du démarrage du serveur:', error);
      process.exit(1);
    }
  }

  /**
   * Configure l'arrêt gracieux du serveur
   */
  private setupGracefulShutdown(): void {
    const gracefulShutdown = async (signal: string) => {
      logger.info(`📤 Signal ${signal} reçu, arrêt gracieux en cours...`);

      try {
        // Fermer les connexions à la base de données
        await closeDatabase();

        // Autres nettoyages si nécessaire
        logger.info('✅ Serveur arrêté proprement');
        process.exit(0);
      } catch (error) {
        logger.error("❌ Erreur lors de l'arrêt gracieux:", error);
        process.exit(1);
      }
    };

    // Écouter les signaux d'arrêt
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

    // Gestion des erreurs non capturées
    process.on('uncaughtException', error => {
      logger.error('Exception non capturée:', error);
      process.exit(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Promesse rejetée non gérée:', { reason, promise });
      process.exit(1);
    });
  }
}

// Créer et démarrer le serveur
const server = new Server();

if (require.main === module) {
  server.start();
}

export default server;
