import { z } from "zod";

export const nigeriaIdentityLengths = { bvn: 11, nin: 11 } as const;

export const nigeriaIdentity = z.object({
  method: z.enum(["bvn", "nin"]),
  idNumber: z.string(),
}).refine(({ method, idNumber }) => /^\d+$/.test(idNumber) && idNumber.length === nigeriaIdentityLengths[method], {
  path: ["idNumber"],
  message: "Enter the required number of digits.",
});

export const identityDocumentTypes = z.enum(["passport", "drivers_license"]);
export const maxIdentityFileSize = 2 * 1024 * 1024;
export const identityMimeTypes = ["image/jpeg", "image/png"];

export function validIdentityFile(file: File) {
  return identityMimeTypes.includes(file.type) && file.size > 0 && file.size <= maxIdentityFileSize;
}
