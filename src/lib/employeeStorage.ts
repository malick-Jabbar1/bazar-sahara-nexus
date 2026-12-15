import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { Employee } from "@/types";

const STORAGE_KEY = "bazar_employees";

const getStorage = (): Employee[] => {
  const data = storeDeviceStorage.getItem(STORAGE_KEY);
  return data ? JSON.parse(data) : [];
};

const saveStorage = (data: Employee[]): void => {
  storeDeviceStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

export const employeeStorage = {
  getAll: (): Employee[] => {
    return getStorage();
  },

  save: (employees: Employee[]): boolean => {
    try {
      saveStorage(employees);
      return true;
    } catch (error) {
      console.error('Failed to save employees:', error);
      return false;
    }
  },

  getById: (id: string): Employee | undefined => {
    const employees = getStorage();
    return employees.find((emp) => emp.id === id);
  },

  add: (employee: Omit<Employee, "id" | "createdAt" | "updatedAt">): Employee => {
    const employees = getStorage();
    const newEmployee: Employee = {
      ...employee,
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    employees.push(newEmployee);
    saveStorage(employees);
    return newEmployee;
  },

  update: (id: string, updates: Partial<Employee>): Employee | null => {
    const employees = getStorage();
    const index = employees.findIndex((emp) => emp.id === id);
    
    if (index === -1) return null;
    
    employees[index] = {
      ...employees[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    saveStorage(employees);
    return employees[index];
  },

  delete: (id: string): boolean => {
    const employees = getStorage();
    const filtered = employees.filter((emp) => emp.id !== id);
    
    if (filtered.length === employees.length) return false;
    
    saveStorage(filtered);
    return true;
  },

  getByRole: (role: Employee["role"]): Employee[] => {
    const employees = getStorage();
    return employees.filter((emp) => emp.role === role);
  },

  getActiveEmployees: (): Employee[] => {
    const employees = getStorage();
    return employees.filter((emp) => emp.status === "active");
  },
};
