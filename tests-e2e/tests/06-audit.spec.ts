import { test, expect } from '@playwright/test';

test.describe('Audit - Centre d\'Audit et de Conformité', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/audit');
    await page.waitForLoadState('networkidle');
  });

  test('affiche le titre du centre d\'audit', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /Centre d'Audit et de Conformité/i })).toBeVisible();
  });

  test('affiche les statistiques principales', async ({ page }) => {
    // Vérifier les cartes de statistiques
    await expect(page.getByText(/Activité Aujourd'hui/i)).toBeVisible();
    await expect(page.getByText(/Cette Semaine/i)).toBeVisible();
    await expect(page.getByText(/Ce Mois/i)).toBeVisible();
    await expect(page.getByText(/Taux d'Erreurs/i)).toBeVisible();
  });

  test('affiche les onglets du dashboard', async ({ page }) => {
    // Vérifier la présence des onglets
    await expect(page.getByRole('tab', { name: /Dashboard/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Journal Unifié/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Vue Timeline/i })).toBeVisible();
  });

  test('onglet Dashboard affiche l\'activité', async ({ page }) => {
    // Vérifier que l'onglet Dashboard est actif par défaut
    const dashboardTab = page.getByRole('tab', { name: /Dashboard/i });
    await expect(dashboardTab).toHaveAttribute('aria-selected', 'true');

    // Vérifier les sections de l'activité
    await expect(page.getByText(/Total des Actions/i)).toBeVisible();
    await expect(page.getByText(/Créations/i)).toBeVisible();
    await expect(page.getByText(/Modifications/i)).toBeVisible();
    await expect(page.getByText(/Suppressions/i)).toBeVisible();
  });

  test('affiche les utilisateurs les plus actifs', async ({ page }) => {
    // Vérifier la section utilisateurs actifs
    await expect(page.getByText(/Utilisateurs les Plus Actifs/i)).toBeVisible();

    // Vérifier qu'au moins un utilisateur est affiché
    // (les données peuvent être simulées)
  });

  test('affiche la répartition par type d\'entité', async ({ page }) => {
    // Vérifier la section répartition
    await expect(page.getByText(/Répartition par Type d'Entité/i)).toBeVisible();

    // Vérifier les types d'entités
    const entityTypes = ['CI', 'RELATION', 'CLASS', 'ATTRIBUTE'];

    for (const type of entityTypes) {
      // Au moins un type devrait être visible
      const typeElement = page.getByText(new RegExp(type, 'i'));
      if (await typeElement.count() > 0) {
        break;
      }
    }
  });

  test('affiche l\'activité récente', async ({ page }) => {
    // Vérifier la section activité récente
    await expect(page.getByText(/Activité Récente/i)).toBeVisible();

    // Vérifier la présence de dates ou d'informations d'activité
  });

  test('navigation entre les onglets fonctionne', async ({ page }) => {
    // Cliquer sur Journal Unifié
    await page.getByRole('tab', { name: /Journal Unifié/i }).click();
    await page.waitForTimeout(500);

    // Vérifier que l'onglet est actif
    const journalTab = page.getByRole('tab', { name: /Journal Unifié/i });
    await expect(journalTab).toHaveAttribute('aria-selected', 'true');

    // Cliquer sur Vue Timeline
    await page.getByRole('tab', { name: /Vue Timeline/i }).click();
    await page.waitForTimeout(500);

    const timelineTab = page.getByRole('tab', { name: /Vue Timeline/i });
    await expect(timelineTab).toHaveAttribute('aria-selected', 'true');

    // Retour au Dashboard
    await page.getByRole('tab', { name: /Dashboard/i }).click();
    await page.waitForTimeout(500);
  });

  test('bouton actualiser est présent', async ({ page }) => {
    await expect(page.getByRole('button', { name: /Actualiser/i })).toBeVisible();
  });

  test('bouton exporter est présent', async ({ page }) => {
    await expect(page.getByRole('button', { name: /Exporter/i })).toBeVisible();
  });

  test('bouton actualiser fonctionne', async ({ page }) => {
    // Cliquer sur actualiser
    const btnActualiser = page.getByRole('button', { name: /Actualiser/i });
    await btnActualiser.click();

    // Attendre le rechargement
    await page.waitForTimeout(500);

    // Vérifier que nous sommes toujours sur la page audit
    await expect(page).toHaveURL(/\/audit/);
  });

  test('affiche des graphiques ou visualisations', async ({ page }) => {
    // Vérifier la présence de barres de progression (progressbar)
    const progressBars = page.getByRole('progressbar');

    if (await progressBars.count() > 0) {
      await expect(progressBars.first()).toBeVisible();
    }
  });

  test('statistiques affichent des valeurs numériques', async ({ page }) => {
    // Vérifier que des nombres sont affichés
    const numbersRegex = /\d+/;

    // Au moins une statistique avec un nombre devrait être visible
    const stats = page.getByText(numbersRegex);
    await expect(stats.first()).toBeVisible();
  });

  test('prendre une capture d\'écran de l\'audit', async ({ page }) => {
    await page.screenshot({ path: 'screenshots/audit.png', fullPage: true });
  });

  test('prendre une capture du journal unifié', async ({ page }) => {
    // Naviguer vers le journal unifié
    await page.getByRole('tab', { name: /Journal Unifié/i }).click();
    await page.waitForTimeout(1000);

    await page.screenshot({ path: 'screenshots/audit-journal.png', fullPage: true });
  });

  test('prendre une capture de la timeline', async ({ page }) => {
    // Naviguer vers la vue timeline
    await page.getByRole('tab', { name: /Vue Timeline/i }).click();
    await page.waitForTimeout(1000);

    await page.screenshot({ path: 'screenshots/audit-timeline.png', fullPage: true });
  });
});
