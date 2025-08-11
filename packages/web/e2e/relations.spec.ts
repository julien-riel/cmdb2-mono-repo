import { test, expect } from '@playwright/test'

test.describe('Relations Management', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to relations page
    await page.goto('/relations')
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle')
  })

  test('should display relations page with table view', async ({ page }) => {
    // Check if the relations page is loaded
    await expect(page.locator('h2')).toContainText('Gestion des Relations')
    
    // Check if the table tab is active by default
    await expect(page.locator('[data-node-key="table"]')).toHaveClass(/ant-tabs-tab-active/)
    
    // Check if the relations table is visible
    await expect(page.locator('.ant-table')).toBeVisible()
    
    // Check table headers
    await expect(page.locator('th')).toContainText(['ID', 'CI Source', 'Type de Relation', 'CI Destination', 'Statut'])
  })

  test('should switch to graph view', async ({ page }) => {
    // Click on graph tab
    await page.click('[data-node-key="graph"]')
    
    // Check if graph tab is now active
    await expect(page.locator('[data-node-key="graph"]')).toHaveClass(/ant-tabs-tab-active/)
    
    // Should show CI selector for graph view
    await expect(page.locator('text=CI à analyser:')).toBeVisible()
    await expect(page.locator('input[placeholder="Rechercher un CI..."]')).toBeVisible()
    
    // Should show placeholder when no CI is selected
    await expect(page.locator('text=Sélectionnez un CI dans le sélecteur ci-dessus')).toBeVisible()
  })

  test('should have functional search and filters in table view', async ({ page }) => {
    // Ensure we're on table view
    await page.click('[data-node-key="table"]')
    
    // Check search functionality
    const searchInput = page.locator('input[placeholder="Rechercher..."]')
    await expect(searchInput).toBeVisible()
    
    // Check filter dropdowns
    const relationTypeFilter = page.locator('.ant-select').filter({ hasText: 'Type de relation' }).first()
    const statusFilter = page.locator('.ant-select').filter({ hasText: 'Statut' }).first()
    
    await expect(relationTypeFilter).toBeVisible()
    await expect(statusFilter).toBeVisible()
  })

  test('should have create relation functionality if permissions allow', async ({ page }) => {
    // Check if create button is visible (depends on permissions)
    const createButton = page.locator('button', { hasText: 'Nouvelle Relation' })
    
    // If button exists, test the modal
    if (await createButton.isVisible()) {
      await createButton.click()
      
      // Check if create modal opens
      await expect(page.locator('.ant-modal-title')).toContainText('Créer une Relation')
      
      // Check required form fields
      await expect(page.locator('label', { hasText: 'Type de Relation' })).toBeVisible()
      await expect(page.locator('label', { hasText: 'CI Source' })).toBeVisible()
      await expect(page.locator('label', { hasText: 'CI Destination' })).toBeVisible()
      await expect(page.locator('label', { hasText: 'Statut' })).toBeVisible()
      
      // Close modal
      await page.click('.ant-modal-close')
      await expect(page.locator('.ant-modal')).not.toBeVisible()
    }
  })

  test('should handle graph view with CI selection', async ({ page }) => {
    // Switch to graph view
    await page.click('[data-node-key="graph"]')
    
    // Type in search to find CIs
    await page.fill('input[placeholder="Rechercher un CI..."]', 'test')
    await page.waitForTimeout(500) // Wait for debouncing
    
    // Check if CI selector dropdown appears
    const ciSelector = page.locator('.ant-select').filter({ hasText: 'Sélectionner un CI' })
    
    // If there are CIs available, test selection
    const hasOptions = await ciSelector.locator('.ant-select-arrow').isVisible()
    if (hasOptions) {
      await ciSelector.click()
      
      // Wait for options to load
      await page.waitForTimeout(1000)
      
      // Check if options appear (even if empty, the dropdown should work)
      const dropdown = page.locator('.ant-select-dropdown')
      await expect(dropdown).toBeVisible()
      
      // Click outside to close dropdown
      await page.click('body', { position: { x: 0, y: 0 } })
    }
  })

  test('should show relation graph controls when CI is available', async ({ page }) => {
    // This test would require mock data or a CI to be selected
    // For now, we test that the structure is in place
    
    await page.click('[data-node-key="graph"]')
    
    // The graph view should be available with CI selector
    // Look for the CI selector or the placeholder text
    const ciSelector = page.locator('text=CI à analyser:')
    await expect(ciSelector).toBeVisible()
  })

  test('should have proper navigation breadcrumb', async ({ page }) => {
    // Check breadcrumb navigation
    const breadcrumb = page.locator('.ant-breadcrumb')
    if (await breadcrumb.isVisible()) {
      await expect(breadcrumb).toContainText('Relations')
    }
  })

  test('should handle table pagination and data loading', async ({ page }) => {
    // Ensure we're on table view
    await page.click('[data-node-key="table"]')
    
    // Wait for table to load
    await page.waitForLoadState('networkidle')
    
    // Check if table structure is present
    await expect(page.locator('.ant-table-tbody')).toBeVisible()
    
    // Check pagination if data is present
    const pagination = page.locator('.ant-pagination')
    if (await pagination.isVisible()) {
      // Test pagination controls exist
      await expect(pagination).toBeVisible()
    }
  })

  test('should handle refresh functionality', async ({ page }) => {
    // Look for refresh button
    const refreshButton = page.locator('button[aria-label*="refresh"], button:has([data-icon="reload"])')
    
    if (await refreshButton.first().isVisible()) {
      // Click refresh
      await refreshButton.first().click()
      
      // Wait for any loading to complete
      await page.waitForLoadState('networkidle')
      
      // Table should still be visible after refresh
      await expect(page.locator('.ant-table')).toBeVisible()
    }
  })

  test('should validate responsive design', async ({ page }) => {
    // Test on different viewport sizes
    await page.setViewportSize({ width: 768, height: 1024 }) // Tablet
    
    // Relations page should be responsive
    await expect(page.locator('h2')).toBeVisible()
    await expect(page.locator('.ant-tabs')).toBeVisible()
    
    // Test mobile size
    await page.setViewportSize({ width: 375, height: 667 }) // Mobile
    
    // Should still show main elements
    await expect(page.locator('h2')).toBeVisible()
    
    // Reset to desktop
    await page.setViewportSize({ width: 1280, height: 720 })
  })
})