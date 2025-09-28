import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Sales() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Sales</h1>
        <p className="text-muted-foreground">Track and manage your sales</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sales Management</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Sales management features coming soon...</p>
        </CardContent>
      </Card>
    </div>
  );
}