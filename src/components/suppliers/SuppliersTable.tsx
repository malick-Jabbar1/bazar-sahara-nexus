import { ShareActions } from "@/components/sharing/ShareActions";
import { supplierShareText } from "@/lib/documentSharing";
import { getStoreBrand } from "@/lib/storeBrand";
import { Link } from "react-router-dom";
import { useSupplierLedger } from "@/hooks/useSupplierLedger";
import { supplierAccount } from "@/lib/supplierPayables";
import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { deleteSuppliers, planSupplierRemoval } from "@/lib/bulkSupplierDelete";
import { supplierStorage } from "@/lib/storage";
import { syncManager } from "@/lib/syncManager";
import { useToast } from "@/hooks/use-toast";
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
  const { toast } = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const chosen = suppliers.filter(s => selected.has(s.id));
  const toggle = (id: string) => setSelected(prev => { const next = new Set(prev); if (!next.delete(id)) next.add(id); return next; });
  const plan = bulkOpen ? planSupplierRemoval(chosen.map(s => s.id), supplierStorage.hasHistory) : { removable: [], kept: [] };
  const nameOf = (id: string) => suppliers.find(s => s.id === id)?.name ?? "Supplier";
  const pick = (s: Supplier) => <Checkbox checked={selected.has(s.id)} aria-label={`Select ${s.name}`} onCheckedChange={() => toggle(s.id)} />;
  const bulkDelete = () => {
    const result = deleteSuppliers(chosen.map(s => s.id), supplierStorage.hasHistory, supplierStorage.delete);
    if (result.deleted.length) { syncManager.syncProducts(); syncManager.syncSuppliers(); }
    setSelected(new Set([...result.failed, ...result.kept]));
    setBulkOpen(false);
    const left = result.failed.length + result.kept.length;
    toast({
      title: result.failed.length ? "Some suppliers could not be deleted" : result.deleted.length ? "Suppliers deleted" : "No suppliers deleted",
      description: `${result.deleted.length} deleted${result.kept.length ? `; ${result.kept.length} kept because they have bills, payments, purchases or expenses` : ""}${result.failed.length ? `; ${result.failed.length} could not be removed. Try again.` : ""}${left ? "" : ". Product stock and prices are unchanged."}`,
      variant: result.failed.length ? "destructive" : "default",
    });
    onSupplierUpdate();
  };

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
            <TableHead>Select</TableHead>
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
              <TableCell>{pick(supplier)}</TableCell>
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
            <div className="flex-1">
              <label className="flex items-center gap-3">{pick(supplier)}<h3 className="font-semibold">{supplier.name}</h3></label>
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
      {suppliers.length > 0 && <div className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/30 p-3">
        <label className="flex items-center gap-2"><Checkbox aria-label="Select all listed suppliers" checked={chosen.length === suppliers.length ? true : chosen.length ? "indeterminate" : false} onCheckedChange={v => setSelected(v === true ? new Set(suppliers.map(s => s.id)) : new Set())} />Select all listed suppliers ({suppliers.length})</label>
        <span>{chosen.length} selected</span>
        <Button variant="outline" onClick={() => setSelected(new Set())} disabled={!chosen.length}>Deselect all</Button>
        <Button variant="destructive" disabled={!chosen.length} onClick={() => setBulkOpen(true)}>Delete selected ({chosen.length})</Button>
      </div>}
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
      
      <AlertDialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {plan.removable.length} of {chosen.length} selected suppliers?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the suppliers listed below and cannot be undone. Their products become unassigned; stock and prices stay unchanged.
              Suppliers with bills, payments, purchases or expenses are kept so no debt or history is lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="max-h-60 overflow-y-auto space-y-3">
            {plan.removable.length > 0 && <div><p className="font-semibold">Will be deleted ({plan.removable.length})</p><ul className="space-y-1">{plan.removable.map(id => <li key={id}>{nameOf(id)}</li>)}</ul></div>}
            {plan.kept.length > 0 && <div><p className="font-semibold text-destructive">Will be kept — has history ({plan.kept.length})</p><ul className="space-y-1">{plan.kept.map(id => <li key={id}>{nameOf(id)} · use Mark Inactive instead</li>)}</ul></div>}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={!plan.removable.length} onClick={bulkDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Confirm delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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