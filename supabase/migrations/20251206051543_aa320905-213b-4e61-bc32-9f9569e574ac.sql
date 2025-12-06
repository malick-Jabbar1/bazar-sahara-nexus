-- Create notification history table
CREATE TABLE public.notification_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  transfer_id TEXT NOT NULL,
  transfer_number TEXT NOT NULL,
  notification_type TEXT NOT NULL CHECK (notification_type IN ('email', 'sms')),
  recipient TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'pending')),
  error_message TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notification_history ENABLE ROW LEVEL SECURITY;

-- Create policy for public read access (for admin dashboard)
CREATE POLICY "Allow public read access" 
ON public.notification_history 
FOR SELECT 
USING (true);

-- Create policy for insert from edge functions (service role)
CREATE POLICY "Allow insert from service role" 
ON public.notification_history 
FOR INSERT 
WITH CHECK (true);

-- Create index for faster queries
CREATE INDEX idx_notification_history_transfer ON public.notification_history(transfer_id);
CREATE INDEX idx_notification_history_created ON public.notification_history(created_at DESC);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_history;