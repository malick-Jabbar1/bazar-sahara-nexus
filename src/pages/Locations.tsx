import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { MapPin, ArrowLeftRight, Plus, Package, Bell } from "lucide-react";
import { LocationsTable } from "@/components/locations/LocationsTable";
import { AddLocationForm } from "@/components/locations/AddLocationForm";
import { TransferRequestsTable } from "@/components/locations/TransferRequestsTable";
import { CreateTransferForm } from "@/components/locations/CreateTransferForm";
import { NotificationHistoryTable } from "@/components/locations/NotificationHistoryTable";
import { locationStorage, transferStorage } from "@/lib/locationStorage";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";

export default function Locations() {
  const [activeTab, setActiveTab] = useState("locations");
  const [locationDialogOpen, setLocationDialogOpen] = useState(false);
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [locationCount, setLocationCount] = useState(0);
  const [pendingTransfers, setPendingTransfers] = useState(0);

  const loadCounts = () => {
    setLocationCount(locationStorage.getAll().length);
    setPendingTransfers(transferStorage.getPending().length);
  };

  useRealtimeSync("locations", loadCounts);
  useRealtimeSync("transfers", loadCounts);

  useEffect(() => {
    loadCounts();
  }, []);

  return (
    <div className="space-y-6 bg-gradient-to-br from-teal-900/20 via-cyan-900/10 to-slate-900/20 p-6 rounded-xl backdrop-blur-sm">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Locations & Transfers</h1>
          <p className="text-muted-foreground">
            Manage inventory locations and stock transfers
          </p>
        </div>
        <div className="flex gap-2">
          <Dialog open={transferDialogOpen} onOpenChange={setTransferDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2">
                <ArrowLeftRight className="h-4 w-4" />
                New Transfer
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Stock Transfer</DialogTitle>
              </DialogHeader>
              <CreateTransferForm onSuccess={() => {
                setTransferDialogOpen(false);
                loadCounts();
              }} />
            </DialogContent>
          </Dialog>

          <Dialog open={locationDialogOpen} onOpenChange={setLocationDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Add Location
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Location</DialogTitle>
              </DialogHeader>
              <AddLocationForm onSuccess={() => {
                setLocationDialogOpen(false);
                loadCounts();
              }} />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-gradient-to-br from-teal-500/10 to-teal-600/5 border-teal-500/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Locations</CardTitle>
            <MapPin className="h-4 w-4 text-teal-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{locationCount}</div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-cyan-500/10 to-cyan-600/5 border-cyan-500/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Pending Transfers</CardTitle>
            <ArrowLeftRight className="h-4 w-4 text-cyan-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingTransfers}</div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Transfers</CardTitle>
            <Package className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{transferStorage.getAll().length}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="locations" className="gap-2">
            <MapPin className="h-4 w-4" />
            Locations
          </TabsTrigger>
          <TabsTrigger value="pending" className="gap-2">
            <ArrowLeftRight className="h-4 w-4" />
            Pending Transfers
            {pendingTransfers > 0 && (
              <Badge variant="destructive" className="ml-1 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center">
                {pendingTransfers}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <Package className="h-4 w-4" />
            Transfer History
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-2">
            <Bell className="h-4 w-4" />
            Notifications
          </TabsTrigger>
        </TabsList>

        <TabsContent value="locations">
          <Card>
            <CardHeader>
              <CardTitle>Inventory Locations</CardTitle>
              <CardDescription>Manage your warehouse and store locations</CardDescription>
            </CardHeader>
            <CardContent>
              <LocationsTable />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pending">
          <Card>
            <CardHeader>
              <CardTitle>Pending Transfer Requests</CardTitle>
              <CardDescription>Approve or reject stock transfer requests</CardDescription>
            </CardHeader>
            <CardContent>
              <TransferRequestsTable showAll={false} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Transfer History</CardTitle>
              <CardDescription>All stock transfers across locations</CardDescription>
            </CardHeader>
            <CardContent>
              <TransferRequestsTable showAll={true} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notification History</CardTitle>
              <CardDescription>Track all sent transfer notifications with delivery status</CardDescription>
            </CardHeader>
            <CardContent>
              <NotificationHistoryTable />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
