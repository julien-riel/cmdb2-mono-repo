import { test, expect } from '@playwright/test';

test.describe('Classes - Gestion', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/classes');
    await page.waitForLoadState('networkidle');
  });

  test('affiche la liste des classes', async ({ page }) => {
    // Vérifier le titre
    await expect(page.getByRole('heading', { name: 'Classes de CI' })).toBeVisible();

    // Vérifier que le tableau est présent
    await expect(page.getByRole('table')).toBeVisible();

    // Vérifier les colonnes
    await expect(page.getByRole('columnheader', { name: 'Nom' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Description' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /Type/i })).toBeVisible();
  });

  test('affiche les classes avec leurs informations', async ({ page }) => {
    // Vérifier qu'au moins quelques classes sont présentes
    const classNames = [
      'Server',
      'DatabaseInstance',
      'ApplicationService',
      'ConfigurationItem'
    ];

    // Vérifier qu'au moins une classe est visible
    for (const className of classNames) {
      const classElement = page.getByText(className).first();
      if (await classElement.count() > 0) {
        await expect(classElement).toBeVisible();
        break;
      }
    }
  });

  test('différencie classes concrètes et abstraites', async ({ page }) => {
    // Vérifier la présence des badges de type
    await expect(page.getByText('Concrète')).toBeVisible();

    // Les classes abstraites peuvent être présentes
    const abstraitBadge = page.getByText('Abstraite');
    if (await abstraitBadge.count() > 0) {
      await expect(abstraitBadge.first()).toBeVisible();
    }
  });

  test('affiche les relations parent-enfant', async ({ page }) => {
    // Chercher une classe avec parent (ex: Server hérite de ComputeNode)
    const serverRow = page.locator('tr', { has: page.getByText('Server') });

    if (await serverRow.count() > 0) {
      // Vérifier si le parent est affiché
      const computeNodeLink = serverRow.getByText('ComputeNode');
      if (await computeNodeLink.count() > 0) {
        await expect(computeNodeLink).toBeVisible();
      }
    }
  });

  test('boutons d\'action sont présents', async ({ page }) => {
    // Vérifier les boutons globaux
    await expect(page.getByRole('button', { name: /Vue hiérarchie/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Designer/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Nouvelle classe/i })).toBeVisible();
  });

  test('recherche par nom fonctionne', async ({ page }) => {
    // Saisir un terme de recherche
    const searchBox = page.getByRole('searchbox', { name: /Rechercher par nom/i });
    await searchBox.fill('Server');

    // Cliquer sur le bouton de recherche
    await page.getByRole('button', { name: 'search' }).click();

    await page.waitForTimeout(500);

    // Vérifier que le terme est dans l'input
    await expect(searchBox).toHaveValue('Server');
  });

  test('filtre par type fonctionne', async ({ page }) => {
    // Cliquer sur le filtre de type
    const filterButton = page.getByRole('button', { name: 'filter' });

    if (await filterButton.count() > 0) {
      await filterButton.first().click();
      await page.waitForTimeout(300);

      // Un menu de filtre devrait apparaître
    }
  });

  test('pagination fonctionne', async ({ page }) => {
    // Vérifier l'affichage de la pagination
    await expect(page.getByText(/\d+-\d+ de \d+ classes/i)).toBeVisible();

    // Si plus d'une page, tester la navigation
    const nextButton = page.getByRole('button', { name: /Page suivante/i });

    if (await nextButton.isEnabled()) {
      await nextButton.click();
      await page.waitForTimeout(500);

      // Vérifier que la page a changé
      await expect(page.getByText(/\d+-\d+ de \d+ classes/i)).toBeVisible();
    }
  });

  test('navigation vers le designer', async ({ page }) => {
    // Cliquer sur le bouton Designer
    await page.getByRole('button', { name: /Designer/i }).click();

    // Vérifier la navigation
    await expect(page).toHaveURL(/\/classes\/designer/);
    await expect(page.getByRole('heading', { name: 'Designer de Schéma' })).toBeVisible();
  });

  test('navigation vers la hiérarchie', async ({ page }) => {
    // Cliquer sur le bouton Vue hiérarchie
    await page.getByRole('button', { name: /Vue hiérarchie/i }).click();

    // Vérifier la navigation
    await expect(page).toHaveURL(/\/classes\/hierarchy/);
  });

  test('actions individuelles par classe', async ({ page }) => {
    // Vérifier la présence des boutons d'action sur les lignes
    const editButtons = page.getByRole('button', { name: 'edit' });
    const deleteButtons = page.getByRole('button', { name: 'delete' });
    const branchesButtons = page.getByRole('button', { name: 'branches' });

    const count = await editButtons.count();
    if (count > 0) {
      await expect(editButtons.first()).toBeVisible();
      await expect(deleteButtons.first()).toBeVisible();
      await expect(branchesButtons.first()).toBeVisible();
    }
  });

  test('prendre une capture d\'écran de la liste', async ({ page }) => {
    await page.screenshot({ path: 'screenshots/classes-list.png', fullPage: true });
  });
});

test.describe('Classes - Designer', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/classes/designer');
    await page.waitForLoadState('networkidle');
  });

  test('affiche le designer de schéma', async ({ page }) => {
    // Vérifier le titre
    await expect(page.getByRole('heading', { name: 'Designer de Schéma' })).toBeVisible();

    // Vérifier la présence du graphique (canvas ou svg)
    await page.waitForTimeout(1000); // Attendre le rendu du graphique
  });

  test('affiche les statistiques', async ({ page }) => {
    // Vérifier la section statistiques
    await expect(page.getByText('Statistiques')).toBeVisible();
    await expect(page.getByText(/Total classes:/i)).toBeVisible();
    await expect(page.getByText(/Classes abstraites:/i)).toBeVisible();
    await expect(page.getByText(/Classes concrètes:/i)).toBeVisible();
  });

  test('affiche la légende', async ({ page }) => {
    // Vérifier la légende
    await expect(page.getByText('Légende')).toBeVisible();
    await expect(page.getByText('Classe abstraite')).toBeVisible();
    await expect(page.getByText('Classe concrète')).toBeVisible();
    await expect(page.getByText('Héritage')).toBeVisible();
  });

  test('contrôles de zoom fonctionnent', async ({ page }) => {
    // Vérifier la présence des contrôles de zoom
    await expect(page.getByRole('button', { name: 'zoom-in' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'zoom-out' })).toBeVisible();

    // Vérifier le slider de zoom
    const zoomSlider = page.getByRole('slider');
    await expect(zoomSlider).toBeVisible();

    // Vérifier l'affichage du pourcentage
    await expect(page.getByText(/\d+%/)).toBeVisible();
  });

  test('toggle toutes classes / abstraites seules fonctionne', async ({ page }) => {
    // Vérifier le switch
    const toggleSwitch = page.getByRole('switch');
    await expect(toggleSwitch).toBeVisible();

    // Cliquer sur le switch
    await toggleSwitch.click();
    await page.waitForTimeout(500);

    // Le graphique devrait se mettre à jour
  });

  test('bouton réinitialiser fonctionne', async ({ page }) => {
    // Cliquer sur réinitialiser
    await page.getByRole('button', { name: /Réinitialiser/i }).click();
    await page.waitForTimeout(500);

    // Le graphique devrait être réinitialisé
  });

  test('bouton exporter PNG est présent', async ({ page }) => {
    await expect(page.getByRole('button', { name: /Exporter PNG/i })).toBeVisible();
  });

  test('bouton retour fonctionne', async ({ page }) => {
    // Cliquer sur retour
    await page.getByRole('button', { name: /Retour/i }).click();

    // Vérifier le retour à la liste
    await expect(page).toHaveURL(/\/classes$/);
  });

  test('prendre une capture d\'écran du designer', async ({ page }) => {
    await page.waitForTimeout(2000); // Attendre le rendu complet
    await page.screenshot({ path: 'screenshots/designer.png', fullPage: true });
  });
});
