import { ShareActions } from "@/components/sharing/ShareActions";
import { supplierShareText } from "@/lib/documentSharing";
import { getStoreBrand } from "@/lib/storeBrand";
import { Link } from "react-router-dom";
import { useSupplierLedger } from "@/hooks/useSupplierLedger";
import { supplierAccount } from "@/lib/supplierPayables";
import { useState } from "react";
import { MoreHorizontal, Edit, Trash2, Phone, Mail, Globe } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Supplier } from "@/types";
import { AddSupplierForm } from "./AddSupplierForm";
import { DeleteSupplierDialog } from "./DeleteSupplierDialog";

interface SuppliersTableProps {
  suppliers: Supplier[];
  onSupplierUpdate: () => void;
}

export function SuppliersTable({ suppliers, onSupplierUpdate }: SuppliersTableProps) {
  const ledger = useSupplierLedger();
  const balance = (id: string) => supplierAccount(ledger.data ?? [], id).balance;
  const sharing = (s: Supplier) => <ShareActions title={`supplier ${s.name}`} text={supplierShareText(s, ledger.isLoading || ledger.error ? undefined : balance(s.id), getStoreBrand().name)} phone={s.phone} currency={s.currency} />;
  const payable = (s: Supplier) => <div className="space-y-1"><Badge variant={balance(s.id) > 0 ? "secondary" : "default"}>{s.currency} {balance(s.id).toFixed(2)} remaining</Badge><Link className="block text-primary underline text-sm" to={`/supplier-payable?supplier=${encodeURIComponent(s.id)}`}>Pay Supplier / Ledger</Link></div>;
  const [editingSupplier, setEditingSupplier] = useState<Supplier | undefined>();
  const [deletingSupplier, setDeletingSupplier] = useState<Supplier | undefined>();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deactivate, setDeactivate] = useState(false);

  const handleEdit = (supplier: Supplier) => {
    setEditingSupplier(supplier);
    setIsFormOpen(true);
  };

  const handleDelete = (supplier: Supplier, inactive = false) => {
    setDeactivate(inactive);
    setDeletingSupplier(supplier);
    setIsDeleteOpen(true);
  };

  const handleFormClose = () => {
    setIsFormOpen(false);
    setEditingSupplier(undefined);
  };

  const handleDeleteClose = () => {
    setIsDeleteOpen(false);
    setDeletingSupplier(undefined);
  };

  // Desktop table view
  const DesktopTable = () => (
    <Card className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Contact</TableHead>
            <TableHead>Country</TableHead>
            <TableHead>Currency</TableHead>
            <TableHead>Payment Method</TableHead>
            <TableHead>Payable Balance</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="min-w-[160px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {suppliers.map((supplier) => (
            <TableRow key={supplier.id}>
              <TableCell className="font-medium">{supplier.name}</TableCell>
              <TableCell>
                <div className="space-y-1">
                  <div className="flex items-center gap-1 text-sm">
                    <Mail className="w-3 h-3 text-muted-foreground" />
                    <span>{supplier.email}</span>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Phone className="w-3 h-3" />
                    <span>{supplier.phone}</span>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-1">
                  <Globe className="w-4 h-4 text-muted-foreground" />
                  <span>{supplier.country}</span>
                </div>
              </TableCell>
              <TableCell>{supplier.currency}</TableCell>
              <TableCell className="capitalize">{supplier.paymentMethod}</TableCell>
              <TableCell>{ledger.error ? "Ledger unavailable" : payable(supplier)}</TableCell>
              <TableCell>
                <Badge variant={supplier.isActive ? "default" : "secondary"}>
                  {supplier.isActive ? "Active" : "Inactive"}
                </Badge>
              </TableCell>
              <TableCell>
                {sharing(supplier)}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 p-0" aria-label={`Actions for ${supplier.name}`}>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleEdit(supplier)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    {supplier.isActive && <DropdownMenuItem onClick={() => handleDelete(supplier, true)}>Mark Inactive</DropdownMenuItem>}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem 
                      onClick={() => handleDelete(supplier)}
                      className="text-destructive"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );

  // Mobile card view
  const MobileCards = () => (
    <div className="md:hidden space-y-4">
      {suppliers.map((supplier) => (
        <Card key={supplier.id} className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div>
              <h3 className="font-semibold">{supplier.name}</h3>
              <Badge variant={supplier.isActive ? "default" : "secondary"} className="mt-1">
                {supplier.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0" aria-label={`Actions for ${supplier.name}`}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleEdit(supplier)}>
                  <Edit className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
                {supplier.isActive && <DropdownMenuItem onClick={() => handleDelete(supplier, true)}>Mark Inactive</DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => handleDelete(supplier)}
                  className="text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-muted-foreground" />
              <span>{supplier.email}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-muted-foreground" />
              <span>{supplier.phone}</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-muted-foreground" />
              <span>{supplier.country}</span>
            </div>
          </div>
          
          <div className="mt-3">{sharing(supplier)}</div>
          <div className="mt-3">{ledger.error ? "Ledger unavailable" : payable(supplier)}</div>
          <div className="flex justify-between mt-3 pt-3 border-t text-sm">
            <span className="text-muted-foreground">Currency:</span>
            <span className="font-medium">{supplier.currency}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Payment:</span>
            <span className="font-medium capitalize">{supplier.paymentMethod}</span>
          </div>
        </Card>
      ))}
    </div>
  );

  return (
    <>
      <DesktopTable />
      <MobileCards />
      
      <AddSupplierForm
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        supplier={editingSupplier}
        onSupplierSaved={() => {
          onSupplierUpdate();
          handleFormClose();
        }}
      />
      
      <DeleteSupplierDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        supplier={deletingSupplier}
        deactivate={deactivate}
        onSupplierDeleted={() => {
          onSupplierUpdate();
          handleDeleteClose();
        }}
      />
    </>
  );
}