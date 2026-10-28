import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

export function UnavailableDialog() {
  const open = useStore((s) => s.unavailable);
  const set = useStore((s) => s.setUnavailable);
  return (
    <Dialog open={open} onOpenChange={set}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>This function is not available at this time.</DialogTitle>
          <DialogDescription>You can upload a .csv or .xlsx file instead.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => set(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
