import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QrCode, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";

interface CustomerQRCodeProps {
  customerId: string;
  customerName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CustomerQRCode({ customerId, customerName, open, onOpenChange }: CustomerQRCodeProps) {
  const portalUrl = `${window.location.origin}/portal/${customerId}`;
  
  // Generate QR code using a public API
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(portalUrl)}`;

  const copyLink = () => {
    navigator.clipboard.writeText(portalUrl);
    toast.success("Link copied to clipboard!");
  };

  const openPortal = () => {
    window.open(portalUrl, '_blank');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            Customer Portal QR Code
          </DialogTitle>
          <DialogDescription>
            Share this QR code with {customerName} to access their loyalty portal
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex flex-col items-center space-y-4 py-4">
          <div className="bg-white p-4 rounded-lg">
            <img 
              src={qrCodeUrl} 
              alt="Customer Portal QR Code"
              className="w-48 h-48"
            />
          </div>
          
          <p className="text-sm text-muted-foreground text-center break-all px-4">
            {portalUrl}
          </p>
          
          <div className="flex gap-2">
            <Button variant="outline" onClick={copyLink} className="gap-2">
              <Copy className="h-4 w-4" />
              Copy Link
            </Button>
            <Button onClick={openPortal} className="gap-2">
              <ExternalLink className="h-4 w-4" />
              Open Portal
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
