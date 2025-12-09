import { useParams } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export function StatusPage() {
  const { slug } = useParams()

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold mb-2">Service Status</h1>
          <div className="flex items-center justify-center gap-2">
            <Badge variant="default" className="bg-green-500">
              All Systems Operational
            </Badge>
          </div>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Status Page</CardTitle>
                  <CardDescription>Slug: {slug}</CardDescription>
                </div>
                <Badge variant="default" className="bg-green-500">
                  Operational
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Public status page content will be displayed here
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
