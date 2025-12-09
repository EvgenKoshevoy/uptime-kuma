import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export function Dashboard() {
  const navigate = useNavigate()

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <Button onClick={() => navigate('/add')}>
          <Plus className="mr-2 h-4 w-4" />
          Add Monitor
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>No Monitors</CardTitle>
            <CardDescription>Get started by adding your first monitor</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => navigate('/add')} variant="outline" className="w-full">
              <Plus className="mr-2 h-4 w-4" />
              Create Monitor
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
