import { Card, CardContent } from "@/components/ui/card";
import type { ReactNode } from "react";

/** Estado temporário de uma página que ainda será implementada. */
export function EmBreve({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent className="py-10 text-center">
        <p className="text-sm font-medium">{titulo}</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{children}</p>
      </CardContent>
    </Card>
  );
}
