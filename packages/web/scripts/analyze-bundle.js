#!/usr/bin/env node

/**
 * Bundle Analysis Script
 * 
 * This script analyzes the built bundle and provides optimization recommendations.
 * Run this after `npm run build` to get insights into bundle composition and size.
 */

const fs = require('fs')
const path = require('path')

const DIST_PATH = path.join(__dirname, '../dist')
const ASSETS_PATH = path.join(DIST_PATH, 'assets')

/**
 * Get file size in a human-readable format
 */
function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes'

  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB']

  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

/**
 * Analyze bundle files
 */
function analyzeBundleFiles() {
  if (!fs.existsSync(ASSETS_PATH)) {
    console.error('❌ Build directory not found. Run `npm run build` first.')
    process.exit(1)
  }

  const files = fs.readdirSync(ASSETS_PATH)
  const jsFiles = files.filter(f => f.endsWith('.js'))
  const cssFiles = files.filter(f => f.endsWith('.css'))

  console.log('📊 Bundle Analysis Report')
  console.log('=' .repeat(50))

  // JavaScript files analysis
  console.log('\n📦 JavaScript Bundles:')
  let totalJsSize = 0
  const jsAnalysis = jsFiles.map(file => {
    const filePath = path.join(ASSETS_PATH, file)
    const stats = fs.statSync(filePath)
    totalJsSize += stats.size
    return { file, size: stats.size }
  }).sort((a, b) => b.size - a.size)

  jsAnalysis.forEach(({ file, size }) => {
    const percentage = ((size / totalJsSize) * 100).toFixed(1)
    console.log(`  ${file}: ${formatBytes(size)} (${percentage}%)`)
  })

  // CSS files analysis
  console.log('\n🎨 CSS Files:')
  let totalCssSize = 0
  const cssAnalysis = cssFiles.map(file => {
    const filePath = path.join(ASSETS_PATH, file)
    const stats = fs.statSync(filePath)
    totalCssSize += stats.size
    return { file, size: stats.size }
  }).sort((a, b) => b.size - a.size)

  cssAnalysis.forEach(({ file, size }) => {
    const percentage = totalCssSize > 0 ? ((size / totalCssSize) * 100).toFixed(1) : '0'
    console.log(`  ${file}: ${formatBytes(size)} (${percentage}%)`)
  })

  // Summary
  const totalSize = totalJsSize + totalCssSize
  console.log('\n📈 Summary:')
  console.log(`  Total JS: ${formatBytes(totalJsSize)}`)
  console.log(`  Total CSS: ${formatBytes(totalCssSize)}`)
  console.log(`  Total Bundle: ${formatBytes(totalSize)}`)

  // Recommendations
  console.log('\n💡 Optimization Recommendations:')
  
  if (totalSize > 2 * 1024 * 1024) { // > 2MB
    console.log('  ⚠️  Bundle is quite large (>2MB)')
    console.log('  → Consider code splitting for non-critical routes')
    console.log('  → Review large dependencies in package.json')
  }

  const largestJs = jsAnalysis[0]
  if (largestJs && largestJs.size > 1.5 * 1024 * 1024) { // > 1.5MB
    console.log(`  ⚠️  Main bundle (${largestJs.file}) is large`)
    console.log('  → Ensure lazy loading is properly configured')
    console.log('  → Consider preloading critical chunks only')
  }

  if (jsAnalysis.length < 3) {
    console.log('  💡 Consider splitting the main bundle further')
    console.log('  → Add more lazy-loaded routes')
    console.log('  → Extract vendor dependencies to separate chunks')
  }

  console.log('\n✅ Analysis complete!')
}

/**
 * Check for common optimization opportunities
 */
function checkOptimizations() {
  console.log('\n🔍 Checking for optimization opportunities...')

  // Check if source maps are included in production
  const files = fs.readdirSync(ASSETS_PATH)
  const sourceMaps = files.filter(f => f.endsWith('.map'))
  
  if (sourceMaps.length > 0) {
    console.log('  ⚠️  Source maps found in production build')
    console.log('  → Consider disabling source maps for production')
    console.log('  → Or move them to a separate directory')
  }

  // Check for duplicate chunk patterns
  const jsFiles = files.filter(f => f.endsWith('.js'))
  const indexFiles = jsFiles.filter(f => f.includes('index'))
  
  if (indexFiles.length > 2) {
    console.log('  💡 Multiple index files detected')
    console.log('  → This might indicate good code splitting')
  }

  // Check for very small chunks (< 10KB) that might not be worth splitting
  const smallChunks = jsFiles.filter(file => {
    const filePath = path.join(ASSETS_PATH, file)
    const stats = fs.statSync(filePath)
    return stats.size < 10 * 1024 && !file.includes('auth') // Auth service should be small
  })

  if (smallChunks.length > 0) {
    console.log(`  💭 ${smallChunks.length} small chunks found (<10KB)`)
    console.log('  → Consider if these chunks are worth the HTTP overhead')
  }
}

// Run the analysis
if (require.main === module) {
  try {
    analyzeBundleFiles()
    checkOptimizations()
  } catch (error) {
    console.error('❌ Analysis failed:', error.message)
    process.exit(1)
  }
}