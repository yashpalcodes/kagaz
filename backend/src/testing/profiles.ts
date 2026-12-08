import type { Profile } from "../rules/evaluate";

/** A 66-year-old woman in rural Karnataka from a BPL household. */
export const lakshmi: Profile = {
  age: 66,
  gender: "female",
  social_category: "obc",
  area_type: "rural",
  annual_family_income: 60000,
  highest_earner_monthly_income: 5000,
  is_bpl_household: true,
  has_ration_card: true,
  is_head_of_family_on_ration_card: true,
  has_bank_account: true,
  has_lpg_connection: false,
  owns_agricultural_land: false,
  owns_pucca_house: false,
  pays_income_tax: false,
  family_pays_income_tax_or_gst: false,
  average_monthly_electricity_units: 90,
};
