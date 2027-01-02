import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Employee } from "@/types";
import { employeeStorage } from "@/lib/employeeStorage";
import { useToast } from "@/hooks/use-toast";
import { syncManager } from "@/lib/syncManager";
import { EMPLOYEE_ROLES } from "@/lib/employeeRoles";
import { PAY_TYPES, payTypeInfo, type PayType } from "@/lib/payroll";

interface AddEmployeeFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee?: Employee;
  onEmployeeSaved: () => void;
}

export function AddEmployeeForm({
  open,
  onOpenChange,
  employee,
  onEmployeeSaved,
}: AddEmployeeFormProps) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    role: "cashier" as Employee["role"],
    customRole: "",
    payType: "monthly" as PayType,
    payDay: "",
    salary: "",
    hireDate: new Date().toISOString().split("T")[0],
    status: "active" as Employee["status"],
    address: "",
    emergencyContact: "",
  });

  useEffect(() => {
    if (employee) {
      setFormData({
        name: employee.name,
        email: employee.email,
        phone: employee.phone,
        role: employee.role,
        customRole: employee.customRole || "",
        payType: employee.payType || "monthly",
        payDay: employee.payDay?.toString() || "",
        salary: employee.salary?.toString() || "",
        hireDate: employee.hireDate.split("T")[0],
        status: employee.status,
        address: employee.address || "",
        emergencyContact: employee.emergencyContact || "",
      });
    } else {
      setFormData({
        name: "",
        email: "",
        phone: "",
        role: "cashier",
        customRole: "",
        payType: "monthly",
        payDay: "",
        salary: "",
        hireDate: new Date().toISOString().split("T")[0],
        status: "active",
        address: "",
        emergencyContact: "",
      });
    }
  }, [employee, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast({
        title: "Error",
        description: "Employee name is required",
        variant: "destructive",
      });
      return;
    }

    if (formData.role === "other" && !formData.customRole.trim()) {
      toast({ title: "Error", description: "Type the role name for Other", variant: "destructive" });
      return;
    }
    const salary = formData.salary.trim() ? Number(formData.salary) : undefined;
    if (salary !== undefined && (!Number.isFinite(salary) || salary < 0)) {
      toast({ title: "Error", description: "Salary cannot be negative", variant: "destructive" });
      return;
    }
    const payDay = formData.payType === "monthly" && formData.payDay.trim() ? Number(formData.payDay) : undefined;
    if (payDay !== undefined && (!Number.isInteger(payDay) || payDay < 1 || payDay > 31)) {
      toast({ title: "Error", description: "Pay day must be between 1 and 31", variant: "destructive" });
      return;
    }

    try {
      const employeeData = {
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        role: formData.role,
        customRole: formData.role === "other" ? formData.customRole.trim() : undefined,
        salary,
        payType: formData.payType,
        payDay,
        hireDate: formData.hireDate,
        status: formData.status,
        address: formData.address || undefined,
        emergencyContact: formData.emergencyContact || undefined,
      };

      if (employee) {
        employeeStorage.update(employee.id, employeeData);
        toast({
          title: "Employee Updated",
          description: `${formData.name} has been updated successfully.`,
        });
      } else {
        employeeStorage.add(employeeData);
        toast({
          title: "Employee Added",
          description: `${formData.name} has been added successfully.`,
        });
      }

      syncManager.syncEmployees();
      onEmployeeSaved();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save employee",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{employee ? "Edit Employee" : "Add New Employee"}</DialogTitle>
          <DialogDescription>
            {employee
              ? "Update employee information"
              : "Add a new team member to your organization"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="John Doe"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  placeholder="john@example.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value })
                  }
                  placeholder="+1234567890"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Role *</Label>
                <Select
                  value={formData.role}
                  onValueChange={(value: Employee["role"]) =>
                    setFormData({ ...formData, role: value })
                  }
                >
                  <SelectTrigger id="role" aria-label="Role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {EMPLOYEE_ROLES.map((role) => (
                      <SelectItem key={role.value} value={role.value}>{role.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formData.role === "other" && (
                  <Input
                    aria-label="Custom role name"
                    value={formData.customRole}
                    maxLength={40}
                    onChange={(e) => setFormData({ ...formData, customRole: e.target.value })}
                    placeholder="Type the role, e.g. Tailor"
                  />
                )}
                <p className="text-xs text-muted-foreground">
                  A job title for your staff record. It does not change what a login can open.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="payType">Pay type</Label>
                <Select
                  value={formData.payType}
                  onValueChange={(value: PayType) => setFormData({ ...formData, payType: value })}
                >
                  <SelectTrigger id="payType" aria-label="Pay type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAY_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="payDay">Pay day of month</Label>
                <Input
                  id="payDay"
                  type="number"
                  min="1"
                  max="31"
                  disabled={formData.payType !== "monthly"}
                  value={formData.payType === "monthly" ? formData.payDay : ""}
                  onChange={(e) => setFormData({ ...formData, payDay: e.target.value })}
                  placeholder="Optional, e.g. 5"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="salary">{payTypeInfo(formData.payType).rateLabel}</Label>
                <Input
                  id="salary"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.salary}
                  onChange={(e) =>
                    setFormData({ ...formData, salary: e.target.value })
                  }
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="hireDate">Hire Date</Label>
                <Input
                  id="hireDate"
                  type="date"
                  value={formData.hireDate}
                  onChange={(e) =>
                    setFormData({ ...formData, hireDate: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select
                value={formData.status}
                onValueChange={(value: Employee["status"]) =>
                  setFormData({ ...formData, status: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                value={formData.address}
                onChange={(e) =>
                  setFormData({ ...formData, address: e.target.value })
                }
                placeholder="123 Main St, City, Country"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="emergencyContact">Emergency Contact</Label>
              <Input
                id="emergencyContact"
                value={formData.emergencyContact}
                onChange={(e) =>
                  setFormData({ ...formData, emergencyContact: e.target.value })
                }
                placeholder="Jane Doe - +1234567890"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {employee ? "Update Employee" : "Add Employee"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
