import { z } from "zod";
import { deviceCategories } from "./device-data";

export const deviceSchema = z.object({
  category: z.string().pipe(z.enum(deviceCategories, { error: "Choose a device category." })),
  manufacturer: z.string().trim().min(1, "Enter a manufacturer.").max(80),
  model: z.string().trim().min(1, "Enter a model.").max(80),
  operatingSystem: z.string().trim().min(1, "Enter an operating system.").max(80),
  osVersion: z.string().trim().min(1, "Enter an OS version.").max(40),
  browser: z.string().trim().max(80),
  browserVersion: z.string().trim().max(40),
  nickname: z.string().trim().max(80),
}).refine(({ browser, browserVersion }) => !browserVersion || browser, {
  path: ["browser"], message: "Enter a browser name to include a browser version.",
});
