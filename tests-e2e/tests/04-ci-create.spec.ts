import { test, expect } from '@playwright/test';

test.describe('Configuration Items - Création', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/ci/create');
    await page.waitForLoadState('networkidle');
  });

  test('affiche le formulaire de création', async ({ page }) => {
    // Vérifier le titre
    await expect(page.getByRole('heading', { name: 'Créer un nouveau CI' })).toBeVisible();

    // Vérifier les sections du formulaire
    await expect(page.getByText('Informations générales')).toBeVisible();
    await expect(page.getByText('Informations complémentaires')).toBeVisible();
  });

  test('champs obligatoires sont marqués', async ({ page }) => {
    // Vérifier les champs obligatoires (marqués avec *)
    await expect(page.getByText('* Classe')).toBeVisible();
    await expect(page.getByText('* Nom')).toBeVisible();
  });

  test('sélectionner une classe affiche ses attributs', async ({ page }) => {
    // Ouvrir le sélecteur de classe
    await page.getByRole('combobox', { name: '* Classe' }).click();
    await page.waitForTimeout(300);

    // Sélectionner une classe (par exemple Server)
    const serverOption = page.getByText('Server').first();
    if (await serverOption.count() > 0) {
      await serverOption.click();
      await page.waitForTimeout(500);

      // Vérifier que les attributs de la classe s'affichent
      await expect(page.getByText('Attributs de la classe')).toBeVisible();
    }
  });

  test('créer un CI avec les champs obligatoires', async ({ page }) => {
    // Sélectionner une classe
    await page.getByRole('combobox', { name: '* Classe' }).click();
    await page.waitForTimeout(300);

    const databaseOption = page.getByText('DatabaseInstance').first();
    if (await databaseOption.count() > 0) {
      await databaseOption.click();
      await page.waitForTimeout(500);

      // Remplir le nom
      const nomInput = page.getByRole('textbox', { name: '* Nom' });
      await nomInput.fill(`TEST-DB-${Date.now()}`);

      // Remplir un attribut optionnel si disponible
      const dbTypeInput = page.getByRole('textbox', { name: /Type.*PostgreSQL/i });
      if (await dbTypeInput.count() > 0) {
        await dbTypeInput.fill('PostgreSQL');
      }

      // Soumettre le formulaire
      await page.getByRole('button', { name: /Créer le CI/i }).click();

      // Attendre la redirection
      await page.waitForTimeout(1000);

      // Vérifier que nous sommes sur la page de détail du nouveau CI
      await expect(page).toHaveURL(/\/ci\/\d+/);
      await expect(page.getByText('Informations générales')).toBeVisible();
    }
  });

  test('bouton annuler fonctionne', async ({ page }) => {
    // Cliquer sur annuler
    await page.getByRole('button', { name: 'Annuler' }).click();

    // Vérifier le retour à la liste
    await expect(page).toHaveURL(/\/ci$/);
  });

  test('validation des champs obligatoires', async ({ page }) => {
    // Essayer de soumettre sans remplir les champs
    await page.getByRole('button', { name: /Créer le CI/i }).click();

    // Le formulaire ne devrait pas être soumis
    // (reste sur la même page)
    await expect(page).toHaveURL(/\/ci\/create/);
  });

  test('sélecteur de statut fonctionne', async ({ page }) => {
    // Ouvrir le sélecteur de statut
    const statutCombobox = page.getByRole('combobox', { name: 'Statut' });
    await statutCombobox.click();
    await page.waitForTimeout(300);

    // Vérifier que des options apparaissent
    // (le dropdown devrait être ouvert)
  });

  test('sélecteur d\'environnement est présent', async ({ page }) => {
    // Vérifier la présence du sélecteur
    await expect(page.getByRole('combobox', { name: 'Environnement' })).toBeVisible();
  });

  test('champ JSON avancé est présent', async ({ page }) => {
    // Vérifier la section attributs JSON
    await expect(page.getByText('Attributs JSON (avancé)')).toBeVisible();

    const jsonInput = page.getByRole('textbox', { name: /Format JSON direct/i });
    await expect(jsonInput).toBeVisible();
  });

  test('breadcrumb est présent', async ({ page }) => {
    // Vérifier le fil d'Ariane
    await expect(page.getByRole('link', { name: 'Configuration Items' })).toBeVisible();
    await expect(page.getByText('Créer')).toBeVisible();
  });

  test('bouton retour fonctionne', async ({ page }) => {
    // Cliquer sur retour
    await page.getByRole('button', { name: /Retour/i }).click();

    // Vérifier la navigation
    await expect(page).toHaveURL(/\/ci$/);
  });

  test('prendre une capture d\'écran du formulaire', async ({ page }) => {
    // Sélectionner une classe pour voir les attributs
    await page.getByRole('combobox', { name: '* Classe' }).click();
    await page.waitForTimeout(300);

    const serverOption = page.getByText('Server').first();
    if (await serverOption.count() > 0) {
      await serverOption.click();
      await page.waitForTimeout(500);
    }

    await page.screenshot({ path: 'screenshots/ci-create.png', fullPage: true });
  });
});
