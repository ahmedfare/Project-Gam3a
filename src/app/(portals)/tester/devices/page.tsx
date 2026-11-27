import { DeviceManager } from "@/features/devices/device-manager";
import { requirePortalRole } from "@/lib/auth/portal-access";
import { ownedDevices } from "@/features/workflow/records";

export const metadata = { title: "My Devices | ArabTesters" };

export default async function Page() {
  const { client, id } = await requirePortalRole("tester");
  return <DeviceManager devices={await ownedDevices(client, id)} />;
}

