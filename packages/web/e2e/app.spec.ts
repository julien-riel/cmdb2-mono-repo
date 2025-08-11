import { test, expect } from '@playwright/test'

test.describe('CMDB Application - Basic Smoke Tests', () => {
  test('should have correct title', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/CMDB/)
  })

  test('should display main dashboard heading', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Tableau de bord CMDB' })).toBeVisible()
  })

  test('should load without JavaScript errors', async ({ page }) => {
    const errors: string[] = []
    
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text())
      }
    })
    
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    
    // Filtrer les erreurs connues ou acceptables
    const criticalErrors = errors.filter(error => 
      !error.includes('favicon') && 
      !error.includes('sourcemap') &&
      !error.includes('DevTools')
    )
    
    expect(criticalErrors).toHaveLength(0)
  })
})