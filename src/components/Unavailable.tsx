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
          <DialogTitle>Function not available at this time.</DialogTitle>
          <DialogDescription>This part of Progress Path isn't ready in the prototype yet.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => set(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
