import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { EmployeesTable } from "@/components/employees/EmployeesTable";
import { AddEmployeeForm } from "@/components/employees/AddEmployeeForm";

export default function Employees() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Employees</h1>
            <p className="text-muted-foreground mt-2">
              Manage your team members and their roles
            </p>
          </div>
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Employee
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Team Members</CardTitle>
            <CardDescription>
              View and manage all employees
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmployeesTable />
          </CardContent>
        </Card>

        <AddEmployeeForm
          open={isAddDialogOpen}
          onOpenChange={setIsAddDialogOpen}
          onEmployeeSaved={() => setIsAddDialogOpen(false)}
        />
      </div>
    </AppLayout>
  );
}
