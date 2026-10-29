import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

export function UnavailableDialog() {
  const open = useStore((s) => s.unavailable);
  const set = useStore((s) => s.setUnavailable);
  const hint = useStore((s) => s.unavailableHint);
  return (
    <Dialog open={open} onOpenChange={(o) => set(o)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>This function is not available at this time.</DialogTitle>
          <DialogDescription>{hint || "This part of the prototype isn't ready yet."}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => set(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
