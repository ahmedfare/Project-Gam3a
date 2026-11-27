export const deviceCategories = ["Mobile", "Tablet", "Desktop", "Laptop"] as const;

export type DeviceFields = {
  category: typeof deviceCategories[number];
  manufacturer: string;
  model: string;
  operatingSystem: string;
  osVersion: string;
  browser: string;
  browserVersion: string;
  nickname: string;
};

export type Device = DeviceFields & { id: string };

export function deviceName(device: Device) {
  return device.nickname || (device.manufacturer + " " + device.model);
}

