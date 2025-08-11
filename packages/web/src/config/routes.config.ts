import React from 'react'
import {
  DashboardOutlined,
  DatabaseOutlined,
  PartitionOutlined,
  SettingOutlined,
  AppstoreOutlined,
  AuditOutlined,
} from '@ant-design/icons'
import type { MenuProps, BreadcrumbProps } from 'antd'

export interface RouteConfig {
  key: string
  path: string
  label: string
  icon?: React.ComponentType
  children?: RouteConfig[]
  permission?: string
  breadcrumbLabels?: string[]
  matchPatterns?: string[] // Patterns to match for dynamic routes
}

export type BreadcrumbItem = NonNullable<BreadcrumbProps['items']>[number]

/**
 * Central route configuration for the application
 * This replaces hard-coded navigation logic in AppLayout
 */
export const routeConfig: RouteConfig[] = [
  {
    key: 'dashboard',
    path: '/dashboard',
    label: 'Tableau de bord',
    icon: DashboardOutlined,
    breadcrumbLabels: ['Tableau de bord'],
  },
  {
    key: 'ci',
    path: '/ci',
    label: 'Configuration Items',
    icon: DatabaseOutlined,
    breadcrumbLabels: ['Configuration Items'],
    children: [
      {
        key: 'ci-list',
        path: '/ci',
        label: 'Liste des CI',
        breadcrumbLabels: ['Configuration Items'],
        matchPatterns: ['^/ci$', '^/ci/\\d+(?!/edit)$'], // Matches /ci and /ci/123 but not /ci/123/edit
      },
      {
        key: 'ci-create',
        path: '/ci/create',
        label: 'Créer un CI',
        breadcrumbLabels: ['Configuration Items', 'Créer'],
      },
      {
        key: 'ci-edit',
        path: '/ci/:id/edit',
        label: 'Modifier un CI',
        breadcrumbLabels: ['Configuration Items', 'Modifier'],
        matchPatterns: ['/ci/\\d+/edit'],
      },
      {
        key: 'ci-detail',
        path: '/ci/:id',
        label: 'Détail CI',
        breadcrumbLabels: ['Configuration Items', 'Détail'],
        matchPatterns: ['/ci/\\d+(?!/edit)'],
      },
    ],
  },
  {
    key: 'classes',
    path: '/classes',
    label: 'Classes',
    icon: AppstoreOutlined,
    breadcrumbLabels: ['Classes'],
    children: [
      {
        key: 'classes-list',
        path: '/classes',
        label: 'Liste des classes',
        breadcrumbLabels: ['Classes'],
        matchPatterns: ['/classes', '/classes/\\d+(?!/(hierarchy|designer|create))'],
      },
      {
        key: 'classes-hierarchy',
        path: '/classes/hierarchy',
        label: 'Hiérarchie',
        breadcrumbLabels: ['Classes', 'Hiérarchie'],
      },
      {
        key: 'classes-designer',
        path: '/classes/designer',
        label: 'Designer',
        breadcrumbLabels: ['Classes', 'Designer'],
      },
      {
        key: 'classes-create',
        path: '/classes/create',
        label: 'Créer une classe',
        breadcrumbLabels: ['Classes', 'Créer'],
      },
      {
        key: 'classes-detail',
        path: '/classes/:id',
        label: 'Détail classe',
        breadcrumbLabels: ['Classes', 'Détail'],
        matchPatterns: ['/classes/\\d+(?!/(hierarchy|designer|create))'],
      },
    ],
  },
  {
    key: 'relations',
    path: '/relations',
    label: 'Relations',
    icon: PartitionOutlined,
    breadcrumbLabels: ['Relations'],
    children: [
      {
        key: 'relations-list',
        path: '/relations',
        label: 'Liste des relations',
        breadcrumbLabels: ['Relations'],
        matchPatterns: ['^/relations$', '^/relations/\\d+(?!/edit)$'],
      },
      {
        key: 'relations-create',
        path: '/relations/create',
        label: 'Créer une relation',
        breadcrumbLabels: ['Relations', 'Créer'],
      },
      {
        key: 'relation-types-list',
        path: '/relation-types',
        label: 'Types de Relations',
        breadcrumbLabels: ['Relations', 'Types'],
        permission: 'relation:manage',
        matchPatterns: ['^/relation-types$'],
      },
      {
        key: 'relation-types-create',
        path: '/relation-types/create',
        label: 'Créer un Type',
        breadcrumbLabels: ['Relations', 'Créer Type'],
        permission: 'relation:manage',
        matchPatterns: ['^/relation-types/create$'],
      },
      {
        key: 'relation-types-edit',
        path: '/relation-types/:id/edit',
        label: 'Modifier un Type',
        breadcrumbLabels: ['Relations', 'Modifier Type'],
        permission: 'relation:manage',
        matchPatterns: ['^/relation-types/.+/edit$'],
      },
      {
        key: 'relations-detail',
        path: '/relations/:id',
        label: 'Détail relation',
        breadcrumbLabels: ['Relations', 'Détail'],
        matchPatterns: ['/relations/\\d+(?!/edit)'],
      },
    ],
  },
  {
    key: 'audit',
    path: '/audit',
    label: 'Audit',
    icon: AuditOutlined,
    breadcrumbLabels: ['Audit'],
    matchPatterns: ['/audit', '/audit/.+'],
  },
  {
    key: 'admin',
    path: '/admin',
    label: 'Administration',
    icon: SettingOutlined,
    permission: 'ci:admin',
    breadcrumbLabels: ['Administration'],
    children: [
      {
        key: 'admin-environments',
        path: '/admin/environments',
        label: 'Environnements',
        breadcrumbLabels: ['Administration', 'Environnements'],
      },
      {
        key: 'admin-audit',
        path: '/admin/audit',
        label: 'Audit (Legacy)',
        breadcrumbLabels: ['Administration', 'Audit'],
      },
    ],
  },
]

/**
 * Navigation utilities for working with route configuration
 */
export class NavigationHelper {
  private static flattenRoutes(routes: RouteConfig[]): RouteConfig[] {
    const flattened: RouteConfig[] = []

    const traverse = (routes: RouteConfig[]) => {
      routes.forEach((route) => {
        flattened.push(route)
        if (route.children) {
          traverse(route.children)
        }
      })
    }

    traverse(routes)
    return flattened
  }

  private static allRoutes = NavigationHelper.flattenRoutes(routeConfig)

  /**
   * Get route mapping for menu click navigation
   */
  static getRouteMapping(): Record<string, string> {
    const mapping: Record<string, string> = {}

    NavigationHelper.allRoutes.forEach((route) => {
      mapping[route.key] = route.path
    })

    return mapping
  }

  /**
   * Find the active menu key for a given path
   */
  static getSelectedKeys(pathname: string): string[] {
    // Sort routes by priority: exact matches first, then pattern matches
    const sortedRoutes = [...NavigationHelper.allRoutes].sort((a, b) => {
      // Routes with exact path match (no matchPatterns) get priority
      if (!a.matchPatterns && b.matchPatterns) return -1
      if (a.matchPatterns && !b.matchPatterns) return 1
      return 0
    })

    // First try exact path matches
    for (const route of sortedRoutes) {
      if (route.path === pathname) {
        return [route.key]
      }
    }

    // Then try pattern matches
    for (const route of sortedRoutes) {
      if (route.matchPatterns) {
        for (const pattern of route.matchPatterns) {
          const regex = new RegExp(pattern)
          if (regex.test(pathname)) {
            return [route.key]
          }
        }
      }
    }

    // Default to dashboard
    return ['dashboard']
  }

  /**
   * Generate breadcrumb items for a given path
   */
  static getBreadcrumbItems(pathname: string): BreadcrumbItem[] {
    // First try exact path matches
    for (const route of NavigationHelper.allRoutes) {
      if (route.path === pathname && route.breadcrumbLabels) {
        return route.breadcrumbLabels.map((title) => ({ title }))
      }
    }

    // Then try pattern matches
    for (const route of NavigationHelper.allRoutes) {
      if (route.matchPatterns && route.breadcrumbLabels) {
        for (const pattern of route.matchPatterns) {
          const regex = new RegExp(`^${pattern}$`)
          if (regex.test(pathname)) {
            return route.breadcrumbLabels.map((title) => ({ title }))
          }
        }
      }
    }

    // Default breadcrumb
    return [{ title: 'Accueil' }]
  }

  /**
   * Generate menu items with permission filtering
   */
  static getMenuItems(userPermissions: string[] = []): MenuProps['items'] {
    const hasPermission = (permission?: string) => {
      if (!permission) return true
      return userPermissions.includes(permission)
    }

    const shouldShowInMenu = (route: RouteConfig): boolean => {
      // Don't show routes with parameters (containing :) in the menu
      return !route.path.includes(':')
    }

    const buildMenuItems = (routes: RouteConfig[]): MenuProps['items'] => {
      return routes
        .filter((route) => hasPermission(route.permission) && shouldShowInMenu(route))
        .map((route) => ({
          key: route.key,
          label: route.label,
          children: route.children ? buildMenuItems(route.children) : undefined,
        }))
    }

    return buildMenuItems(routeConfig)
  }
}
