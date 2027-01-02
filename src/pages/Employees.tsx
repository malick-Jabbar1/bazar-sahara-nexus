import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus } from "lucide-react";
import { EmployeesTable } from "@/components/employees/EmployeesTable";
import { AddEmployeeForm } from "@/components/employees/AddEmployeeForm";
import { PayrollTab } from "@/components/employees/PayrollTab";
import { employeeStorage } from "@/lib/employeeStorage";
import { getActiveStoreId } from "@/lib/storeDeviceStorage";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";

export default function Employees() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [params, setParams] = useSearchParams();
  const client = useQueryClient();
  const tab = params.get("tab") === "payroll" ? "payroll" : "team";
  const employees = useQuery({ networkMode: "always", queryKey: ["employees", getActiveStoreId()], queryFn: () => employeeStorage.getAll() });
  const refresh = useCallback(() => { void client.invalidateQueries({ queryKey: ["employees"] }); }, [client]);
  useRealtimeSync("employees", refresh);
  // The staff list and the salary sheet read the same records, so a saved employee must refresh both.
  const [listVersion, setListVersion] = useState(0);
  const saved = () => { setListVersion(v => v + 1); refresh(); };

  const openTab = (value: string) => setParams(prev => {
    const next = new URLSearchParams(prev);
    if (value === "payroll") next.set("tab", "payroll"); else { next.delete("tab"); next.delete("employee"); }
    return next;
  });
  const openSalary = (id: string) => setParams(prev => {
    const next = new URLSearchParams(prev); next.set("tab", "payroll"); next.set("employee", id); return next;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Employees</h1>
          <p className="text-muted-foreground mt-2">
            Manage your team members, their roles and salary record
          </p>
        </div>
        <Button onClick={() => setIsAddDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Employee
        </Button>
      </div>

      <Tabs value={tab} onValueChange={openTab}>
        <TabsList>
          <TabsTrigger value="team">Team Members</TabsTrigger>
          <TabsTrigger value="payroll">Salary Record</TabsTrigger>
        </TabsList>
        <TabsContent value="team">
          <Card>
            <CardHeader>
              <CardTitle>Team Members</CardTitle>
              <CardDescription>View and manage all employees</CardDescription>
            </CardHeader>
            <CardContent>
              <EmployeesTable key={listVersion} onOpenSalary={(employee) => openSalary(employee.id)} onChanged={refresh} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="payroll">
          <Card>
            <CardHeader>
              <CardTitle>Salary Record</CardTitle>
              <CardDescription>Monthly salary, advances, deductions and payments for each employee</CardDescription>
            </CardHeader>
            <CardContent>
              <PayrollTab employees={employees.data ?? []} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AddEmployeeForm
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        onEmployeeSaved={() => { setIsAddDialogOpen(false); saved(); }}
      />
    </div>
  );
}
