"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { deviceCategories, type DeviceFields } from "./device-data";



import { deviceSchema } from "./device-schema";

const emptyDevice: z.input<typeof deviceSchema> = {
  category: "", manufacturer: "", model: "", operatingSystem: "", osVersion: "",
  browser: "", browserVersion: "", nickname: "",
};

const fields = [
  { name: "manufacturer", label: "Manufacturer", maxLength: 80, required: true },
  { name: "model", label: "Model", maxLength: 80, required: true },
  { name: "operatingSystem", label: "Operating system", maxLength: 80, required: true },
  { name: "osVersion", label: "OS version", maxLength: 40, required: true },
  { name: "browser", label: "Browser", maxLength: 80, required: false },
  { name: "browserVersion", label: "Browser version", maxLength: 40, required: false },
  { name: "nickname", label: "Device nickname", maxLength: 80, required: false },
] as const;

const control = "min-h-11 w-full rounded-controls border border-input bg-card px-3 text-sm text-foreground aria-invalid:border-destructive";
const labelClass = "block text-sm font-medium";

export function DeviceForm({ device, onSave, onCancel }: {
  device?: DeviceFields;
  onSave: (fields: DeviceFields) => Promise<void>;
  onCancel: () => void;
}) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.input<typeof deviceSchema>, undefined, z.output<typeof deviceSchema>>({
    resolver: zodResolver(deviceSchema),
    defaultValues: device ?? emptyDevice,
  });

  const categoryError = errors.category?.message;
  return (
    <form noValidate onSubmit={handleSubmit(onSave)} className="mt-4 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="device-category" className={labelClass}>Device category</label>
          <select
            id="device-category"
            {...register("category")}
            required
            aria-invalid={Boolean(categoryError)}
            aria-describedby={categoryError ? "device-category-error" : undefined}
            className={control}
          >
            <option value="">Choose a category</option>
            {deviceCategories.map((category) => <option key={category}>{category}</option>)}
          </select>
          {categoryError && <p id="device-category-error" className="text-sm text-destructive-foreground">{categoryError}</p>}
        </div>
        {fields.map(({ name, label, required, maxLength }) => {
          const error = errors[name]?.message;
          const id = "device-" + name;
          return (
            <div key={name} className={cn("min-w-0 space-y-2", name === "nickname" && "sm:col-span-2")}>
              <label htmlFor={id} className={labelClass}>
                {label}{!required && <span className="font-normal text-muted-foreground"> (optional)</span>}
              </label>
              <input
                id={id}
                {...register(name)}
                required={required}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? id + "-error" : undefined}
                maxLength={maxLength}
                className={control}
              />
              {error && <p id={id + "-error"} className="text-sm text-destructive-foreground">{error}</p>}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : device ? "Save changes" : "Add device"}</Button>
      </div>
    </form>
  );
}

