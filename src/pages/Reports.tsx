import { SalesReports } from "@/components/reports/SalesReports";

export default function Reports() {
  return (
    <div className="space-y-6 bg-gradient-reports p-6 rounded-xl backdrop-blur-sm">
      <div>
        <h1 className="text-3xl font-bold">Reports</h1>
        <p className="text-muted-foreground">Business analytics and insights</p>
      </div>

      <SalesReports />
    </div>
  );
}
