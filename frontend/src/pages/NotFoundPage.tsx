import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <div className="panel mx-auto max-w-md p-8 text-center">
      <h1 className="mb-2 text-2xl font-bold">Page not found</h1>
      <Link to="/" className="btn-primary mt-2">Go to the homepage</Link>
    </div>
  )
}
