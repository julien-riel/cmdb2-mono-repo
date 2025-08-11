import { Result, Button } from 'antd'
import { useNavigate } from 'react-router-dom'

export function Unauthorized() {
  const navigate = useNavigate()

  return (
    <Result
      status="403"
      title="403"
      subTitle="Désolé, vous n'avez pas l'autorisation d'accéder à cette page."
      extra={
        <Button type="primary" onClick={() => navigate('/dashboard')}>
          Retour au tableau de bord
        </Button>
      }
    />
  )
}
