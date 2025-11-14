import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Camera, Keyboard, ScanLine } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface BarcodeScannerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScan: (barcode: string) => void;
}

export function BarcodeScanner({ open, onOpenChange, onScan }: BarcodeScannerProps) {
  const { toast } = useToast();
  const [manualBarcode, setManualBarcode] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [cameras, setCameras] = useState<any[]>([]);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [activeTab, setActiveTab] = useState<string>("camera");

  useEffect(() => {
    if (open && activeTab === "camera") {
      initializeScanner();
    }

    return () => {
      stopScanner();
    };
  }, [open, activeTab]);

  const initializeScanner = async () => {
    try {
      const devices = await Html5Qrcode.getCameras();
      setCameras(devices);

      if (devices && devices.length > 0) {
        const scanner = new Html5Qrcode("barcode-scanner-reader");
        scannerRef.current = scanner;

        // Prefer back camera if available
        const backCamera = devices.find(device => 
          device.label.toLowerCase().includes('back') || 
          device.label.toLowerCase().includes('rear')
        );
        const cameraId = backCamera ? backCamera.id : devices[0].id;

        await scanner.start(
          cameraId,
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
          },
          (decodedText) => {
            handleScanSuccess(decodedText);
          },
          (errorMessage) => {
            // Silent - scanning errors are normal
          }
        );

        setIsScanning(true);
      } else {
        toast({
          title: "No Camera Found",
          description: "Please use manual entry or check camera permissions",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Scanner initialization error:", error);
      toast({
        title: "Camera Error",
        description: "Unable to access camera. Please use manual entry.",
        variant: "destructive",
      });
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current && isScanning) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
        scannerRef.current = null;
        setIsScanning(false);
      } catch (error) {
        console.error("Error stopping scanner:", error);
      }
    }
  };

  const handleScanSuccess = (barcode: string) => {
    onScan(barcode);
    stopScanner();
    onOpenChange(false);
    toast({
      title: "Barcode Scanned",
      description: `Code: ${barcode}`,
    });
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualBarcode.trim()) {
      onScan(manualBarcode.trim());
      setManualBarcode("");
      onOpenChange(false);
    }
  };

  const handleClose = () => {
    stopScanner();
    setManualBarcode("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="h-5 w-5" />
            Scan Barcode
          </DialogTitle>
          <DialogDescription>
            Scan a product barcode using your camera or enter manually
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="camera" className="gap-2">
              <Camera className="h-4 w-4" />
              Camera Scanner
            </TabsTrigger>
            <TabsTrigger value="manual" className="gap-2">
              <Keyboard className="h-4 w-4" />
              Manual Entry
            </TabsTrigger>
          </TabsList>

          <TabsContent value="camera" className="space-y-4">
            <div className="relative">
              <div 
                id="barcode-scanner-reader" 
                className="rounded-lg overflow-hidden border-2 border-border"
                style={{ minHeight: '300px' }}
              />
              {!isScanning && cameras.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center bg-muted/80">
                  <div className="text-center">
                    <Camera className="h-12 w-12 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Initializing camera...</p>
                  </div>
                </div>
              )}
            </div>
            <div className="text-center text-sm text-muted-foreground">
              <p>Position the barcode within the scanning area</p>
              <p className="text-xs mt-1">Ensure good lighting for best results</p>
            </div>
          </TabsContent>

          <TabsContent value="manual" className="space-y-4">
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <Label htmlFor="barcode">Barcode Number</Label>
                <Input
                  id="barcode"
                  value={manualBarcode}
                  onChange={(e) => setManualBarcode(e.target.value)}
                  placeholder="Enter barcode number"
                  autoFocus
                />
              </div>
              <Button type="submit" className="w-full">
                Submit Barcode
              </Button>
            </form>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
