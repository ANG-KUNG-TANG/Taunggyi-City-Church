import type { ChurchInformation } from "@/features/churchInfo/types/churchInfo.types";

export interface ChurchInformationConfiguration extends ChurchInformation {
  is_published: boolean;
}

export type ChurchInformationFields = Omit<
  ChurchInformationConfiguration,
  "updated_at"
>;

export interface ChurchInformationWritePayload extends ChurchInformationFields {
  expected_updated_at: string | null;
}

export interface SystemConfiguration {
  church_information: {
    configured: boolean;
    is_published: boolean;
  };
  regional: {
    timezone: string;
    use_timezone: boolean;
    supported_languages: string[];
    default_language: string;
  };
  financial: {
    currency_code_pattern: string;
    currency_code_max_length: number;
    payment_method_max_length: number;
    fund_transaction_types: string[];
    category_scopes: string[];
  };
  system: {
    application: string;
    api_version: string;
    database_engine: string;
  };
}
