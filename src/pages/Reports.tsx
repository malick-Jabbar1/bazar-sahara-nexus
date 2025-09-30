import { SalesReports } from "@/components/reports/SalesReports";

export default function Reports() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Reports</h1>
        <p className="text-muted-foreground">Business analytics and insights</p>
      </div>

      <SalesReports />
    </div>
  );
}
