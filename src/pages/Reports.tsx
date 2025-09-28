import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Reports() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Reports</h1>
        <p className="text-muted-foreground">Business analytics and insights</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Business Reports</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Business reporting features coming soon...</p>
        </CardContent>
      </Card>
    </div>
  );
}