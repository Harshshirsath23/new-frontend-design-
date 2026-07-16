import { WhosInWorkforcePanel } from "../../../components/attendance/whos-in/WhosInWorkforcePanel";
import { adminWhosInApi } from "../../../components/attendance/whos-in/adminWhosInApi";

export function WhosInPage() {
  return <WhosInWorkforcePanel api={adminWhosInApi} />;
}
