import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { BrowserRouter } from 'react-router-dom'
import { Login } from '../Login'
import { useAuthStore } from '@/stores/authStore'
import { isAuthEnabled, authConfig } from '@/config/auth.config'

// Mock des dépendances
vi.mock('@/stores/authStore')
vi.mock('@/config/auth.config', () => ({
  isAuthEnabled: vi.fn(),
  authConfig: {},
}))

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

// Helper pour rendre le composant avec les providers nécessaires
const renderLogin = () => {
  return render(
    <BrowserRouter>
      <Login />
    </BrowserRouter>
  )
}

describe('Login', () => {
  const mockLogin = vi.fn()
  const mockClearError = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    
    // Mock du store par défaut
    vi.mocked(useAuthStore).mockReturnValue({
      login: mockLogin,
      isLoading: false,
      error: null,
      clearError: mockClearError,
      isAuthenticated: false,
    })

    // Mock de la config par défaut
    vi.mocked(isAuthEnabled).mockReturnValue(true)
    Object.assign(authConfig, {
      mode: 'api',
      apiUrl: 'http://localhost:3000',
    })
  })

  describe('Rendu initial', () => {
    it('affiche le titre et les champs du formulaire', () => {
      renderLogin()

      expect(screen.getByText('CMDB')).toBeInTheDocument()
      expect(screen.getByText('Configuration Management Database')).toBeInTheDocument()
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/mot de passe/i)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /se connecter/i })).toBeInTheDocument()
    })

    it('affiche le message d\'info en mode mock', () => {
      Object.assign(authConfig, {
        mode: 'mock',
        mock: { email: 'test@example.com' },
      })

      renderLogin()

      expect(screen.getByText('Mode développement')).toBeInTheDocument()
      expect(screen.getByText(/test@example.com/)).toBeInTheDocument()
    })
  })

  describe('Redirection automatique', () => {
    it('redirige vers dashboard si auth est désactivée', () => {
      vi.mocked(isAuthEnabled).mockReturnValue(false)

      renderLogin()

      expect(mockNavigate).toHaveBeenCalledWith('/dashboard')
    })

    it('redirige vers dashboard si déjà authentifié', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        login: mockLogin,
        isLoading: false,
        error: null,
        clearError: mockClearError,
        isAuthenticated: true,
      })

      renderLogin()

      expect(mockNavigate).toHaveBeenCalledWith('/dashboard')
    })
  })

  describe('Validation du formulaire', () => {
    it('affiche les erreurs de validation pour champs vides', async () => {
      renderLogin()

      const submitButton = screen.getByRole('button', { name: /se connecter/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText('Veuillez entrer votre email')).toBeInTheDocument()
        expect(screen.getByText('Veuillez entrer votre mot de passe')).toBeInTheDocument()
      })
    })

    it('valide le format email', async () => {
      renderLogin()

      const emailInput = screen.getByLabelText(/email/i)
      fireEvent.change(emailInput, { target: { value: 'invalid-email' } })

      const submitButton = screen.getByRole('button', { name: /se connecter/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText('Email invalide')).toBeInTheDocument()
      })
    })
  })

  describe('Soumission du formulaire', () => {
    it('appelle login avec les bonnes données', async () => {
      renderLogin()

      const emailInput = screen.getByLabelText(/email/i)
      const passwordInput = screen.getByLabelText(/mot de passe/i)
      const submitButton = screen.getByRole('button', { name: /se connecter/i })

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } })
      fireEvent.change(passwordInput, { target: { value: 'password123' } })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalledWith({
          email: 'test@example.com',
          password: 'password123',
        })
      })
    })

    it('redirige vers dashboard après login réussi', async () => {
      mockLogin.mockResolvedValueOnce({})
      renderLogin()

      const emailInput = screen.getByLabelText(/email/i)
      const passwordInput = screen.getByLabelText(/mot de passe/i)
      const submitButton = screen.getByRole('button', { name: /se connecter/i })

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } })
      fireEvent.change(passwordInput, { target: { value: 'password123' } })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard')
      })
    })

    it('affiche une erreur locale en cas d\'échec', async () => {
      const error = new Error('Login failed')
      mockLogin.mockRejectedValueOnce(error)
      renderLogin()

      const emailInput = screen.getByLabelText(/email/i)
      const passwordInput = screen.getByLabelText(/mot de passe/i)
      const submitButton = screen.getByRole('button', { name: /se connecter/i })

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } })
      fireEvent.change(passwordInput, { target: { value: 'wrong-password' } })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText('Login failed')).toBeInTheDocument()
      })
    })
  })

  describe('Gestion des erreurs', () => {
    it('affiche l\'erreur du store', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        login: mockLogin,
        isLoading: false,
        error: 'Server error',
        clearError: mockClearError,
        isAuthenticated: false,
      })

      renderLogin()

      expect(screen.getByText('Server error')).toBeInTheDocument()
    })

    it('permet de fermer l\'alerte d\'erreur', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        login: mockLogin,
        isLoading: false,
        error: 'Server error',
        clearError: mockClearError,
        isAuthenticated: false,
      })

      renderLogin()

      const closeButton = screen.getByRole('button', { name: /close/i })
      fireEvent.click(closeButton)

      expect(mockClearError).toHaveBeenCalled()
    })

    it('nettoie les erreurs lors du changement de formulaire', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        login: mockLogin,
        isLoading: false,
        error: 'Some error',
        clearError: mockClearError,
        isAuthenticated: false,
      })

      renderLogin()

      const emailInput = screen.getByLabelText(/email/i)
      fireEvent.change(emailInput, { target: { value: 'test@example.com' } })

      expect(mockClearError).toHaveBeenCalled()
    })
  })

  describe('États de chargement', () => {
    it('affiche le bouton en état loading', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        login: mockLogin,
        isLoading: true,
        error: null,
        clearError: mockClearError,
        isAuthenticated: false,
      })

      renderLogin()

      const submitButton = screen.getByRole('button', { name: /se connecter/i })
      expect(submitButton).toHaveClass('ant-btn-loading')
    })
  })

  describe('Modes d\'authentification', () => {
    it('affiche le message Keycloak en mode keycloak', () => {
      Object.assign(authConfig, {
        mode: 'keycloak',
        keycloak: { url: 'http://keycloak.example.com' },
      })

      renderLogin()

      expect(screen.getByText('Authentification via Keycloak')).toBeInTheDocument()
    })
  })
})