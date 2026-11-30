import { Link } from 'react-router'
import { PageHeader } from '../components/PageHeader'

export function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <Link to="/" className="btn">
        Back to the dashboard
      </Link>
    </>
  )
}
