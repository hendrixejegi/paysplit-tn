import { z } from "zod";

export const kycCountries = z.array(z.object({
  code: z.string().regex(/^[A-Z]{2}$/),
  name: z.string(),
  dialCode: z.string().regex(/^\+\d+$/),
  region: z.enum(["nigeria", "international"]),
  methods: z.array(z.string()),
}));

export type KycCountry = z.infer<typeof kycCountries>[number];

export const kycProfile = z.object({
  countryCode: z.string().regex(/^[A-Z]{2}$/, "Choose a country."),
  phoneNumber: z.string().trim().refine(
    (value) => /^\+?[\d\s().-]+$/.test(value) && /^\d{4,15}$/.test(value.replace(/\D/g, "")),
    "Enter a valid mobile phone number.",
  ),
});

export type KycProfile = z.infer<typeof kycProfile>;
