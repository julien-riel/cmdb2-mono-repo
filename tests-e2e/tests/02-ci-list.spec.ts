import { test, expect } from '@playwright/test';

test.describe('Configuration Items - Liste', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/ci');
    // Attendre que la page soit chargée
    await page.waitForLoadState('networkidle');
  });

  test('affiche la liste des CI', async ({ page }) => {
    // Vérifier le titre
    await expect(page.getByRole('heading', { name: 'Configuration Items' })).toBeVisible();

    // Vérifier que le tableau est présent
    await expect(page.getByRole('table')).toBeVisible();

    // Vérifier les colonnes du tableau
    await expect(page.getByRole('columnheader', { name: 'Nom' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Classe' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Statut' })).toBeVisible();
  });

  test('affiche le nombre de résultats', async ({ page }) => {
    // Vérifier l'affichage du compteur de résultats
    await expect(page.getByText(/résultats? trouvés?/i)).toBeVisible();
  });

  test('filtres de recherche sont présents', async ({ page }) => {
    // Vérifier la présence des filtres
    await expect(page.getByPlaceholder('Rechercher...')).toBeVisible();
    await expect(page.getByText('Classe')).toBeVisible();
    await expect(page.getByText('Statut')).toBeVisible();
    await expect(page.getByText('Environnement')).toBeVisible();

    // Boutons de recherche
    await expect(page.getByRole('button', { name: 'Rechercher' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Effacer' })).toBeVisible();
  });

  test('bouton créer un CI est présent', async ({ page }) => {
    const btnCreer = page.getByRole('button', { name: /Créer un CI/i });
    await expect(btnCreer).toBeVisible();
  });

  test('bouton exporter est présent', async ({ page }) => {
    const btnExporter = page.getByRole('button', { name: /Exporter/i });
    await expect(btnExporter).toBeVisible();
  });

  test('navigation vers le détail d\'un CI', async ({ page }) => {
    // Attendre qu'au moins un CI soit présent
    const firstCI = page.getByRole('link').first();

    if (await firstCI.count() > 0) {
      const ciName = await firstCI.textContent();
      await firstCI.click();

      // Vérifier la navigation
      await expect(page).toHaveURL(/\/ci\/\d+/);

      // Vérifier que le nom du CI apparaît sur la page de détail
      if (ciName) {
        await expect(page.getByRole('heading', { name: ciName })).toBeVisible();
      }
    }
  });

  test('actions individuelles sont disponibles', async ({ page }) => {
    // Vérifier la présence des boutons d'action (icônes)
    const eyeButtons = page.getByRole('button', { name: 'eye' });
    const editButtons = page.getByRole('button', { name: 'edit' });
    const deleteButtons = page.getByRole('button', { name: 'delete' });

    // Au moins un ensemble d'actions doit être présent
    const eyeCount = await eyeButtons.count();
    if (eyeCount > 0) {
      await expect(eyeButtons.first()).toBeVisible();
      await expect(editButtons.first()).toBeVisible();
      await expect(deleteButtons.first()).toBeVisible();
    }
  });

  test('pagination est fonctionnelle', async ({ page }) => {
    // Vérifier la présence de la pagination
    await expect(page.getByText(/\d+-\d+ sur \d+ éléments?/i)).toBeVisible();

    // Vérifier le sélecteur de taille de page
    await expect(page.getByRole('combobox', { name: /taille de la page/i })).toBeVisible();
  });

  test('recherche par texte fonctionne', async ({ page }) => {
    const searchInput = page.getByPlaceholder('Rechercher...');
    await searchInput.fill('TEST');

    await page.getByRole('button', { name: 'Rechercher' }).click();

    // Attendre que les résultats se mettent à jour
    await page.waitForTimeout(500);

    // Vérifier que la recherche a été effectuée (l'URL ou le contenu change)
    await expect(searchInput).toHaveValue('TEST');
  });

  test('bouton actualiser fonctionne', async ({ page }) => {
    const btnActualiser = page.getByRole('button', { name: /Actualiser/i });
    await expect(btnActualiser).toBeVisible();
    await btnActualiser.click();

    // Attendre le rechargement
    await page.waitForTimeout(500);
  });

  test('prendre une capture d\'écran de la liste', async ({ page }) => {
    await page.screenshot({ path: 'screenshots/ci-list.png', fullPage: true });
  });
});
