import { test, expect } from '@playwright/test';

test.describe('Configuration Items - Détail', () => {
  test.beforeEach(async ({ page }) => {
    // Naviguer vers la liste des CI
    await page.goto('/ci');
    await page.waitForLoadState('networkidle');

    // Cliquer sur le premier CI de la liste
    const firstCILink = page.getByRole('link').first();
    if (await firstCILink.count() > 0) {
      await firstCILink.click();
      await page.waitForLoadState('networkidle');
    }
  });

  test('affiche les informations générales du CI', async ({ page }) => {
    // Vérifier que nous sommes sur une page de détail
    await expect(page).toHaveURL(/\/ci\/\d+/);

    // Vérifier la présence des sections
    await expect(page.getByText('Informations générales')).toBeVisible();

    // Vérifier les champs de base
    await expect(page.getByText(/ID\s*:/)).toBeVisible();
    await expect(page.getByText(/Nom\s*:/)).toBeVisible();
    await expect(page.getByText(/Classe\s*:/)).toBeVisible();
    await expect(page.getByText(/Statut\s*:/)).toBeVisible();
  });

  test('affiche les métadonnées', async ({ page }) => {
    // Vérifier la section métadonnées
    await expect(page.getByText('Métadonnées')).toBeVisible();

    // Vérifier les champs de métadonnées
    await expect(page.getByText(/Créé le\s*:/)).toBeVisible();
    await expect(page.getByText(/Modifié le\s*:/)).toBeVisible();
  });

  test('affiche les onglets de navigation', async ({ page }) => {
    // Vérifier la présence des onglets
    await expect(page.getByRole('tab', { name: /Vue d'ensemble/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Attributs/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Relations/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Historique/i })).toBeVisible();
  });

  test('navigation entre les onglets fonctionne', async ({ page }) => {
    // Cliquer sur l'onglet Attributs
    await page.getByRole('tab', { name: /Attributs/i }).click();
    await page.waitForTimeout(300);

    // Vérifier que l'onglet est actif
    const attributsTab = page.getByRole('tab', { name: /Attributs/i });
    await expect(attributsTab).toHaveAttribute('aria-selected', 'true');

    // Cliquer sur l'onglet Relations
    await page.getByRole('tab', { name: /Relations/i }).click();
    await page.waitForTimeout(300);

    const relationsTab = page.getByRole('tab', { name: /Relations/i });
    await expect(relationsTab).toHaveAttribute('aria-selected', 'true');

    // Cliquer sur l'onglet Historique
    await page.getByRole('tab', { name: /Historique/i }).click();
    await page.waitForTimeout(300);

    const historiqueTab = page.getByRole('tab', { name: /Historique/i });
    await expect(historiqueTab).toHaveAttribute('aria-selected', 'true');
  });

  test('onglet Attributs affiche les attributs du CI', async ({ page }) => {
    // Cliquer sur l'onglet Attributs
    await page.getByRole('tab', { name: /Attributs/i }).click();
    await page.waitForTimeout(500);

    // L'onglet peut afficher des attributs ou un message "Aucun attribut"
    // On vérifie juste que l'onglet est chargé
    const tabPanel = page.getByRole('tabpanel', { name: /Attributs/i });
    await expect(tabPanel).toBeVisible();
  });

  test('onglet Relations affiche le graphique', async ({ page }) => {
    // Cliquer sur l'onglet Relations
    await page.getByRole('tab', { name: /Relations/i }).click();
    await page.waitForTimeout(500);

    // Vérifier la présence du graphique ou du message
    const tabPanel = page.getByRole('tabpanel', { name: /Relations/i });
    await expect(tabPanel).toBeVisible();

    // Le graphique devrait avoir un titre
    await expect(page.getByText(/Graphique des relations/i)).toBeVisible();
  });

  test('boutons d\'action sont présents', async ({ page }) => {
    // Vérifier les boutons d'action
    await expect(page.getByRole('button', { name: /Modifier/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Supprimer/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Retour/i })).toBeVisible();
  });

  test('bouton retour fonctionne', async ({ page }) => {
    // Cliquer sur le bouton retour
    await page.getByRole('button', { name: /Retour/i }).click();

    // Vérifier que nous sommes revenus à la liste
    await expect(page).toHaveURL(/\/ci$/);
    await expect(page.getByRole('heading', { name: 'Configuration Items' })).toBeVisible();
  });

  test('breadcrumb de navigation est présent', async ({ page }) => {
    // Vérifier le fil d'Ariane
    await expect(page.getByRole('navigation')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Configuration Items' })).toBeVisible();
  });

  test('navigation via breadcrumb fonctionne', async ({ page }) => {
    // Cliquer sur le breadcrumb "Configuration Items"
    const breadcrumbLink = page.getByRole('link', { name: 'Configuration Items' });
    await breadcrumbLink.click();

    // Vérifier la navigation
    await expect(page).toHaveURL(/\/ci$/);
    await expect(page.getByRole('heading', { name: 'Configuration Items' })).toBeVisible();
  });

  test('prendre une capture d\'écran du détail', async ({ page }) => {
    await page.screenshot({ path: 'screenshots/ci-detail.png', fullPage: true });
  });
});
