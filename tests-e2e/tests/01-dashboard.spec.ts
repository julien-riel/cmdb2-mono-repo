import { test, expect } from '@playwright/test';

test.describe('Dashboard - Tableau de bord', () => {
  test.beforeEach(async ({ page }) => {
    // Naviguer vers le dashboard
    await page.goto('/dashboard');
  });

  test('affiche les statistiques principales', async ({ page }) => {
    // Vérifier le titre de la page
    await expect(page.getByRole('heading', { name: 'Tableau de bord CMDB' })).toBeVisible();

    // Vérifier les statistiques (au moins une présente)
    await expect(page.getByText('Éléments de Configuration')).toBeVisible();
    await expect(page.getByText('Classes')).toBeVisible();
    await expect(page.getByText('Relations')).toBeVisible();
    await expect(page.getByText('Environnements')).toBeVisible();
  });

  test('affiche l\'état du système', async ({ page }) => {
    // Vérifier l'état du système
    await expect(page.getByText('État du Système')).toBeVisible();
    await expect(page.getByText('Statut API')).toBeVisible();
  });

  test('affiche les informations utilisateur', async ({ page }) => {
    // Vérifier l'affichage de l'utilisateur dans le header
    await expect(page.getByText('Local User')).toBeVisible();

    // Vérifier les informations dans le panneau
    await expect(page.getByText('Bienvenue, Local User')).toBeVisible();
    await expect(page.getByText('Rôles:')).toBeVisible();
    await expect(page.getByText('Permissions:')).toBeVisible();
  });

  test('actions rapides sont cliquables', async ({ page }) => {
    // Vérifier la présence des boutons d'action
    const btnVoirCI = page.getByRole('button', { name: /Voir les CI/i });
    const btnCreerCI = page.getByRole('button', { name: /Créer un CI/i });
    const btnRecherche = page.getByRole('button', { name: /Recherche Globale/i });

    await expect(btnVoirCI).toBeVisible();
    await expect(btnCreerCI).toBeVisible();
    await expect(btnRecherche).toBeVisible();
  });

  test('navigation vers la liste des CI via action rapide', async ({ page }) => {
    // Cliquer sur "Voir les CI"
    await page.getByRole('button', { name: /Voir les CI/i }).click();

    // Vérifier la navigation
    await expect(page).toHaveURL(/\/ci$/);
    await expect(page.getByRole('heading', { name: 'Configuration Items' })).toBeVisible();
  });

  test('bouton actualiser fonctionne', async ({ page }) => {
    // Cliquer sur le bouton actualiser
    const btnActualiser = page.getByRole('button', { name: /Actualiser/i });
    await expect(btnActualiser).toBeVisible();
    await btnActualiser.click();

    // Attendre un court instant pour le rechargement
    await page.waitForTimeout(500);

    // Vérifier que la page est toujours sur le dashboard
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('prendre une capture d\'écran du dashboard', async ({ page }) => {
    // Capture d'écran pour documentation
    await page.screenshot({ path: 'screenshots/dashboard.png', fullPage: true });
  });
});
