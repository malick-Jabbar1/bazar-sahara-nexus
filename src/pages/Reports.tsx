import { AdvancedReports } from "@/components/reports/AdvancedReports";

export default function Reports() {
  return (
    <div className="space-y-6 bg-gradient-reports p-6 rounded-xl backdrop-blur-sm">
      <div>
        <h1 className="text-3xl font-bold">Advanced Reports</h1>
        <p className="text-muted-foreground">Comprehensive business analytics and insights</p>
      </div>

      <AdvancedReports />
    </div>
  );
}
