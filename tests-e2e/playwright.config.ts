import { defineConfig, devices } from '@playwright/test';

/**
 * Configuration Playwright pour les tests E2E de CMDB2
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests',

  // Dossier pour les résultats des tests
  outputDir: './test-results',

  // Timeout pour chaque test
  timeout: 30 * 1000,

  // Configuration globale pour tous les tests
  use: {
    // URL de base de l'application
    baseURL: 'http://localhost:5173',

    // Prendre une capture d'écran en cas d'échec
    screenshot: 'only-on-failure',

    // Enregistrer une vidéo en cas d'échec
    video: 'retain-on-failure',

    // Tracer uniquement en cas d'échec
    trace: 'on-first-retry',
  },

  // Dossier pour les captures d'écran
  snapshotDir: './screenshots',

  // Exécuter les tests en parallèle
  fullyParallel: true,

  // Nombre de workers pour l'exécution parallèle
  workers: process.env.CI ? 1 : undefined,

  // Reprendre les tests échoués
  retries: process.env.CI ? 2 : 0,

  // Reporter pour les résultats
  reporter: [
    ['html', { outputFolder: './test-report' }],
    ['list'],
    ['json', { outputFile: './test-results/results.json' }]
  ],

  // Projets de test (différents navigateurs)
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    // Décommentez pour tester sur d'autres navigateurs
    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },

    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },
  ],

  // Serveur de développement (optionnel)
  // webServer: {
  //   command: 'npm run dev',
  //   url: 'http://localhost:5173',
  //   reuseExistingServer: !process.env.CI,
  // },
});
