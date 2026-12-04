export interface ChurchServiceTime {
  day: string;
  time: string;
}

export interface ChurchSocialLink {
  platform: string;
  url: string;
}

export interface ChurchInformation {
  church_name: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  service_times: ChurchServiceTime[];
  social_links: ChurchSocialLink[];
  updated_at: string;
}
