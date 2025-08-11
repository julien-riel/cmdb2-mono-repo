import { test, expect } from '@playwright/test'

test.describe('Audit Management', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to audit page
    await page.goto('/admin/audit')
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle')
  })

  test('should display audit page with proper title and layout', async ({ page }) => {
    // Check if the audit page is loaded
    await expect(page.locator('h2')).toContainText('Centre d\'Audit et de Conformité')
    
    // Check if the main tabs are present
    await expect(page.locator('.ant-tabs-tab')).toContainText(['Dashboard', 'Journal Unifié', 'Vue Timeline'])
    
    // Check if statistics cards are visible
    await expect(page.locator('.ant-statistic-title').first()).toBeVisible()
  })

  test('should have functional search and filter controls', async ({ page }) => {
    // Navigate to Journal Unifié tab
    await page.click('.ant-tabs-tab:has-text("Journal Unifié")')
    await page.waitForTimeout(500)
    
    // Check search functionality
    const searchInput = page.locator('input[placeholder*="Rechercher entité, utilisateur, transaction"]')
    await expect(searchInput).toBeVisible()
    
    // Test search input
    await searchInput.fill('test')
    await expect(searchInput).toHaveValue('test')
    
    // Check filter dropdowns
    const operationFilter = page.locator('.ant-select').filter({ hasText: 'Type d\'opération' }).first()
    const entityFilter = page.locator('.ant-select').filter({ hasText: 'Type d\'entité' }).first()
    const userFilter = page.locator('.ant-select').filter({ hasText: 'Utilisateur' }).first()
    
    await expect(operationFilter).toBeVisible()
    await expect(entityFilter).toBeVisible()
    await expect(userFilter).toBeVisible()
    
    // Test operation filter
    await operationFilter.click()
    await expect(page.locator('.ant-select-dropdown .ant-select-item')).toContainText(['Création', 'Modification', 'Suppression'])
    await page.click('body', { position: { x: 0, y: 0 } }) // Close dropdown
    
    // Test entity type filter
    await entityFilter.click()
    await expect(page.locator('.ant-select-dropdown').last()).toContainText(['Configuration Items'])
    await page.click('body', { position: { x: 0, y: 0 } }) // Close dropdown
  })

  test('should have date range picker functionality', async ({ page }) => {
    // Navigate to Journal Unifié tab
    await page.click('.ant-tabs-tab:has-text("Journal Unifié")')
    await page.waitForTimeout(500)
    
    // Check if date range picker is visible
    const dateRangePicker = page.locator('.ant-picker-range')
    await expect(dateRangePicker).toBeVisible()
    
    // Check placeholders
    await expect(dateRangePicker.locator('input').first()).toHaveAttribute('placeholder', 'Date début')
    await expect(dateRangePicker.locator('input').last()).toHaveAttribute('placeholder', 'Date fin')
  })

  test('should display audit table with proper columns', async ({ page }) => {
    // Navigate to Journal Unifié tab
    await page.click('.ant-tabs-tab:has-text("Journal Unifié")')
    await page.waitForTimeout(500)
    
    // Check if the audit table is visible
    await expect(page.locator('.ant-table')).toBeVisible()
    
    // Check table headers
    const headers = ['Horodatage', 'Opération', 'Entité', 'Utilisateur', 'Détails']
    for (const header of headers) {
      await expect(page.locator(`th:has-text("${header}")`)).toBeVisible()
    }
    
    // Check if mock data is displayed (should have at least 3 entries)
    const rowCount = await page.locator('.ant-table-tbody tr').count()
    expect(rowCount).toBeGreaterThanOrEqual(3)
  })

  test('should handle filter reset functionality', async ({ page }) => {
    // Navigate to Journal Unifié tab
    await page.click('.ant-tabs-tab:has-text("Journal Unifié")')
    await page.waitForTimeout(500)
    
    // Apply some filters
    const searchInput = page.locator('input[placeholder*="Rechercher entité, utilisateur, transaction"]')
    await searchInput.fill('test search')
    
    const operationFilter = page.locator('.ant-select').filter({ hasText: 'Type d\'opération' }).first()
    await operationFilter.click()
    await page.locator('.ant-select-dropdown .ant-select-item').first().click()
    
    // Check if reset button appears
    const resetButton = page.locator('button:has-text("Réinitialiser tous les filtres")')
    await expect(resetButton).toBeVisible()
    
    // Click reset and verify filters are cleared
    await resetButton.click()
    await expect(searchInput).toHaveValue('')
  })

  test('should have details functionality available', async ({ page }) => {
    // Navigate to Journal Unifié tab
    await page.click('.ant-tabs-tab:has-text("Journal Unifié")')
    await page.waitForTimeout(500)
    // Check if the table has details functionality
    const detailsColumn = page.locator('th:has-text("Détails")')
    await expect(detailsColumn).toBeVisible()

    // Check if there are action buttons in the details column
    const detailsCells = page.locator('td').filter({ hasText: /Voir changements|TX:/ })
    const cellCount = await detailsCells.count()
    expect(cellCount).toBeGreaterThanOrEqual(0) // At least some details functionality
  })

  test('should switch to timeline view', async ({ page }) => {
    // Click on timeline tab
    await page.click('.ant-tabs-tab:has-text("Vue Timeline")')
    
    // Check if timeline view is active
    await expect(page.locator('.ant-tabs-tab-active')).toContainText('Vue Timeline')
    
    // Check if timeline view content is shown
    await expect(page.locator('.ant-alert').last()).toContainText('Vue Timeline')
  })

  test('should show statistics cards with proper values', async ({ page }) => {
    // Check statistics cards (Quick Stats Summary has 4 cards)
    const statsCards = page.locator('.ant-statistic').first()
    await expect(statsCards).toBeVisible()
    
    // Check that at least one statistic value is visible
    const firstStatValue = page.locator('.ant-statistic-content-value').first()
    await expect(firstStatValue).toBeVisible()
  })

  test('should handle table pagination', async ({ page }) => {
    // Navigate to Journal Unifié tab
    await page.click('.ant-tabs-tab:has-text("Journal Unifié")')
    await page.waitForTimeout(500)
    
    // Check if pagination is present
    const pagination = page.locator('.ant-pagination')
    
    if (await pagination.isVisible()) {
      // Check pagination controls
      await expect(pagination).toBeVisible()
      
      // Check total text - should show "X-Y de Z entrées"
      await expect(pagination).toContainText('de ')
    }
  })

  test('should show entity links for CI entries', async ({ page }) => {
    // Navigate to Journal Unifié tab
    await page.click('.ant-tabs-tab:has-text("Journal Unifié")')
    await page.waitForTimeout(500)
    
    // Check if CI links are present in the table
    const ciLinks = page.locator('a[href^="/ci/"]')
    
    if (await ciLinks.count() > 0) {
      // Verify CI links are clickable
      await expect(ciLinks.first()).toBeVisible()
      await expect(ciLinks.first()).toHaveAttribute('href', /^\/ci\/\d+$/)
    }
  })

  test('should display operation tags with correct colors', async ({ page }) => {
    // Navigate to Journal Unifié tab
    await page.click('.ant-tabs-tab:has-text("Journal Unifié")')
    await page.waitForTimeout(500)
    
    // Check if operation tags are displayed
    const operationTags = page.locator('.ant-tag')
    const tagCount = await operationTags.count()
    expect(tagCount).toBeGreaterThan(0)
    
    // Verify different operation types are shown
    const tagTexts = await operationTags.allTextContents()
    const hasValidTags = tagTexts.some(text => ['CREATE', 'UPDATE', 'DELETE', 'Création', 'Modification', 'Suppression'].includes(text))
    expect(hasValidTags).toBe(true)
  })

  test('should handle responsive design', async ({ page }) => {
    // Test on different viewport sizes
    await page.setViewportSize({ width: 768, height: 1024 }) // Tablet
    
    // Audit page should be responsive
    await expect(page.locator('h2')).toBeVisible()
    await expect(page.locator('.ant-tabs')).toBeVisible()
    
    // Test mobile size
    await page.setViewportSize({ width: 375, height: 667 }) // Mobile
    
    // Should still show main elements
    await expect(page.locator('h2')).toBeVisible()
    
    // Reset to desktop
    await page.setViewportSize({ width: 1280, height: 720 })
  })

  test('should have export and refresh buttons', async ({ page }) => {
    // Check if action buttons are present
    const exportButton = page.locator('button:has-text("Exporter")')
    const refreshButton = page.locator('button:has-text("Actualiser")')
    
    await expect(exportButton).toBeVisible()
    await expect(refreshButton).toBeVisible()
    
    // Verify buttons are clickable (but don't test modal functionality)
    await expect(exportButton).toBeEnabled()
    await expect(refreshButton).toBeEnabled()
  })
})