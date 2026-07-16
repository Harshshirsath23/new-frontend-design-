import { useNavigate } from "react-router";
import { ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function UnauthorizedPage() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-4 max-w-md p-8">
        <div className="w-16 h-16 rounded-full bg-purple-100 flex items-center justify-center mx-auto">
          <ShieldOff className="w-8 h-8 text-[#4F2D7F]" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Access Denied</h1>
        <p className="text-muted-foreground text-sm">
          You don&apos;t have permission to view this page. Contact your administrator to
          request access.
        </p>
        <div className="flex gap-3 justify-center pt-2">
          <Button variant="outline" onClick={() => navigate(-1)}>
            Go Back
          </Button>
          <Button
            className="bg-[#4F2D7F] hover:bg-[#3d2363]"
            onClick={() => navigate("/login")}
          >
            Sign In
          </Button>
        </div>
      </div>
    </div>
  );
}
