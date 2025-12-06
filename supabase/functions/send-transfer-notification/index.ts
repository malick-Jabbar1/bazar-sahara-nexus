import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TransferNotificationRequest {
  transferId: string;
  transferNumber: string;
  productName: string;
  quantity: number;
  fromLocation: string;
  toLocation: string;
  status: "approved" | "rejected";
  processedBy: string;
  recipientEmail?: string;
  recipientPhone?: string;
}

const logNotification = async (
  supabase: any,
  transferId: string,
  transferNumber: string,
  type: "email" | "sms",
  recipient: string,
  status: "sent" | "failed",
  errorMessage?: string,
  metadata?: Record<string, any>
) => {
  try {
    await supabase.from("notification_history").insert({
      transfer_id: transferId,
      transfer_number: transferNumber,
      notification_type: type,
      recipient,
      status,
      error_message: errorMessage,
      metadata: metadata || {},
    });
    console.log(`Notification logged: ${type} to ${recipient} - ${status}`);
  } catch (error) {
    console.error("Failed to log notification:", error);
  }
};

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const {
      transferId,
      transferNumber,
      productName,
      quantity,
      fromLocation,
      toLocation,
      status,
      processedBy,
      recipientEmail,
      recipientPhone,
    }: TransferNotificationRequest = await req.json();

    console.log("Processing transfer notification:", { transferId, transferNumber, status, recipientEmail, recipientPhone });

    const statusText = status === "approved" ? "Approved ✓" : "Rejected ✗";
    const statusColor = status === "approved" ? "#22c55e" : "#ef4444";

    const results = {
      email: null as any,
      sms: null as any,
    };

    // Send email notification if email is provided
    if (recipientEmail) {
      try {
        const emailResponse = await resend.emails.send({
          from: "Bazar Sahara <onboarding@resend.dev>",
          to: [recipientEmail],
          subject: `Stock Transfer ${transferNumber} - ${statusText}`,
          html: `
            <!DOCTYPE html>
            <html>
            <head>
              <style>
                body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #0f172a; }
                .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
                .card { background: linear-gradient(135deg, #1e293b 0%, #334155 100%); border-radius: 16px; padding: 32px; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5); }
                .header { text-align: center; margin-bottom: 24px; }
                .status-badge { display: inline-block; padding: 8px 24px; border-radius: 9999px; font-weight: 600; font-size: 14px; color: white; background-color: ${statusColor}; }
                h1 { color: #f8fafc; margin: 16px 0 8px; font-size: 24px; }
                .transfer-number { color: #94a3b8; font-size: 14px; font-family: monospace; }
                .details { margin-top: 24px; }
                .detail-row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #475569; }
                .detail-label { color: #94a3b8; font-size: 14px; }
                .detail-value { color: #f1f5f9; font-weight: 500; }
                .flow { text-align: center; padding: 20px 0; }
                .location { display: inline-block; padding: 8px 16px; background: #1e293b; border-radius: 8px; color: #e2e8f0; font-weight: 500; }
                .arrow { color: #64748b; margin: 0 12px; }
                .footer { text-align: center; margin-top: 24px; padding-top: 24px; border-top: 1px solid #475569; color: #64748b; font-size: 12px; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="card">
                  <div class="header">
                    <span class="status-badge">${statusText}</span>
                    <h1>Stock Transfer Update</h1>
                    <span class="transfer-number">${transferNumber}</span>
                  </div>
                  
                  <div class="flow">
                    <span class="location">${fromLocation}</span>
                    <span class="arrow">→</span>
                    <span class="location">${toLocation}</span>
                  </div>
                  
                  <div class="details">
                    <div class="detail-row">
                      <span class="detail-label">Product</span>
                      <span class="detail-value">${productName}</span>
                    </div>
                    <div class="detail-row">
                      <span class="detail-label">Quantity</span>
                      <span class="detail-value">${quantity} units</span>
                    </div>
                    <div class="detail-row">
                      <span class="detail-label">Processed By</span>
                      <span class="detail-value">${processedBy}</span>
                    </div>
                    <div class="detail-row" style="border-bottom: none;">
                      <span class="detail-label">Status</span>
                      <span class="detail-value" style="color: ${statusColor};">${status.charAt(0).toUpperCase() + status.slice(1)}</span>
                    </div>
                  </div>
                  
                  <div class="footer">
                    <p>This is an automated notification from Bazar Sahara POS</p>
                  </div>
                </div>
              </div>
            </body>
            </html>
          `,
        });

        console.log("Email sent successfully:", emailResponse);
        results.email = { success: true, response: emailResponse };
        
        await logNotification(
          supabase,
          transferId || transferNumber,
          transferNumber,
          "email",
          recipientEmail,
          "sent",
          undefined,
          { productName, quantity, fromLocation, toLocation, status, processedBy }
        );
      } catch (emailError: any) {
        console.error("Email sending failed:", emailError);
        results.email = { success: false, error: emailError.message };
        
        await logNotification(
          supabase,
          transferId || transferNumber,
          transferNumber,
          "email",
          recipientEmail,
          "failed",
          emailError.message,
          { productName, quantity, fromLocation, toLocation, status, processedBy }
        );
      }
    }

    // Handle SMS notification if phone is provided
    if (recipientPhone) {
      // SMS sending would require Twilio or another SMS provider
      // For now, log as pending/placeholder
      const smsMessage = `Bazar Sahara: Transfer ${transferNumber} ${statusText}. ${productName} (${quantity} units) from ${fromLocation} to ${toLocation}. Processed by ${processedBy}.`;
      
      console.log("SMS notification (pending provider):", { recipientPhone, message: smsMessage });
      
      // Log SMS as pending (no provider configured)
      await logNotification(
        supabase,
        transferId || transferNumber,
        transferNumber,
        "sms",
        recipientPhone,
        "pending",
        "SMS provider not configured",
        { productName, quantity, fromLocation, toLocation, status, processedBy, message: smsMessage }
      );
      
      results.sms = { success: false, pending: true, message: "SMS provider not configured" };
    }

    return new Response(JSON.stringify({ success: true, results }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });

  } catch (error: any) {
    console.error("Error in send-transfer-notification function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
